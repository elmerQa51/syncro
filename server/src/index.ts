import fs from 'fs';
import http from 'http';
import path from 'path';
import express from 'express';
import cors from 'cors';
import { Server } from 'socket.io';
import {
  ALLOWED_ORIGIN,
  CLEANUP_INTERVAL_MS,
  HOST,
  MAX_PDF_MB,
  PORT,
  ROOM_TTL_MINUTES,
  ROOM_TTL_MS,
  UPLOADS_DIR,
} from './config';
import { createRoomsRouter } from './routes/rooms';
import { roomStore } from './services/roomStore';
import { registerSocketHandlers } from './socket/registerSocketHandlers';
import { ClientToServerEvents, ServerToClientEvents } from './types/room';

// Ensure uploads directory exists (important on ephemeral filesystems like Render)
fs.mkdirSync(UPLOADS_DIR, { recursive: true });

// Clean up any orphaned PDFs left over from a previous process run
for (const entry of fs.readdirSync(UPLOADS_DIR)) {
  if (entry.toLowerCase().endsWith('.pdf')) {
    fs.promises.unlink(path.join(UPLOADS_DIR, entry)).catch(() => {
      // Ignore transient unlink errors
    });
  }
}

const app = express();

const corsOptions = {
  origin: ALLOWED_ORIGIN,
  methods: ['GET', 'POST', 'HEAD', 'OPTIONS'],
  allowedHeaders: ['Content-Type', 'Range'],
  exposedHeaders: [
    'Accept-Ranges',
    'Content-Encoding',
    'Content-Length',
    'Content-Range',
  ],
};

// Apply CORS before static files and routes so pdfjs-dist can stream PDFs via HTTP Range requests
app.use(cors(corsOptions));
app.use(express.json());

// Healthcheck endpoint for Render and monitoring
app.get('/health', (_req, res) => {
  res.json({ status: 'ok' });
});

// Serve uploaded PDFs with Range support and cross-origin headers preserved
app.use(
  '/uploads',
  (_req, res, next) => {
    res.setHeader('Cross-Origin-Resource-Policy', 'cross-origin');
    next();
  },
  express.static(UPLOADS_DIR, {
    acceptRanges: true,
    maxAge: '1h',
  })
);

app.use('/api/rooms', createRoomsRouter());

const httpServer = http.createServer(app);

const io = new Server<ClientToServerEvents, ServerToClientEvents>(httpServer, {
  cors: {
    origin: ALLOWED_ORIGIN,
    methods: ['GET', 'POST'],
  },
});

registerSocketHandlers(io);

// Periodically free temporary PDFs from empty inactive rooms
const cleanupTimer = setInterval(() => {
  const expired = roomStore.cleanupInactiveRooms(ROOM_TTL_MS);
  for (const item of expired) {
    fs.promises.unlink(item.pdfPath).catch(() => {
      // File may already be removed
    });
  }
  if (expired.length > 0) {
    console.log(
      `[Syncro Server] Cleaned up ${expired.length} inactive room(s) and temporary PDFs.`
    );
  }
}, CLEANUP_INTERVAL_MS);
cleanupTimer.unref();

httpServer.listen(PORT, HOST, () => {
  console.log(`[Syncro Server] Running on http://${HOST}:${PORT}`);
  console.log(`[Syncro Server] Allowed CORS origin: ${ALLOWED_ORIGIN}`);
  console.log(
    `[Syncro Server] Max PDF upload: ${MAX_PDF_MB} MB | Inactive cleanup TTL: ${ROOM_TTL_MINUTES} min`
  );
});
