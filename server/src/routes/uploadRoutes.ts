import { Router, Request, Response } from 'express';
import multer from 'multer';
import path from 'path';
import { randomUUID } from 'crypto';
import { StorageService } from '../services/storageService';
import { authMiddleware } from '../middlewares/auth';
import { HttpError, sendError } from '../utils/httpError';

const router = Router();
// PLIKI W PAMIĘCI RAM PRZED WYSYŁKĄ, dlatego z limitem rozmiaru
const upload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 5 * 1024 * 1024, files: 1 }
}).single('file');
const storageService = new StorageService();

// Bucket jest publiczny: typ pliku wynika z tej listy, a nie z nagłówka podanego przez klienta.
const ALLOWED_TYPES: Record<string, string> = {
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.png': 'image/png',
  '.gif': 'image/gif',
  '.webp': 'image/webp',
  '.pdf': 'application/pdf',
  '.txt': 'text/plain; charset=utf-8',
  '.md': 'text/plain; charset=utf-8',
  '.csv': 'text/csv; charset=utf-8',
  '.zip': 'application/zip',
  '.doc': 'application/msword',
  '.docx': 'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
  '.xls': 'application/vnd.ms-excel',
  '.xlsx': 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
  '.ppt': 'application/vnd.ms-powerpoint',
  '.pptx': 'application/vnd.openxmlformats-officedocument.presentationml.presentation'
};

router.post('/', authMiddleware, upload, async (req: Request, res: Response) => {
  try {
    if (!req.file) throw new HttpError(400, 'Brak pliku w żądaniu');

    const extension = path.extname(req.file.originalname).toLowerCase();
    const contentType = ALLOWED_TYPES[extension];
    if (!contentType) throw new HttpError(400, 'Niedozwolony typ pliku.');

    const filePath = `uploads/${randomUUID()}${extension}`;
    res.json(await storageService.uploadFile(filePath, req.file.buffer, contentType));
  } catch (err: any) {
    sendError(res, err);
  }
});

export default router;
