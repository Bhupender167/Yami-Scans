import express from 'express';
import cors from 'cors';
import path from 'path';
import fs from 'fs';
import { AsuraScans } from '../parsers';
import { GetComicsParser } from '../parsers/GetComics';

const app = express();

// Initialize manga & comic parsers
const asura = new AsuraScans();
const getComics = new GetComicsParser();

// Middleware
app.use(cors());
app.use(express.json());

// Add request logging middleware
app.use((req, res, next) => {
  const start = Date.now();
  const { method, url, ip } = req;
  const userAgent = req.headers['user-agent'] || 'Unknown';
  
  console.log(`[${new Date().toISOString()}] ${method} ${url} - ${ip} - ${userAgent}`);
  
  // Add response listener to log the response time
  res.on('finish', () => {
    const duration = Date.now() - start;
    console.log(`[${new Date().toISOString()}] ${method} ${url} - ${res.statusCode} - ${duration}ms`);
  });
  
  next();
});

// Add error handling middleware
app.use((err: any, req: express.Request, res: express.Response, next: express.NextFunction) => {
  const errorDetails = {
    message: err.message,
    path: req.path,
    method: req.method,
    status: err.status || 500,
    code: err.code,
    stack: process.env.NODE_ENV !== 'production' ? err.stack : undefined
  };
  
  console.error(`[ERROR] ${JSON.stringify(errorDetails)}`);
  res.status(errorDetails.status).json({ 
    error: errorDetails.message, 
    code: errorDetails.code,
    path: errorDetails.path
  });
});

// Routes
app.get('/api/search', async (req, res) => {
  try {
    const { query, page } = req.query;
    if (!query) {
      return res.status(400).json({ error: 'Query parameter is required' });
    }
    const results = await asura.search(query as string, page ? parseInt(page as string) : 1);
    res.json(results);
  } catch (error) {
    console.error('Search error:', error);
    
    // Check if it's a 403 error even after all retries
    if ((error as Error).message.includes('403')) {
      return res.status(503).json({ 
        error: 'The manga site is currently blocking our requests. We are using goodproxy to mitigate this issue, but it may occasionally fail.',
        retry: true
      });
    }
    
    res.status(500).json({ error: (error as Error).message });
  }
});

app.get('/api/latest', async (req, res) => {
  try {
    const { page } = req.query;
    const pageNum = page ? parseInt(page as string) : 1;
    
    if (isNaN(pageNum) || pageNum < 1) {
      return res.status(400).json({ error: 'Invalid page number' });
    }

    const results = await asura.getLatestUpdates(pageNum);
    
    if (results.results.length === 0) {
      return res.status(404).json({ error: 'No manga found' });
    }

    res.json(results);
  } catch (error) {
    console.error('Latest error:', error);
    
    // Check if it's a 403 error even after all retries
    if ((error as Error).message.includes('403')) {
      return res.status(503).json({ 
        error: 'The manga site is currently blocking our requests. We are using goodproxy to mitigate this issue, but it may occasionally fail.',
        retry: true
      });
    }
    
    res.status(500).json({ error: (error as Error).message });
  }
});

app.get('/api/popular', async (req, res) => {
  try {
    const results = await asura.getPopularToday();
    
    if (results.results.length === 0) {
      return res.status(404).json({ error: 'No manga found' });
    }

    res.json(results);
  } catch (error) {
    console.error('Popular error:', error);
    
    // Check if it's a 403 error even after all retries
    if ((error as Error).message.includes('403')) {
      return res.status(503).json({ 
        error: 'The manga site is currently blocking our requests. We are using goodproxy to mitigate this issue, but it may occasionally fail.',
        retry: true
      });
    }
    
    res.status(500).json({ error: (error as Error).message });
  }
});

app.get('/api/manga/:id(*)', async (req, res) => {
  try {
    const { id } = req.params;
    const manga = await asura.fetchMangaInfo(id);
    res.json(manga);
  } catch (error) {
    console.error('Manga info error:', error);
    
    // Check if it's a 403 error even after all retries
    if ((error as Error).message.includes('403')) {
      return res.status(503).json({ 
        error: 'The manga site is currently blocking our requests. We are using goodproxy to mitigate this issue, but it may occasionally fail.',
        retry: true
      });
    }
    
    res.status(500).json({ error: (error as Error).message });
  }
});

