import { randomUUID } from 'node:crypto';
import { readFile } from 'node:fs/promises';
import path from 'node:path';
import { v2 as cloudinary } from 'cloudinary';
import { removeUploadedPhoto, uploadDirectory } from '../config/uploads.js';
import AppError from '../utils/AppError.js';

const cloudReference = /^cloudinary:(jpg|jpeg|png|webp):(srijon-school\/students\/[a-f\d-]{36})$/i;

export function isCloudPhoto(reference) {
  return typeof reference === 'string' && cloudReference.test(reference);
}

function configureCloudinary() {
  const cloudName = process.env.CLOUDINARY_CLOUD_NAME;
  const apiKey = process.env.CLOUDINARY_API_KEY;
  const apiSecret = process.env.CLOUDINARY_API_SECRET;
  if (!cloudName || !apiKey || !apiSecret) {
    throw new AppError('Cloud photo storage is not configured.', 503);
  }
  cloudinary.config({ cloud_name: cloudName, api_key: apiKey, api_secret: apiSecret, secure: true });
}

export async function saveStudentPhoto(file) {
  configureCloudinary();
  const publicId = `srijon-school/students/${randomUUID()}`;
  try {
    const result = await new Promise((resolve, reject) => {
      const upload = cloudinary.uploader.upload_stream({
        public_id: publicId,
        resource_type: 'image',
        type: 'authenticated',
        overwrite: false,
      }, (error, result) => error ? reject(error) : resolve(result));
      upload.end(file.buffer);
    });
    return `cloudinary:${result.format}:${result.public_id}`;
  } catch {
    throw new AppError('Cloud photo upload failed. Please try again.', 502);
  }
}

export async function readStudentPhoto(reference) {
  const match = typeof reference === 'string' && reference.match(cloudReference);
  if (match) {
    configureCloudinary();
    const [, format, publicId] = match;
    const url = cloudinary.url(publicId, {
      resource_type: 'image', type: 'authenticated', sign_url: true, secure: true, format,
    });
    let response;
    try {
      response = await fetch(url, { signal: AbortSignal.timeout(15000) });
      if (!response.ok) throw new Error('Photo unavailable');
      return {
        buffer: Buffer.from(await response.arrayBuffer()),
        contentType: format === 'jpg' ? 'image/jpeg' : `image/${format}`,
      };
    } catch {
      throw new AppError('Student photo could not be retrieved.', 502);
    }
  }

  // Older records may still reference files in the original uploads directory.
  if (typeof reference !== 'string' || !/^\/uploads\/[A-Za-z0-9._-]+\.(?:png|jpe?g|webp)$/i.test(reference)) {
    throw new AppError('Student photo not found.', 404);
  }
  const filename = path.basename(reference);
  try {
    const buffer = await readFile(path.join(uploadDirectory, filename));
    const types = { '.jpg': 'image/jpeg', '.jpeg': 'image/jpeg', '.png': 'image/png', '.webp': 'image/webp' };
    return { buffer, contentType: types[path.extname(filename).toLowerCase()] };
  } catch (error) {
    if (error.code === 'ENOENT') throw new AppError('Student photo not found.', 404);
    throw error;
  }
}

export async function deleteStudentPhoto(reference) {
  const match = typeof reference === 'string' && reference.match(cloudReference);
  if (!match) return removeUploadedPhoto(reference);
  configureCloudinary();
  const result = await cloudinary.uploader.destroy(match[2], { resource_type: 'image', type: 'authenticated' });
  if (!['ok', 'not found'].includes(result.result)) throw new Error('Cloud photo deletion failed.');
}
