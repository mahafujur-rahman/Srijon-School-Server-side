import 'dotenv/config';
import assert from 'node:assert/strict';
import { once } from 'node:events';
import { after, before, test } from 'node:test';
import mongoose from 'mongoose';
import app from '../src/app.js';
import { deleteStudentPhoto } from '../src/services/studentPhoto.service.js';
import Student from '../src/models/Student.js';

const mongoUri = process.env.MONGODB_URI_TEST || 'mongodb://127.0.0.1:27017/srijon-school-test';
let server;
let baseUrl;
let createdStudentId;

before(async () => {
  await mongoose.connect(mongoUri);
  await Student.init();
  server = app.listen(0);
  await once(server, 'listening');
  baseUrl = `http://127.0.0.1:${server.address().port}`;
});

after(async () => {
  if (createdStudentId) {
    const leftover = await Student.findByIdAndDelete(createdStudentId).catch(() => null);
    if (leftover) await deleteStudentPhoto(leftover.studentPhoto).catch(() => {});
  }
  if (server) await new Promise((resolve, reject) => server.close((error) => error ? reject(error) : resolve()));
  await mongoose.disconnect();
});

test('student API supports validation and complete CRUD against MongoDB', async () => {
  const photoBytes = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAIAAACQd1PeAAAADUlEQVR4nGP4z8AAAAMBAQDJ/pLvAAAAAElFTkSuQmCC', 'base64');
  const form = new FormData();
  const fields = {
    studentName: 'Test Learner',
    dateOfBirth: '2015-04-12',
    gender: 'Female',
    applyingClass: 'Class 1',
    fatherName: 'Test Father',
    motherName: 'Test Mother',
    guardianPhone: '+8801712345678',
    email: 'test.learner@example.com',
    presentAddress: 'Test address, Rajshahi',
    previousSchool: 'N/A',
  };
  Object.entries(fields).forEach(([key, value]) => form.append(key, value));
  form.append('studentPhoto', new Blob([photoBytes], { type: 'image/png' }), 'student.png');

  const createdResponse = await fetch(`${baseUrl}/api/students`, { method: 'POST', body: form });
  assert.equal(createdResponse.status, 201);
  const created = (await createdResponse.json()).data;
  createdStudentId = created._id;
  assert.match(created.applicationId, /^SJR-\d{4}-[A-F\d]{10}$/);
  assert.equal(created.studentName, fields.studentName);
  assert.equal(created.guardianPhone, fields.guardianPhone);
  assert.match(created.studentPhoto, /^cloudinary:(png|jpg|jpeg|webp):srijon-school\/students\//);
  assert.equal(await Student.countDocuments({ applicationId: created.applicationId }), 1);
  await assert.rejects(
    () => Student.create({ ...fields, applicationId: created.applicationId, studentPhoto: created.studentPhoto }),
    (error) => error.code === 11000,
  );

  const publicList = await fetch(`${baseUrl}/api/students`, {
    headers: { origin: 'https://srijon-school-client-side.vercel.app' },
  });
  assert.equal(publicList.status, 200);
  assert.equal(
    publicList.headers.get('access-control-allow-origin'),
    'https://srijon-school-client-side.vercel.app',
  );

  const blockedOriginResponse = await fetch(`${baseUrl}/api/students`, { headers: { origin: 'https://blocked.example' } });
  assert.equal(blockedOriginResponse.status, 403);

  const photoResponse = await fetch(`${baseUrl}/api/students/${created._id}/photo`);
  assert.equal(photoResponse.status, 200);
  assert.match(photoResponse.headers.get('content-type'), /image\/png/);

  const listResponse = await fetch(`${baseUrl}/api/students?page=1&limit=5`);
  assert.equal(listResponse.status, 200);
  const list = await listResponse.json();
  assert.ok(list.data.some((student) => student._id === created._id));
  assert.equal(list.pagination.page, 1);
  assert.equal(list.pagination.limit, 5);

  const searchByNameResponse = await fetch(`${baseUrl}/api/students?search=Test%20Learner`);
  assert.equal(searchByNameResponse.status, 200);
  assert.ok((await searchByNameResponse.json()).data.some((student) => student._id === created._id));
  const searchByApplicationIdResponse = await fetch(`${baseUrl}/api/students?search=${encodeURIComponent(created.applicationId)}`);
  assert.equal(searchByApplicationIdResponse.status, 200);
  assert.ok((await searchByApplicationIdResponse.json()).data.some((student) => student._id === created._id));
  const classFilterResponse = await fetch(`${baseUrl}/api/students?applyingClass=Class%201`);
  assert.equal(classFilterResponse.status, 200);
  assert.ok((await classFilterResponse.json()).data.some((student) => student._id === created._id));

  const getResponse = await fetch(`${baseUrl}/api/students/${created._id}`);
  assert.equal(getResponse.status, 200);
  assert.equal((await getResponse.json()).data.applicationId, created.applicationId);

  const invalidIdResponse = await fetch(`${baseUrl}/api/students/not-an-object-id`);
  assert.equal(invalidIdResponse.status, 400);

  const invalidPhoneResponse = await fetch(`${baseUrl}/api/students`, {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify({ ...fields, guardianPhone: '1234', studentPhoto: '/uploads/example.png' }),
  });
  assert.equal(invalidPhoneResponse.status, 400);
  assert.ok((await invalidPhoneResponse.json()).details.guardianPhone);

  const clientApplicationIdResponse = await fetch(`${baseUrl}/api/students`, {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify({ ...fields, studentPhoto: '/uploads/example.png', applicationId: created.applicationId }),
  });
  assert.equal(clientApplicationIdResponse.status, 400);
  assert.ok((await clientApplicationIdResponse.json()).details.applicationId);

  const updateResponse = await fetch(`${baseUrl}/api/students/${created._id}`, {
    method: 'PUT',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify({ studentName: 'Updated Test Learner' }),
  });
  assert.equal(updateResponse.status, 200);
  assert.equal((await updateResponse.json()).data.studentName, 'Updated Test Learner');

  const replacement = new FormData();
  replacement.append('studentPhoto', new Blob([photoBytes], { type: 'image/png' }), 'replacement.png');
  const photoUpdate = await fetch(`${baseUrl}/api/students/${created._id}`, { method: 'PUT', body: replacement });
  assert.equal(photoUpdate.status, 200);
  const updatedPhoto = (await photoUpdate.json()).data.studentPhoto;
  assert.match(updatedPhoto, /^cloudinary:/);
  assert.notEqual(updatedPhoto, created.studentPhoto);
  assert.equal((await fetch(`${baseUrl}/api/students/${created._id}/photo`)).status, 200);

  const deleteResponse = await fetch(`${baseUrl}/api/students/${created._id}`, {
    method: 'DELETE',
  });
  assert.equal(deleteResponse.status, 200);
  assert.equal((await deleteResponse.json()).data.applicationId, created.applicationId);
  createdStudentId = undefined;

  const missingResponse = await fetch(`${baseUrl}/api/students/${created._id}`);
  assert.equal(missingResponse.status, 404);
});
