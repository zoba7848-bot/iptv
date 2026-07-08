# 🎬 IPTV Web Application

A full-stack Progressive Web App (PWA) for streaming IPTV content with support for M3U playlists and Xtream Codes API.

## ✨ Features

### 🌐 Progressive Web App (PWA)
- **Install as App**: Add directly to home screen on mobile or desktop
- **Offline Support**: Service Worker caches essential assets
- **Native Feel**: Standalone display mode with app manifest
- **Responsive Design**: Works seamlessly on phones, tablets, and desktops

### 🎨 Modern Dark Theme
- Neon green accent color (#00ff88) on dark background
- Smooth animations and transitions
- Glassmorphism UI elements with borders
- Professional gradient effects

### 🎥 IPTV Player
- **M3U Playlist Support**: Parse and play M3U format playlists
- **Xtream Codes API**: Full support for Xtream Codes servers
- **HLS Streaming**: Built-in HLS.js for M3U8 stream support
- **Channel Search**: Filter channels by name or group
- **Auto-play**: Resume playback with auto-play settings

### 🔒 CORS Proxy Integration
- **Server-side Proxy**: Bypass browser CORS restrictions
- **Reliable Fetching**: Direct M3U and Xtream API requests through backend
- **Error Handling**: Graceful fallback and error messages
- **Timeout Protection**: 30-second timeout with proper error recovery

### 📱 Channel Management
- Add multiple playlists
- Browse channels by category/group
- Display channel logos with fallback
- Quick channel switching
- Playlist caching in localStorage

### ⚙️ Settings
- Dark mode toggle
- Auto-play preference
- Quality selection (Auto, 1080p, 720p, 480p)
- Cache management
- Storage info display

## 🚀 Quick Start

### Prerequisites
- Node.js 18+
- npm or yarn

### Installation

1. **Clone the repository**
   ```bash
   git clone https://github.com/zoba7848-bot/iptv.git
   cd iptv
   ```

2. **Install dependencies**
   ```bash
   npm install
   ```

3. **Start the server**
   ```bash
   npm start
   ```
   
   The app will be available at `http://localhost:3000`

### Development

For development with auto-reload:
```bash
npm run dev
```

## 📖 Usage

### Adding a Playlist

1. Click the **+** button in the sidebar
2. Choose between:
   - **M3U URL**: Paste your M3U playlist URL
   - **Xtream Codes API**: Enter server URL, username, and password
3. Click "Add Playlist"

### Playing Channels

1. Select a playlist from the sidebar
2. Browse or search for a channel
3. Click on a channel to play
4. Use video player controls (play, pause, volume, fullscreen)

### Installing as PWA

#### On Android/Mobile
1. Open the app in Chrome or Edge browser
2. Tap the **Install** button in the header
3. Follow the installation prompt

#### On Desktop (Chrome)
1. Open the app in Chrome
2. Click the **Install** button
3. Choose installation location

#### On iOS
1. Open in Safari
2. Tap **Share**
3. Tap **Add to Home Screen**

## 🏗️ Project Structure

```
iptv/
├── server.js                 # Express server with CORS proxy
├── package.json              # Dependencies
├── public/
│   ├── index.html           # Main HTML file
│   ├── styles.css           # Dark theme styles (2000+ lines)
│   ├── app.js               # Main application logic
│   ├── sw.js                # Service Worker
│   ├── manifest.json        # PWA manifest
│   └── generate-icons.html  # Icon generator utility
└── README.md                # This file
```

## 🔧 API Endpoints

### POST /api/proxy
Proxy M3U and other text-based resources through CORS

**Request:**
```json
{
  "url": "https://example.com/playlist.m3u"
}
```

**Response:**
Returns the content with appropriate Content-Type header

### POST /api/xtream
Fetch data from Xtream Codes API

**Request:**
```json
{
  "url": "https://xtream.example.com",
  "username": "user",
  "password": "pass",
  "action": "get_live_categories"
}
```

**Response:**
Returns parsed Xtream API response as JSON

### GET /api/health
Health check endpoint

**Response:**
```json
{
  "status": "ok",
  "timestamp": "2026-07-08T12:00:00.000Z"
}
```

## 📊 Storage

The app stores the following in browser localStorage:
- **playlists**: Array of playlist objects with channels
- **settings**: User preferences (dark mode, auto-play, quality)

## 🛠️ Technologies Used

**Backend**
- Express.js - Web framework
- Axios - HTTP client
- CORS - Cross-Origin Resource Sharing
- Body-parser - Request body parsing

**Frontend**
- Vanilla JavaScript (ES6+)
- HTML5 Video API
- HLS.js - HLS stream playback
- Service Workers - Offline support
- Web App Manifest - PWA features

**Styling**
- Pure CSS3 with CSS Variables
- Responsive Grid and Flexbox
- Smooth animations and transitions
- Dark theme with neon accents

## 🔐 Security

- URL validation on proxy endpoints
- Timeout protection (30 seconds)
- No credential storage in localStorage (except optional cache)
- HTTPS recommended for production
- CORS headers properly configured

## ⚠️ Troubleshooting

### Channels won't load
- Check if the M3U URL is accessible
- Verify Xtream credentials are correct
- Check browser console for error messages
- Try using a different CORS proxy if issues persist

### Video playback issues
- Ensure the stream URL is valid and accessible
- Check if HLS.js is loaded (modern browsers can play HLS natively)
- Try refreshing the page
- Check for browser compatibility (modern browsers only)

### PWA installation not showing
- Ensure you're using HTTPS (or localhost for testing)
- Check manifest.json is valid
- Clear browser cache and reload
- Try using Chrome, Edge, or Firefox (not Safari on iOS)

### Service Worker not caching
- Check browser DevTools: Application → Service Workers
- Ensure /sw.js is accessible
- Clear application cache and reload
- Check browser console for errors

## 📝 License

MIT License - Feel free to use this project for personal or commercial purposes.

## 🤝 Contributing

Contributions are welcome! Please feel free to submit a Pull Request.

## 📧 Support

For issues and feature requests, please open an issue on GitHub.

## 🚀 Future Enhancements

- [ ] Video player with better HLS support (bitrate switching)
- [ ] EPG (Electronic Program Guide) integration
- [ ] Recording capabilities
- [ ] Favorites and watch history
- [ ] Multi-user support with authentication
- [ ] Subtitle support
- [ ] DVR functionality
- [ ] Advanced filtering and sorting
- [ ] Theme customization
- [ ] API documentation

---

**Made with ❤️ for IPTV enthusiasts**
