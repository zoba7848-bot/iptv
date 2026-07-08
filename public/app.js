// ===========================
// IPTV PWA - Main Application
// ===========================

// Service Worker Registration
if ('serviceWorker' in navigator) {
  window.addEventListener('load', async () => {
    try {
      const registration = await navigator.serviceWorker.register('/sw.js');
      console.log('✅ Service Worker registered:', registration);
    } catch (error) {
      console.error('❌ Service Worker registration failed:', error);
    }
  });
}

// PWA Install Prompt
let deferredPrompt;
window.addEventListener('beforeinstallprompt', (e) => {
  e.preventDefault();
  deferredPrompt = e;
  document.getElementById('installBtn').style.display = 'flex';
});

document.getElementById('installBtn').addEventListener('click', async () => {
  if (deferredPrompt) {
    deferredPrompt.prompt();
    const { outcome } = await deferredPrompt.userChoice;
    console.log(`User response: ${outcome}`);
    deferredPrompt = null;
    document.getElementById('installBtn').style.display = 'none';
  }
});

// ===========================
// Application State
// ===========================

const app = {
  playlists: [],
  currentPlaylist: null,
  channels: [],
  currentChannel: null,
  settings: {
    darkMode: true,
    autoPlay: true,
    quality: 'auto'
  }
};

// ===========================
// Storage Management
// ===========================

const storage = {
  save: (key, data) => {
    try {
      localStorage.setItem(key, JSON.stringify(data));
    } catch (error) {
      console.error('Storage error:', error);
    }
  },
  load: (key, defaultValue = null) => {
    try {
      const data = localStorage.getItem(key);
      return data ? JSON.parse(data) : defaultValue;
    } catch (error) {
      console.error('Storage error:', error);
      return defaultValue;
    }
  },
  remove: (key) => {
    try {
      localStorage.removeItem(key);
    } catch (error) {
      console.error('Storage error:', error);
    }
  }
};

// ===========================
// Utilities
// ===========================

const utils = {
  showLoading: (show = true, text = 'Loading...') => {
    const spinner = document.getElementById('loadingSpinner');
    const loadingText = document.getElementById('loadingText');
    if (show) {
      loadingText.textContent = text;
      spinner.style.display = 'flex';
    } else {
      spinner.style.display = 'none';
    }
  },
  showToast: (message, type = 'info') => {
    const container = document.getElementById('toastContainer');
    const toast = document.createElement('div');
    toast.className = `toast ${type}`;
    toast.textContent = message;
    container.appendChild(toast);

    setTimeout(() => {
      toast.style.animation = 'slideInRight 0.3s ease-out reverse';
      setTimeout(() => toast.remove(), 300);
    }, 3000);
  },
  parseM3U: (content) => {
    const channels = [];
    const lines = content.split('\n');
    let currentChannel = {};

    for (const line of lines) {
      if (line.startsWith('#EXTINF:')) {
        // Parse channel info
        const match = line.match(/#EXTINF:-?\d+(?:,(.*))?/);
        if (match) {
          currentChannel.name = match[1]?.trim() || 'Unknown';
          
          // Extract logo if available
          const logoMatch = line.match(/tvg-logo="([^"]*)"/i);
          if (logoMatch) {
            currentChannel.logo = logoMatch[1];
          }

          // Extract group
          const groupMatch = line.match(/group-title="([^"]*)"/i);
          if (groupMatch) {
            currentChannel.group = groupMatch[1];
          }
        }
      } else if (line.trim() && !line.startsWith('#') && currentChannel.name) {
        // URL line
        currentChannel.url = line.trim();
        channels.push(currentChannel);
        currentChannel = {};
      }
    }

    return channels;
  },
  generateChannelId: () => Math.random().toString(36).substr(2, 9)
};

// ===========================
// CORS Proxy Handler
// ===========================

