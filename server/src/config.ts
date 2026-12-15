import path from 'path';
import dotenv from 'dotenv';

dotenv.config();

export const PORT = Number(process.env.PORT) || 3000;
export const HOST = '0.0.0.0';

export const ALLOWED_ORIGIN = (
  process.env.CLIENT_URL || 'http://localhost:5173'
).replace(/\/+$/, '');

export const UPLOADS_DIR = path.resolve(__dirname, '..', 'uploads');
export const MAX_PDF_SIZE_BYTES = 20 * 1024 * 1024; // 20 MB
