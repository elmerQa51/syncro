export const API_URL = (import.meta.env.VITE_API_URL || 'http://localhost:3000').replace(/\/$/, '');

const parsedMaxMb = Number(import.meta.env.VITE_MAX_PDF_MB);
export const MAX_PDF_MB =
  Number.isFinite(parsedMaxMb) && parsedMaxMb > 0 ? parsedMaxMb : 100;
export const MAX_PDF_BYTES = MAX_PDF_MB * 1024 * 1024;