const corsProxy = {
  fetchM3U: async (url) => {
    try {
      utils.showLoading(true, 'Fetching playlist...');
      
      const response = await fetch('/api/proxy', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json'
        },
        body: JSON.stringify({ url })
      });

      if (!response.ok) {
        throw new Error(`HTTP ${response.status}`);
      }

      const content = await response.text();
      utils.showLoading(false);
      return content;
    } catch (error) {
      console.error('CORS Proxy Error:', error);
      utils.showLoading(false);
      throw error;
    }
  },
  fetchXtreamData: async (serverUrl, username, password, action) => {
    try {
      utils.showLoading(true, 'Fetching Xtream data...');
      
      const response = await fetch('/api/xtream', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json'
        },
        body: JSON.stringify({ url: serverUrl, username, password, action })
      });

      if (!response.ok) {
        throw new Error(`HTTP ${response.status}`);
      }

      const data = await response.json();
      utils.showLoading(false);
      return data;
    } catch (error) {
      console.error('Xtream API Error:', error);
      utils.showLoading(false);
      throw error;
    }
  }
};

// ===========================
// Playlist Management
// ===========================

const playlistManager = {
  loadPlaylists: () => {
    app.playlists = storage.load('playlists', []);
    playlistManager.render();
  },
  addPlaylist: async (name, type, data) => {
    try {
      let channels = [];

      if (type === 'm3u') {
        const m3uContent = await corsProxy.fetchM3U(data.url);
        channels = utils.parseM3U(m3uContent);
      } else if (type === 'xtream') {
        // Fetch live categories from Xtream
        const categories = await corsProxy.fetchXtreamData(
          data.url,
          data.username,
          data.password,
          'get_live_categories'
        );

        // Fetch live streams
        const streams = await corsProxy.fetchXtreamData(
          data.url,
          data.username,
          data.password,
          'get_live_streams'
        );

        // Convert to standard channel format
        channels = (streams || []).map((stream) => ({
          name: stream.name || 'Unknown',
          url: `${data.url.replace(/\/$/, '')}/live/${data.username}/${data.password}/${stream.stream_id}.m3u8`,
          logo: stream.stream_icon || '',
          group: stream.category_name || 'Uncategorized'
        }));
      }

      if (channels.length === 0) {
        throw new Error('No channels found in playlist');
      }

      const playlist = {
        id: utils.generateChannelId(),
        name,
        type,
        channels,
        createdAt: new Date().toISOString(),
        source: type === 'm3u' ? data.url : data.url
      };

      app.playlists.push(playlist);
      storage.save('playlists', app.playlists);
      playlistManager.render();
      utils.showToast(`✅ Playlist "${name}" added with ${channels.length} channels`, 'success');
      return playlist;
    } catch (error) {
      console.error('Error adding playlist:', error);
      utils.showToast(`❌ Error: ${error.message}`, 'error');
      throw error;
    }
  },
  removePlaylist: (playlistId) => {
    app.playlists = app.playlists.filter((p) => p.id !== playlistId);
    if (app.currentPlaylist?.id === playlistId) {
      app.currentPlaylist = null;
      app.channels = [];
    }
    storage.save('playlists', app.playlists);
    playlistManager.render();
    channelManager.render();
    utils.showToast('✅ Playlist removed', 'success');
  },
  selectPlaylist: (playlistId) => {
    const playlist = app.playlists.find((p) => p.id === playlistId);
    if (playlist) {
      app.currentPlaylist = playlist;
      app.channels = playlist.channels;
      app.currentChannel = null;
      playlistManager.render();
      channelManager.render();
      playerManager.updateInfo();
    }
  },
  render: () => {
    const list = document.getElementById('playlistsList');
    const count = document.getElementById('playlistCount');

    list.innerHTML = '';

    if (app.playlists.length === 0) {
      count.textContent = 'No playlists';
      return;
    }

    count.textContent = `${app.playlists.length} playlist${app.playlists.length > 1 ? 's' : ''}`;

    app.playlists.forEach((playlist) => {
      const item = document.createElement('div');
      item.className = `playlist-item ${app.currentPlaylist?.id === playlist.id ? 'active' : ''}`;
      item.innerHTML = `
        <div style="flex: 1; text-align: left;">
          <div class="playlist-item-name">${playlist.name}</div>
          <div class="playlist-item-count">${playlist.channels.length} channels</div>
        </div>
        <button class="playlist-item-remove" data-remove="${playlist.id}">✕</button>
      `;

      item.addEventListener('click', (e) => {
        if (!e.target.closest('.playlist-item-remove')) {
          playlistManager.selectPlaylist(playlist.id);
        }
      });

      item.querySelector('.playlist-item-remove').addEventListener('click', (e) => {
        e.stopPropagation();
        if (confirm(`Remove playlist "${playlist.name}"?`)) {
          playlistManager.removePlaylist(playlist.id);
        }
      });

      list.appendChild(item);
    });
  }
};

