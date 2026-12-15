import path from 'path';
import dotenv from 'dotenv';

dotenv.config();

export const PORT = Number(process.env.PORT) || 3000;
export const HOST = '0.0.0.0';

export const ALLOWED_ORIGIN = (
  process.env.CLIENT_URL || 'http://localhost:5173'
).replace(/\/+$/, '');

export const UPLOADS_DIR = path.resolve(__dirname, '..', 'uploads');

const parsedMaxMb = Number(process.env.MAX_PDF_MB);
export const MAX_PDF_MB =
  Number.isFinite(parsedMaxMb) && parsedMaxMb > 0 ? parsedMaxMb : 100;
export const MAX_PDF_SIZE_BYTES = MAX_PDF_MB * 1024 * 1024;

const parsedTtlMinutes = Number(process.env.ROOM_TTL_MINUTES);
export const ROOM_TTL_MINUTES =
  Number.isFinite(parsedTtlMinutes) && parsedTtlMinutes > 0
    ? parsedTtlMinutes
    : 120;
export const ROOM_TTL_MS = ROOM_TTL_MINUTES * 60 * 1000;
export const CLEANUP_INTERVAL_MS = 15 * 60 * 1000; // Check every 15 minutes
