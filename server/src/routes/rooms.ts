import path from 'path';
import { Router, Request, Response, NextFunction } from 'express';
import multer from 'multer';
import { MAX_PDF_MB, MAX_PDF_SIZE_BYTES, UPLOADS_DIR } from '../config';
import { roomStore } from '../services/roomStore';

const storage = multer.diskStorage({
  destination: (_req, _file, cb) => {
    cb(null, UPLOADS_DIR);
  },
  filename: (_req, file, cb) => {
    const safeBase = path
      .basename(file.originalname, path.extname(file.originalname))
      .replace(/[^a-zA-Z0-9_-]/g, '_')
      .slice(0, 48);
    const uniqueSuffix = `${Date.now()}-${Math.round(Math.random() * 1e6)}`;
    cb(null, `${safeBase || 'presentation'}-${uniqueSuffix}.pdf`);
  },
});

const upload = multer({
  storage,
  limits: {
    fileSize: MAX_PDF_SIZE_BYTES,
  },
  fileFilter: (_req, file, cb) => {
    const ext = path.extname(file.originalname).toLowerCase();
    const isPdfMime = file.mimetype === 'application/pdf';
    const isPdfExt = ext === '.pdf';

    if (isPdfMime || isPdfExt) {
      cb(null, true);
      return;
    }

    cb(new Error('Solo se permiten archivos en formato PDF (.pdf).'));
  },
});

export function createRoomsRouter(): Router {
  const router = Router();

  router.post(
    '/',
    (req: Request, res: Response, next: NextFunction) => {
      upload.single('pdf')(req, res, (err: unknown) => {
        if (err instanceof multer.MulterError) {
          if (err.code === 'LIMIT_FILE_SIZE') {
            res.status(413).json({
              error: `El archivo PDF supera el tamaño máximo permitido de ${MAX_PDF_MB} MB.`,
            });
            return;
          }
          res.status(400).json({ error: `Error al subir el archivo: ${err.message}` });
          return;
        }
        if (err instanceof Error) {
          res.status(400).json({ error: err.message });
          return;
        }
        next();
      });
    },
    (req: Request, res: Response) => {
      if (!req.file) {
        res.status(400).json({ error: 'Debes adjuntar un archivo PDF.' });
        return;
      }

      const pdfUrl = `/uploads/${req.file.filename}`;
      const originalName = Buffer.from(req.file.originalname, 'latin1').toString('utf8');

      const room = roomStore.createRoom({
        pdfUrl,
        pdfPath: req.file.path,
        fileName: originalName || req.file.originalname,
      });

      res.status(201).json({
        roomId: room.roomId,
        hostToken: room.hostToken,
        pdfUrl: room.pdfUrl,
        fileName: room.fileName,
      });
    }
  );

  router.get('/:roomId', (req: Request, res: Response) => {
    const rawRoomId = req.params.roomId;
    const roomIdParam = Array.isArray(rawRoomId) ? rawRoomId[0] : rawRoomId;
    const room = roomStore.getRoom(roomIdParam);

    if (!room) {
      res.status(404).json({
        exists: false,
        error: 'Sala no encontrada. Verifica el código de 6 caracteres.',
      });
      return;
    }

    res.json({
      exists: true,
      roomId: room.roomId,
      fileName: room.fileName,
      participantCount: room.participants.size,
    });
  });

  return router;
}
