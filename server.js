import express from 'express';
import cors from 'cors';
import axios from 'axios';
import bodyParser from 'body-parser';
import path from 'path';
import { fileURLToPath } from 'url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const app = express();
const PORT = process.env.PORT || 3000;

// Middleware
app.use(cors());
app.use(bodyParser.json({ limit: '50mb' }));
app.use(bodyParser.urlencoded({ limit: '50mb', extended: true }));
app.use(express.static(path.join(__dirname, 'public')));

// CORS Proxy endpoint for M3U files
app.post('/api/proxy', async (req, res) => {
  try {
    const { url } = req.body;
    
    if (!url) {
      return res.status(400).json({ error: 'URL is required' });
    }

    // Validate URL
    try {
      new URL(url);
    } catch {
      return res.status(400).json({ error: 'Invalid URL' });
    }

    const response = await axios.get(url, {
      timeout: 30000,
      headers: {
        'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36'
      },
      maxRedirects: 5
    });

    res.set('Content-Type', response.headers['content-type'] || 'text/plain');
    res.send(response.data);
  } catch (error) {
    console.error('Proxy error:', error.message);
    res.status(500).json({ 
      error: 'Failed to fetch URL',
      details: error.message 
    });
  }
});

// Xtream Codes API proxy
app.post('/api/xtream', async (req, res) => {
  try {
    const { url, username, password, action } = req.body;

    if (!url || !username || !password) {
      return res.status(400).json({ error: 'Missing required parameters' });
    }

    // Construct Xtream API URL
    const apiUrl = `${url.replace(/\/$/, '')}/player_api.php?username=${username}&password=${password}&action=${action || 'get_live_categories'}`;

    const response = await axios.get(apiUrl, {
      timeout: 30000,
      headers: {
        'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36'
      }
    });

    res.json(response.data);
  } catch (error) {
    console.error('Xtream API error:', error.message);
    res.status(500).json({ 
      error: 'Failed to fetch Xtream API data',
      details: error.message 
    });
  }
});

// Health check
app.get('/api/health', (req, res) => {
  res.json({ status: 'ok', timestamp: new Date().toISOString() });
});

// Serve index.html for all other routes (PWA)
app.get('*', (req, res) => {
  res.sendFile(path.join(__dirname, 'public', 'index.html'));
});

app.listen(PORT, () => {
  console.log(`🎬 IPTV PWA Server running on http://localhost:${PORT}`);
  console.log(`📱 Install as PWA on your browser`);
});