// ===========================
// Channel Management
// ===========================

const channelManager = {
  filterChannels: (query) => {
    if (!query) return app.channels;
    const q = query.toLowerCase();
    return app.channels.filter(
      (c) => c.name.toLowerCase().includes(q) || (c.group?.toLowerCase().includes(q) || false)
    );
  },
  selectChannel: (index) => {
    const channel = app.channels[index];
    if (channel) {
      app.currentChannel = channel;
      playerManager.playChannel(channel);
      channelManager.render();
    }
  },
  render: () => {
    const grid = document.getElementById('channelsGrid');
    const sectionTitle = document.getElementById('sectionTitle');

    grid.innerHTML = '';

    if (!app.currentPlaylist) {
      grid.innerHTML = '<p style="grid-column: 1/-1; text-align: center; color: var(--text-muted); padding: 2rem;">Select a playlist to view channels</p>';
      sectionTitle.textContent = 'Channels';
      return;
    }

    const query = document.getElementById('searchInput').value;
    const filtered = channelManager.filterChannels(query);
    sectionTitle.textContent = `Channels (${filtered.length})`;

    if (filtered.length === 0) {
      grid.innerHTML = '<p style="grid-column: 1/-1; text-align: center; color: var(--text-muted); padding: 2rem;">No channels found</p>';
      return;
    }

    filtered.forEach((channel, index) => {
      const card = document.createElement('div');
      card.className = `channel-card ${app.currentChannel?.name === channel.name ? 'active' : ''}`;

      const displayName = channel.name.substring(0, 3).toUpperCase();

      card.innerHTML = `
        <div class="channel-logo">
          ${channel.logo ? `<img src="${channel.logo}" alt="${channel.name}" onerror="this.style.display='none'">` : displayName}
        </div>
        <div class="channel-name">${channel.name}</div>
      `;

      card.addEventListener('click', () => {
        channelManager.selectChannel(app.channels.indexOf(channel));
      });

      grid.appendChild(card);
    });
  }
};

// ===========================
// Player Management
// ===========================

const playerManager = {
  playChannel: (channel) => {
    try {
      const video = document.getElementById('videoPlayer');
      const overlay = document.getElementById('playerOverlay');

      // Handle M3U8 (HLS) streams
      if (channel.url.includes('.m3u8')) {
        if (video.canPlayType('application/vnd.apple.mpegurl')) {
          // Safari and native HLS support
          video.src = channel.url;
        } else if (typeof Hls !== 'undefined') {
          // Use HLS.js for other browsers
          const hls = new Hls();
          hls.loadSource(channel.url);
          hls.attachMedia(video);
        } else {
          // Fallback
          video.src = channel.url;
        }
      } else {
        // Direct URL
        video.src = channel.url;
      }

      // Show player
      overlay.style.display = 'none';
      video.play().catch((error) => {
        console.error('Playback error:', error);
        overlay.style.display = 'flex';
        document.getElementById('overlayText').textContent = 'Playback error: ' + error.message;
      });

      playerManager.updateInfo();
    } catch (error) {
      console.error('Error playing channel:', error);
      utils.showToast('❌ Error playing channel', 'error');
    }
  },
  updateInfo: () => {
    const channelName = document.getElementById('currentChannelName');
    const channelDesc = document.getElementById('currentChannelDesc');

    if (app.currentChannel) {
      channelName.textContent = app.currentChannel.name;
      channelDesc.textContent = app.currentChannel.group || '—';
    } else {
      channelName.textContent = 'No channel selected';
      channelDesc.textContent = '—';
    }
  }
};

// ===========================
// Modal Management
// ===========================

