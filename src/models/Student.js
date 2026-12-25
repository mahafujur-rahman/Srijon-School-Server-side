import mongoose from 'mongoose';

export const APPLYING_CLASSES = [
  'Nursery', 'KG',
  'Class 1', 'Class 2', 'Class 3', 'Class 4', 'Class 5',
  'Class 6', 'Class 7', 'Class 8', 'Class 9', 'Class 10',
];

export const GENDER_OPTIONS = ['Female', 'Male', 'Other', 'Prefer not to say'];

const studentSchema = new mongoose.Schema({
  applicationId: {
    type: String,
    required: true,
    unique: true,
    immutable: true,
    trim: true,
  },
  studentName: { type: String, required: true, trim: true, minlength: 2, maxlength: 120 },
  dateOfBirth: { type: Date, required: true },
  gender: { type: String, required: true, enum: GENDER_OPTIONS },
  applyingClass: { type: String, required: true, enum: APPLYING_CLASSES },
  fatherName: { type: String, required: true, trim: true, minlength: 2, maxlength: 120 },
  motherName: { type: String, required: true, trim: true, minlength: 2, maxlength: 120 },
  guardianPhone: { type: String, required: true, trim: true, maxlength: 20 },
  email: { type: String, trim: true, lowercase: true, maxlength: 254, default: '' },
  presentAddress: { type: String, required: true, trim: true, minlength: 5, maxlength: 500 },
  previousSchool: { type: String, required: true, trim: true, minlength: 1, maxlength: 180 },
  studentPhoto: { type: String, required: true, trim: true, maxlength: 500 },
}, { timestamps: true, versionKey: false });

studentSchema.index({ createdAt: -1 });
studentSchema.index({ applyingClass: 1, createdAt: -1 });

const Student = mongoose.model('Student', studentSchema);

export default Student;