app.get('/api/chapter/:id(*)', async (req, res) => {
  try {
    const { id } = req.params;
    const pages = await asura.fetchChapterPages(id);
    res.json(pages);
  } catch (error) {
    console.error('Chapter pages error:', error);
    
    // Check if it's a 403 error even after all retries
    if ((error as Error).message.includes('403')) {
      return res.status(503).json({ 
        error: 'The manga site is currently blocking our requests. We are using goodproxy to mitigate this issue, but it may occasionally fail.',
        retry: true
      });
    }
    
    res.status(500).json({ error: (error as Error).message });
  }
});

// Add new series endpoint
app.get('/api/series', async (req, res) => {
  try {
    const { page } = req.query;
    const pageNum = page ? parseInt(page as string) : 1;
    
    if (isNaN(pageNum) || pageNum < 1) {
      return res.status(400).json({ error: 'Invalid page number' });
    }

    const results = await asura.getSeries(pageNum);
    
    if (results.results.length === 0) {
      return res.status(404).json({ error: 'No manga found' });
    }

    res.json(results);
  } catch (error) {
    console.error('Series error:', error);
    
    // Check if it's a 403 error even after all retries
    if ((error as Error).message.includes('403')) {
      return res.status(503).json({ 
        error: 'The manga site is currently blocking our requests. We are using goodproxy to mitigate this issue, but it may occasionally fail.',
        retry: true
      });
    }
    
    res.status(500).json({ error: (error as Error).message });
  }
});

// Western Comics (Download-ComicBooks-API / GetComics integration)
app.get('/api/comics', async (req, res) => {
  try {
    const category = (req.query.category as string) || 'latest';
    const pageNum = req.query.page ? parseInt(req.query.page as string, 10) : 1;
    const query = req.query.query as string | undefined;

    if (isNaN(pageNum) || pageNum < 1) {
      return res.status(400).json({ error: 'Invalid page number' });
    }

    const results = await getComics.fetchComics(category, pageNum, query);
    res.json(results);
  } catch (error) {
    console.error('Comics list error:', error);
    res.status(500).json({ error: (error as Error).message });
  }
});

app.get('/api/comics/detail', async (req, res) => {
  try {
    const url = req.query.url as string;
    if (!url) {
      return res.status(400).json({ error: 'url query parameter is required' });
    }
    const detail = await getComics.fetchComicDetail(url);
    res.json(detail);
  } catch (error) {
    console.error('Comic detail error:', error);
    res.status(500).json({ error: (error as Error).message });
  }
});

// Image proxy endpoint to avoid hotlink/CORS issues on comic covers & chapter pages
app.get('/api/image', async (req, res) => {
  try {
    const url = req.query.url as string;
    if (!url || !/^https?:\/\//i.test(url)) {
      return res.status(400).json({ error: 'Valid url query parameter is required' });
    }
    const headers = {
      'User-Agent':
        'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/130.0.0.0 Safari/537.36',
      Referer: url.includes('mangadex.org')
        ? 'https://mangadex.org/'
        : url.includes('getcomics.org')
          ? 'https://getcomics.org/'
          : 'https://asurascans.com/',
    };
    let response = await fetch(url, { headers });
    if (response.status === 403) {
      response = await fetch(
        `https://goodproxy.goodproxy.workers.dev/fetch?url=${encodeURIComponent(url)}`
      );
    }
    if (!response.ok) {
      return res.status(response.status).send('Image fetch failed');
    }
    const contentType = response.headers.get('content-type') || 'image/jpeg';
    const buffer = Buffer.from(await response.arrayBuffer());
    res.setHeader('Content-Type', contentType);
    res.setHeader('Cache-Control', 'public, max-age=86400');
    res.send(buffer);
  } catch (error) {
    console.error('Image proxy error:', error);
    res.status(500).json({ error: 'Failed to proxy image' });
  }
});

// Health check endpoint
app.get('/health', (req, res) => {
  res.json({ status: 'ok', service: 'yami-scans-api' });
});

// Serve built frontend (web/dist) when running as a unified server (e.g., Render)
const webDistCandidates = [
  path.resolve(__dirname, '../../../web/dist'),
  path.resolve(__dirname, '../../web/dist'),
  path.resolve(process.cwd(), 'web/dist'),
];
const webDist = webDistCandidates.find((p) => fs.existsSync(path.join(p, 'index.html')));

if (webDist) {
  app.use(express.static(webDist, { maxAge: '7d' }));
  app.get('*', (req, res, next) => {
    if (req.path.startsWith('/api/') || req.path === '/health') return next();
    res.sendFile(path.join(webDist, 'index.html'));
  });
}

// Handle 404 for unmatched API routes
app.use((req, res) => {
  res.status(404).json({ error: 'Not Found' });
});

// Export the Express app
export default app;
