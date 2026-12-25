import { Router } from 'express';
import {
  createStudent,
  deleteStudent,
  getStudent,
  getStudentPhoto,
  listStudents,
  updateStudent,
} from '../controllers/student.controller.js';
import { studentPhotoUpload } from '../config/uploads.js';

const router = Router();

router.route('/')
  .post(studentPhotoUpload.single('studentPhoto'), createStudent)
  .get(listStudents);

router.get('/:id/photo', getStudentPhoto);

router.route('/:id')
  .get(getStudent)
  .put(studentPhotoUpload.single('studentPhoto'), updateStudent)
  .delete(deleteStudent);

export default router;
