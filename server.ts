import crypto from 'crypto';
import dotenv from 'dotenv';
import express from 'express';
import fs from 'fs';
import multer from 'multer';
import path from 'path';
import { getApp, getApps, initializeApp } from 'firebase-admin/app';
import { getAuth } from 'firebase-admin/auth';
import { createServer as createViteServer } from 'vite';

dotenv.config();

const PORT = 3000;
const app = express();
app.set('trust proxy', 1);

const uploadsDir = path.resolve(process.cwd(), 'uploads');
fs.mkdirSync(uploadsDir, { recursive: true });

// Load Firebase projectId solely for ID token verification (no IAM needed)
const configPath = path.resolve(process.cwd(), 'firebase-applet-config.json');
let firebaseProjectId = '';
if (fs.existsSync(configPath)) {
  try {
    const parsed = JSON.parse(fs.readFileSync(configPath, 'utf-8')) as { projectId?: string };
    if (parsed.projectId && parsed.projectId !== 'remixed-project-id') {
      firebaseProjectId = parsed.projectId;
    }
  } catch {
    firebaseProjectId = '';
  }
}

const adminApp = firebaseProjectId
  ? getApps().length
    ? getApp()
    : initializeApp({ projectId: firebaseProjectId })
  : null;
const adminAuth = adminApp ? getAuth(adminApp) : null;

const ALLOWED_IMAGE_TYPES: Record<string, string> = {
  'image/jpeg': '.jpg',
  'image/png': '.png',
  'image/webp': '.webp',
  'image/gif': '.gif',
};

const ALLOWED_VIDEO_TYPES: Record<string, string> = {
  'video/mp4': '.mp4',
  'video/webm': '.webm',
  'video/quicktime': '.mov',
};

const MAX_IMAGE_BYTES = 8 * 1024 * 1024;
const MAX_VIDEO_BYTES = 40 * 1024 * 1024;

const upload = multer({
  storage: multer.memoryStorage(),
  limits: {
    fileSize: MAX_VIDEO_BYTES,
    files: 1,
  },
});

app.use(express.json({ limit: '1mb' }));

app.use('/uploads', (_req, res, next) => {
  res.setHeader('X-Content-Type-Options', 'nosniff');
  next();
});
app.use('/uploads', express.static(uploadsDir, { maxAge: '7d', dotfiles: 'deny' }));

app.get('/api/health', (_req, res) => {
  res.json({ ok: true, timestamp: Date.now() });
});

interface NormalizedMusicTrack {
  id: string;
  title: string;
  artist: string;
  album: string;
  coverUrl: string;
  previewUrl: string;
  durationSec: number;
  genre: string;
}

async function fetchJsonWithTimeout(url: string, timeoutMs = 6500): Promise<unknown> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    const resp = await fetch(url, {
      signal: controller.signal,
      headers: { Accept: 'application/json' },
    });
    if (!resp.ok) {
      throw new Error(`Upstream HTTP ${resp.status}`);
    }
    return await resp.json();
  } finally {
    clearTimeout(timer);
  }
}

async function searchItunesTracks(term: string, limit = 30): Promise<NormalizedMusicTrack[]> {
  const url = `https://itunes.apple.com/search?term=${encodeURIComponent(term)}&media=music&entity=song&limit=${limit}`;
  const data = (await fetchJsonWithTimeout(url)) as {
    results?: Array<{
      trackId?: number;
      trackName?: string;
      artistName?: string;
      collectionName?: string;
      artworkUrl100?: string;
      previewUrl?: string;
      trackTimeMillis?: number;
      primaryGenreName?: string;
    }>;
  };
  const results = Array.isArray(data?.results) ? data.results : [];
  return results
    .filter((r) => r.trackName && r.artistName && r.previewUrl)
    .map((r) => ({
      id: `itunes_${r.trackId ?? Math.random().toString(36).slice(2)}`,
      title: String(r.trackName).slice(0, 100),
      artist: String(r.artistName).slice(0, 100),
      album: String(r.collectionName || '').slice(0, 100),
      coverUrl: String(r.artworkUrl100 || '').replace('100x100bb', '200x200bb'),
      previewUrl: String(r.previewUrl),
      durationSec: r.trackTimeMillis ? Math.round(r.trackTimeMillis / 1000) : 30,
      genre: String(r.primaryGenreName || 'Music').slice(0, 40),
    }));
}

async function searchDeezerTracks(term: string, limit = 30): Promise<NormalizedMusicTrack[]> {
  const url = `https://api.deezer.com/search?q=${encodeURIComponent(term)}&limit=${limit}`;
  const data = (await fetchJsonWithTimeout(url)) as {
    data?: Array<{
      id?: number;
      title?: string;
      preview?: string;
      duration?: number;
      artist?: { name?: string };
      album?: { title?: string; cover_medium?: string };
    }>;
  };
  const results = Array.isArray(data?.data) ? data.data : [];
  return results
    .filter((r) => r.title && r.artist?.name && r.preview)
    .map((r) => ({
      id: `deezer_${r.id ?? Math.random().toString(36).slice(2)}`,
      title: String(r.title).slice(0, 100),
      artist: String(r.artist?.name || 'Unknown Artist').slice(0, 100),
      album: String(r.album?.title || '').slice(0, 100),
      coverUrl: String(r.album?.cover_medium || ''),
      previewUrl: String(r.preview),
      durationSec: 30,
      genre: 'Global',
    }));
}

