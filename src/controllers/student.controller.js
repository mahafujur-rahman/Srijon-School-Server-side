import { randomUUID } from 'node:crypto';
import { readFile, writeFile } from 'node:fs/promises';
import path from 'node:path';
import Student from '../models/Student.js';
import { publicUploadPath, removeUploadedPhoto, uploadDirectory } from '../config/uploads.js';
import AppError from '../utils/AppError.js';
import { generateApplicationId } from '../utils/applicationId.js';
import { validateStudentPayload } from '../validators/student.validator.js';

const photoExtensionByMime = {
  'image/jpeg': '.jpg',
  'image/png': '.png',
  'image/webp': '.webp',
};

async function saveStudentPhoto(file) {
  const filename = `${randomUUID()}${photoExtensionByMime[file.mimetype]}`;
  await writeFile(path.join(uploadDirectory, filename), file.buffer, { flag: 'wx' });
  return `${publicUploadPath}/${filename}`;
}

function parsePagination(query) {
  const page = Math.max(1, Number.parseInt(query.page, 10) || 1);
  const limit = Math.min(100, Math.max(1, Number.parseInt(query.limit, 10) || 20));
  return { page, limit, skip: (page - 1) * limit };
}

function getStudentFilter(query) {
  const filter = {};
  if (query.applyingClass) filter.applyingClass = query.applyingClass;
  if (typeof query.search === 'string' && query.search.trim()) {
    const escaped = query.search.trim().replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    filter.$or = [
      { studentName: { $regex: escaped, $options: 'i' } },
      { applicationId: { $regex: escaped, $options: 'i' } },
      { guardianPhone: { $regex: escaped, $options: 'i' } },
    ];
  }
  return filter;
}

export async function createStudent(request, response) {
  const input = validateStudentPayload(request.body, { file: request.file });
  const savedPhotoPath = request.file ? await saveStudentPhoto(request.file) : null;

  try {
    const student = await Student.create({
      ...input,
      studentPhoto: savedPhotoPath || input.studentPhoto,
      applicationId: generateApplicationId(),
    });
    response.status(201).json({ message: 'Student application created.', data: student });
  } catch (error) {
    if (savedPhotoPath) await removeUploadedPhoto(savedPhotoPath);
    throw error;
  }
}

export async function listStudents(request, response) {
  const { page, limit, skip } = parsePagination(request.query);
  const filter = getStudentFilter(request.query);
  const [students, total] = await Promise.all([
    Student.find(filter).sort({ createdAt: -1 }).skip(skip).limit(limit).lean(),
    Student.countDocuments(filter),
  ]);

  response.status(200).json({
    data: students,
    pagination: { page, limit, total, totalPages: Math.ceil(total / limit) },
  });
}

export async function getStudent(request, response) {
  if (!/^[a-f\d]{24}$/i.test(request.params.id)) throw new AppError('Student ID is invalid.', 400);
  const student = await Student.findById(request.params.id).lean();
  if (!student) throw new AppError('Student application not found.', 404);
  response.status(200).json({ data: student });
}

export async function getStudentPhoto(request, response) {
  if (!/^[a-f\d]{24}$/i.test(request.params.id)) throw new AppError('Student ID is invalid.', 400);
  const student = await Student.findById(request.params.id).select('studentPhoto').lean();
  if (!student) throw new AppError('Student application not found.', 404);
  if (!student.studentPhoto) throw new AppError('Student photo not found.', 404);
  const photoName = path.basename(student.studentPhoto);
  const photoPath = path.join(uploadDirectory, photoName);
  let photo;
  try {
    photo = await readFile(photoPath);
  } catch (error) {
    if (error.code === 'ENOENT') throw new AppError('Student photo not found.', 404);
    throw error;
  }
  const contentTypeByExtension = { '.jpg': 'image/jpeg', '.png': 'image/png', '.webp': 'image/webp' };
  response.set({
    'Content-Type': contentTypeByExtension[path.extname(photoName).toLowerCase()] || 'application/octet-stream',
    'Cache-Control': 'public, max-age=3600',
    'X-Content-Type-Options': 'nosniff',
  });
  response.status(200).send(photo);
}

export async function updateStudent(request, response) {
  if (!/^[a-f\d]{24}$/i.test(request.params.id)) throw new AppError('Student ID is invalid.', 400);
  const student = await Student.findById(request.params.id);
  if (!student) throw new AppError('Student application not found.', 404);

  const incoming = validateStudentPayload(request.body, { file: request.file, partial: true });
  const merged = {
    studentName: incoming.studentName ?? student.studentName,
    dateOfBirth: incoming.dateOfBirth ?? student.dateOfBirth,
    gender: incoming.gender ?? student.gender,
    applyingClass: incoming.applyingClass ?? student.applyingClass,
    fatherName: incoming.fatherName ?? student.fatherName,
    motherName: incoming.motherName ?? student.motherName,
    guardianPhone: incoming.guardianPhone ?? student.guardianPhone,
    email: incoming.email ?? student.email,
    presentAddress: incoming.presentAddress ?? student.presentAddress,
    previousSchool: incoming.previousSchool ?? student.previousSchool,
    studentPhoto: incoming.file ? student.studentPhoto : incoming.studentPhoto ?? student.studentPhoto,
  };
  const validated = validateStudentPayload(merged);
  const oldPhotoPath = student.studentPhoto;
  let newPhotoPath;

  try {
    if (incoming.file) {
      newPhotoPath = await saveStudentPhoto(incoming.file);
      validated.studentPhoto = newPhotoPath;
    }
    student.set(validated);
    await student.save();
  } catch (error) {
    if (newPhotoPath) await removeUploadedPhoto(newPhotoPath);
    throw error;
  }

  if (newPhotoPath && oldPhotoPath !== newPhotoPath) {
    await removeUploadedPhoto(oldPhotoPath).catch((error) => console.error('Could not remove the replaced student photo:', error.message));
  }
  response.status(200).json({ message: 'Student application updated.', data: student });
}

export async function deleteStudent(request, response) {
  if (!/^[a-f\d]{24}$/i.test(request.params.id)) throw new AppError('Student ID is invalid.', 400);
  const student = await Student.findByIdAndDelete(request.params.id);
  if (!student) throw new AppError('Student application not found.', 404);
  await removeUploadedPhoto(student.studentPhoto).catch((error) => console.error('Could not remove the deleted student photo:', error.message));
  response.status(200).json({ message: 'Student application deleted.', data: { id: student.id, applicationId: student.applicationId } });
}
