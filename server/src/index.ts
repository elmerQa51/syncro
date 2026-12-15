import fs from 'fs';
import http from 'http';
import express from 'express';
import cors from 'cors';
import { Server } from 'socket.io';
import { ALLOWED_ORIGIN, HOST, PORT, UPLOADS_DIR } from './config';
import { createRoomsRouter } from './routes/rooms';
import { registerSocketHandlers } from './socket/registerSocketHandlers';
import { ClientToServerEvents, ServerToClientEvents } from './types/room';

// Ensure uploads directory exists (important on ephemeral filesystems like Render)
fs.mkdirSync(UPLOADS_DIR, { recursive: true });

const app = express();

const corsOptions = {
  origin: ALLOWED_ORIGIN,
  methods: ['GET', 'POST'],
};

// Apply CORS before static files and routes so pdfjs-dist can load PDFs cross-origin
app.use(cors(corsOptions));
app.use(express.json());

// Healthcheck endpoint for Render and monitoring
app.get('/health', (_req, res) => {
  res.json({ status: 'ok' });
});

// Serve uploaded PDFs with cross-origin headers preserved
app.use(
  '/uploads',
  (_req, res, next) => {
    res.setHeader('Cross-Origin-Resource-Policy', 'cross-origin');
    next();
  },
  express.static(UPLOADS_DIR)
);

app.use('/api/rooms', createRoomsRouter());

const httpServer = http.createServer(app);

const io = new Server<ClientToServerEvents, ServerToClientEvents>(httpServer, {
  cors: corsOptions,
});

registerSocketHandlers(io);

httpServer.listen(PORT, HOST, () => {
  console.log(`[Syncro Server] Running on http://${HOST}:${PORT}`);
  console.log(`[Syncro Server] Allowed CORS origin: ${ALLOWED_ORIGIN}`);
});