app.get('/api/music/trending', async (req, res) => {
  const category = typeof req.query.category === 'string' ? req.query.category.trim().slice(0, 40) : '';
  const term = category && category !== 'Trending' ? category : 'top global hits';
  try {
    const tracks = await searchItunesTracks(term, 25);
    if (tracks.length > 0) {
      res.json({ tracks });
      return;
    }
  } catch {
    // Fall back to Deezer chart/search below
  }

  try {
    if (!category || category === 'Trending') {
      const chart = (await fetchJsonWithTimeout(
        'https://api.deezer.com/chart/0/tracks?limit=25',
      )) as {
        data?: Array<{
          id?: number;
          title?: string;
          preview?: string;
          artist?: { name?: string };
          album?: { title?: string; cover_medium?: string };
        }>;
      };
      const list = (chart?.data || [])
        .filter((r) => r.title && r.artist?.name && r.preview)
        .map((r) => ({
          id: `deezer_${r.id ?? Math.random().toString(36).slice(2)}`,
          title: String(r.title).slice(0, 100),
          artist: String(r.artist?.name || 'Unknown Artist').slice(0, 100),
          album: String(r.album?.title || '').slice(0, 100),
          coverUrl: String(r.album?.cover_medium || ''),
          previewUrl: String(r.preview),
          durationSec: 30,
          genre: 'Trending',
        }));
      res.json({ tracks: list });
      return;
    }

    const tracks = await searchDeezerTracks(term, 25);
    res.json({ tracks });
  } catch {
    res.status(502).json({ error: 'Unable to load music catalog right now. Please try again.' });
  }
});

app.get('/api/music/search', async (req, res) => {
  const raw = typeof req.query.q === 'string' ? req.query.q.trim().slice(0, 100) : '';
  if (!raw) {
    res.status(400).json({ error: 'Enter a song title or artist name to search.' });
    return;
  }
  try {
    let tracks = await searchItunesTracks(raw, 30);
    if (tracks.length === 0) {
      tracks = await searchDeezerTracks(raw, 25);
    }
    res.json({ tracks });
  } catch {
    try {
      const tracks = await searchDeezerTracks(raw, 25);
      res.json({ tracks });
    } catch {
      res.status(502).json({ error: 'Unable to search global music catalog right now.' });
    }
  }
});

app.post('/api/upload', upload.single('file'), async (req, res) => {
  try {
    if (!adminAuth) {
      res.status(503).json({ error: 'Authentication verification is not configured.' });
      return;
    }

    const authHeader = req.headers.authorization;
    if (!authHeader || !authHeader.startsWith('Bearer ')) {
      res.status(401).json({ error: 'Sign in required to upload media.' });
      return;
    }

    const token = authHeader.slice('Bearer '.length).trim();
    const decoded = await adminAuth.verifyIdToken(token);
    if (!decoded.email_verified) {
      res.status(403).json({ error: 'Please verify your email address before uploading media.' });
      return;
    }

    const file = req.file;
    if (!file) {
      res.status(400).json({ error: 'No media file received.' });
      return;
    }

    const kind = typeof req.body?.kind === 'string' ? req.body.kind : '';
    const baseMime = (file.mimetype || '').split(';')[0].trim().toLowerCase();
    const isImage = Boolean(ALLOWED_IMAGE_TYPES[baseMime]);
    const isVideo = Boolean(ALLOWED_VIDEO_TYPES[baseMime]);

    if (kind === 'image' && !isImage) {
      res.status(400).json({ error: 'Unsupported image format. Use JPG, PNG, WebP, or GIF.' });
      return;
    }
    if (kind === 'video' && !isVideo) {
      res.status(400).json({ error: 'Unsupported video format. Use MP4, WebM, or MOV.' });
      return;
    }
    if (!isImage && !isVideo) {
      res.status(400).json({ error: 'Unsupported file type.' });
      return;
    }

    if (isImage && file.size > MAX_IMAGE_BYTES) {
      res.status(400).json({ error: 'Image file exceeds the 8 MB limit.' });
      return;
    }
    if (isVideo && file.size > MAX_VIDEO_BYTES) {
      res.status(400).json({ error: 'Video file exceeds the 40 MB limit.' });
      return;
    }

    const ext = ALLOWED_IMAGE_TYPES[baseMime] || ALLOWED_VIDEO_TYPES[baseMime];
    const safeFilename = `${crypto.randomUUID()}${ext}`;
    const resolvedPath = path.resolve(uploadsDir, safeFilename);

    if (!resolvedPath.startsWith(uploadsDir + path.sep)) {
      res.status(400).json({ error: 'Invalid upload path.' });
      return;
    }

    await fs.promises.writeFile(resolvedPath, file.buffer);

    res.status(201).json({
      url: `/uploads/${safeFilename}`,
      mimeType: baseMime,
      size: file.size,
      mediaType: isVideo ? 'video' : 'image',
    });
  } catch (error) {
    const message = error instanceof Error ? error.message : 'Upload failed';
    if (message.includes('id-token') || message.includes('Firebase ID token')) {
      res.status(401).json({ error: 'Session expired. Please sign in again.' });
      return;
    }
    res.status(500).json({ error: 'Failed to process media upload.' });
  }
});

app.use((err: unknown, _req: express.Request, res: express.Response, _next: express.NextFunction) => {
  if (err instanceof multer.MulterError && err.code === 'LIMIT_FILE_SIZE') {
    res.status(400).json({ error: 'File exceeds the 40 MB maximum upload limit.' });
    return;
  }
  res.status(500).json({ error: 'Unexpected server error.' });
});

async function startServer() {
  if (process.env.NODE_ENV !== 'production') {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(process.cwd(), 'dist');
    app.use(express.static(distDir));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distDir, 'index.html'));
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`WitBox server running on http://0.0.0.0:${PORT}`);
  });
}

startServer();