const modalManager = {
  openModal: (modalId) => {
    document.getElementById(modalId).classList.add('active');
  },
  closeModal: (modalId) => {
    document.getElementById(modalId).classList.remove('active');
  },
  init: () => {
    // Close button handlers
    document.querySelectorAll('[data-modal-close]').forEach((btn) => {
      btn.addEventListener('click', (e) => {
        const modal = e.target.closest('.modal');
        if (modal) {
          modal.classList.remove('active');
        }
      });
    });

    // Add Playlist modal
    document.getElementById('addPlaylistBtn').addEventListener('click', () => {
      document.getElementById('playlistName').value = '';
      document.getElementById('m3uUrl').value = '';
      document.getElementById('xtreamUrl').value = '';
      document.getElementById('xtreamUsername').value = '';
      document.getElementById('xtreamPassword').value = '';
      modalManager.openModal('addPlaylistModal');
    });

    // Playlist type toggle
    document.getElementById('playlistType').addEventListener('change', (e) => {
      const m3uFields = document.getElementById('m3uFields');
      const xtreamFields = document.getElementById('xtreamFields');
      if (e.target.value === 'm3u') {
        m3uFields.style.display = 'block';
        xtreamFields.style.display = 'none';
      } else {
        m3uFields.style.display = 'none';
        xtreamFields.style.display = 'block';
      }
    });

    // Save playlist
    document.getElementById('savePlaylistBtn').addEventListener('click', async () => {
      const name = document.getElementById('playlistName').value.trim();
      const type = document.getElementById('playlistType').value;

      if (!name) {
        utils.showToast('❌ Please enter a playlist name', 'error');
        return;
      }

      try {
        let data;
        if (type === 'm3u') {
          const url = document.getElementById('m3uUrl').value.trim();
          if (!url) {
            utils.showToast('❌ Please enter M3U URL', 'error');
            return;
          }
          data = { url };
        } else {
          const url = document.getElementById('xtreamUrl').value.trim();
          const username = document.getElementById('xtreamUsername').value.trim();
          const password = document.getElementById('xtreamPassword').value.trim();

          if (!url || !username || !password) {
            utils.showToast('❌ Please fill in all Xtream fields', 'error');
            return;
          }
          data = { url, username, password };
        }

        await playlistManager.addPlaylist(name, type, data);
        modalManager.closeModal('addPlaylistModal');
      } catch (error) {
        console.error('Error:', error);
      }
    });

    // Settings modal
    document.getElementById('settingsBtn').addEventListener('click', () => {
      modalManager.openModal('settingsModal');
    });

    // Settings controls
    document.getElementById('darkModeToggle').checked = app.settings.darkMode;
    document.getElementById('autoPlayToggle').checked = app.settings.autoPlay;
    document.getElementById('qualitySelect').value = app.settings.quality;

    document.getElementById('darkModeToggle').addEventListener('change', (e) => {
      app.settings.darkMode = e.target.checked;
      storage.save('settings', app.settings);
    });

    document.getElementById('autoPlayToggle').addEventListener('change', (e) => {
      app.settings.autoPlay = e.target.checked;
      storage.save('settings', app.settings);
    });

    document.getElementById('qualitySelect').addEventListener('change', (e) => {
      app.settings.quality = e.target.value;
      storage.save('settings', app.settings);
    });

    document.getElementById('clearCacheBtn').addEventListener('click', () => {
      if (confirm('Clear all cached data?')) {
        localStorage.clear();
        utils.showToast('✅ Cache cleared', 'success');
        setTimeout(() => location.reload(), 1000);
      }
    });

    // Close modal on background click
    document.querySelectorAll('.modal').forEach((modal) => {
      modal.addEventListener('click', (e) => {
        if (e.target === modal) {
          modal.classList.remove('active');
        }
      });
    });
  }
};

// ===========================
// Search
// ===========================

const searchManager = {
  init: () => {
    const searchInput = document.getElementById('searchInput');
    searchInput.addEventListener('input', () => {
      channelManager.render();
    });
  }
};

// ===========================
// Initialization
// ===========================

document.addEventListener('DOMContentLoaded', () => {
  // Load settings
  app.settings = storage.load('settings', app.settings);

  // Initialize UI
  playlistManager.loadPlaylists();
  channelManager.render();
  playerManager.updateInfo();
  modalManager.init();
  searchManager.init();

  // Check for HLS.js support
  if (typeof Hls === 'undefined') {
    const script = document.createElement('script');
    script.src = 'https://cdn.jsdelivr.net/npm/hls.js@latest';
    document.head.appendChild(script);
  }

  console.log('🎬 IPTV PWA initialized');
});
