import type { Channel, ContentLibrary, Episode, LiveOutputFormat, Movie, Series, XtreamCredentials } from './types'

function proxied(url: string) {
  return `/api/proxy?url=${encodeURIComponent(url)}`
}

function normalizeServer(server: string) {
  return server.replace(/\/+$/, '')
}

async function fetchAction<T>(creds: XtreamCredentials, action: string, extraParams = ''): Promise<T> {
  const base = normalizeServer(creds.server)
  const apiUrl = `${base}/player_api.php?username=${encodeURIComponent(creds.username)}&password=${encodeURIComponent(creds.password)}&action=${action}${extraParams}`
  const res = await fetch(proxied(apiUrl))
  if (!res.ok) throw new Error(`Xtream API request failed (${action})`)
  return res.json() as Promise<T>
}

export async function verifyXtreamAccount(creds: XtreamCredentials) {
  const base = normalizeServer(creds.server)
  const apiUrl = `${base}/player_api.php?username=${encodeURIComponent(creds.username)}&password=${encodeURIComponent(creds.password)}`
  const res = await fetch(proxied(apiUrl))
  if (!res.ok) throw new Error('Unable to reach the Xtream server')
  const data = await res.json()
  if (!data?.user_info || data.user_info.auth !== 1) {
    throw new Error('Invalid Xtream credentials')
  }
  return data
}

interface XtreamLiveStream {
  stream_id: number
  name: string
  stream_icon?: string
  category_id?: string
  epg_channel_id?: string
}

interface XtreamVodStream {
  stream_id: number
  name: string
  stream_icon?: string
  category_id?: string
  rating?: string
  container_extension?: string
}

interface XtreamSeries {
  series_id: number
  name: string
  cover?: string
  category_id?: string
  rating?: string
  releaseDate?: string
  plot?: string
}

interface XtreamCategory {
  category_id: string
  category_name: string
}

interface XtreamSeriesInfo {
  episodes: Record<
    string,
    Array<{
      id: string
      episode_num: number
      title: string
      container_extension: string
    }>
  >
}

// الكود المعدل والآمن لحل مشكلة قفل الحساب والتعليق
export async function loadXtreamLibrary(
  creds: XtreamCredentials,
  liveOutputFormat: LiveOutputFormat = 'm3u8',
): Promise<ContentLibrary> {
  const base = normalizeServer(creds.server)

  let liveCategories: XtreamCategory[] = []
  let liveStreams: XtreamLiveStream[] = []
  let vodCategories: XtreamCategory[] = []
  let vodStreams: XtreamVodStream[] = []
  let seriesCategories: XtreamCategory[] = []
  let seriesList: XtreamSeries[] = []

  try {
    // 1. جلب القنوات المباشرة أولاً
    liveCategories = await fetchAction<XtreamCategory[]>(creds, 'get_live_categories').catch(() => [])
    liveStreams = await fetchAction<XtreamLiveStream[]>(creds, 'get_live_streams').catch(() => [])
  } catch (e) {
    console.error("خطأ في جلب القنوات المباشرة", e)
  }

  try {
    // 2. جلب الأفلام بشكل منفصل وآمن
    vodCategories = await fetchAction<XtreamCategory[]>(creds, 'get_vod_categories').catch(() => [])
    vodStreams = await fetchAction<XtreamVodStream[]>(creds, 'get_vod_streams').catch(() => [])
  } catch (e) {
    console.error("خطأ في جلب مكتبة الأفلام", e)
  }

  try {
    // 3. جلب المسلسلات بشكل منفصل وآمن
    seriesCategories = await fetchAction<XtreamCategory[]>(creds, 'get_series_categories').catch(() => [])
    seriesList = await fetchAction<XtreamSeries[]>(creds, 'get_series').catch(() => [])
  } catch (e) {
    console.error("خطأ في جلب مكتبة المسلسلات", e)
  }

  const liveCategoryMap = new Map(liveCategories.map((c) => [c.category_id, c.category_name]))
  const vodCategoryMap = new Map(vodCategories.map((c) => [c.category_id, c.category_name]))
  const seriesCategoryMap = new Map(seriesCategories.map((c) => [c.category_id, c.category_name]))

  const live: Channel[] = (liveStreams || []).map((stream) => ({
    id: `xt-live-${stream.stream_id}`,
    name: stream.name,
    logo: stream.stream_icon,
    group: liveCategoryMap.get(stream.category_id || '') || 'General',
    streamUrl: `${base}/live/${creds.username}/${creds.password}/${stream.stream_id}.${liveOutputFormat}`,
    epgChannelId: stream.epg_channel_id,
  }))

  const movies: Movie[] = (vodStreams || []).map((stream) => ({
    id: `xt-vod-${stream.stream_id}`,
    name: stream.name,
    poster: stream.stream_icon,
    group: vodCategoryMap.get(stream.category_id || '') || 'General',
    rating: stream.rating,
    streamUrl: `${base}/movie/${creds.username}/${creds.password}/${stream.stream_id}.${stream.container_extension || 'mp4'}`,
  }))

  const series: Series[] = (seriesList || []).map((entry) => ({
    id: `xt-series-${entry.series_id}`,
    name: entry.name,
    poster: entry.cover,
    group: seriesCategoryMap.get(entry.category_id || '') || 'General',
    rating: entry.rating,
    year: entry.releaseDate,
    plot: entry.plot,
    seasons: {},
  }))

  return { live, movies, series }
}

export async function loadSeriesEpisodes(
  creds: XtreamCredentials,
  series: Series,
): Promise<Record<number, Episode[]>> {
  const base = normalizeServer(creds.server)
  const seriesId = series.id.replace('xt-series-', '')
  const info = await fetchAction<XtreamSeriesInfo>(creds, 'get_series_info', `&series_id=${seriesId}`)

  const seasons: Record<number, Episode[]> = {}
  for (const [seasonKey, episodes] of Object.entries(info.episodes || {})) {
    const seasonNum = parseInt(seasonKey, 10)
    seasons[seasonNum] = episodes
      .map((ep) => ({
        id: `xt-ep-${ep.id}`,
        seriesId: series.id,
        season: seasonNum,
        episode: ep.episode_num,
        title: ep.title,
        streamUrl: `${base}/series/${creds.username}/${creds.password}/${ep.id}.${ep.container_extension || 'mp4'}`,
      }))
      .sort((a, b) => a.episode - b.episode)
  }
  return seasons
}

export function proxiedFetch(url: string) {
  return fetch(proxied(url))
}
