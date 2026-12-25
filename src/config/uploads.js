import { mkdir, unlink } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import multer from 'multer';
import AppError from '../utils/AppError.js';

const currentDirectory = path.dirname(fileURLToPath(import.meta.url));
export const uploadDirectory = path.resolve(currentDirectory, '../../uploads');
export const publicUploadPath = '/uploads';

export async function ensureUploadDirectory() {
  await mkdir(uploadDirectory, { recursive: true });
}

export const studentPhotoUpload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 5 * 1024 * 1024, files: 1 },
  fileFilter: (_request, file, callback) => {
    const acceptedTypes = new Set(['image/jpeg', 'image/png', 'image/webp']);
    if (!acceptedTypes.has(file.mimetype)) {
      callback(new AppError('Student photo must be a PNG, JPEG, or WebP image.', 415));
      return;
    }
    callback(null, true);
  },
});

export async function removeUploadedPhoto(photoPath) {
  if (typeof photoPath !== 'string' || !photoPath.startsWith(`${publicUploadPath}/`)) return;
  const filename = path.basename(photoPath);
  if (!filename || filename !== photoPath.slice(publicUploadPath.length + 1)) return;
  await unlink(path.join(uploadDirectory, filename)).catch((error) => {
    if (error.code !== 'ENOENT') throw error;
  });
}
