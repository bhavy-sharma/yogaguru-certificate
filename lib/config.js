// Everything you are likely to change lives in this file or in .env.local.

export const INSTITUTE = {
  name: 'The Yogaguru Institute',
  address: 'B 196 Sector 52 Noida',
  addressFull: 'B 196 Sector 52 Noida UP Pin 201301',
  phone: '+91 120 320 3535',
  mobile: '+91-9911316600',
  website: 'www.theyogaguru.online',
};

// One entry per course length. The certificate picks the entry from the course hours.
export const COURSES = {
  200: {
    title: 'RYT 200HRS',
    badge: '9.png',
    includes:
      'Philosophy & Science of Yoga, Shatkarma, Asana, Pranayama, Bandhas, Mudras, Chakras, Meditation, Human Anatomy & Physiology, Yoga Therapy, and Teaching Methodology',
  },
  500: {
    title: 'RYT 500HRS',
    badge: '10.png',
    includes:
      'Be Your Own Doctor, Food Mantra, Diet Therapy, Hatha Yoga Pradipika, Gherand Sanhita, Yoga Therapy, Naturopathy, Swasthyvrata of Ayurveda, Yogasana, Pranayama, Meditation, Human Anatomy & Physiology, Foundations of Yoga Therapy, Yoga Teaching Plan, and Yoga Etiquette',
  },
  1000: {
    title: 'RYT 1000HRS',
    badge: '8.png',
    lineWidth: 680, // narrower lines, as on the original
    includes:
      'Yoga Darshan, Samkhya Darshan, Bhagavad Gita, Shiva Samhita, Yoga Upanishads, Jain Yoga, Buddha Yoga, Hatha Yoga Pradipika, and Gheranda Samhita.',
  },
};

// Printed under the name on the ID card when the user has no "designation".
export const DEFAULT_DESIGNATION = 'YOGA TEACHER TRAINEE';

// Field names to look for, in order. The first one with a value wins.
// The enrollment is searched first, then the user.
export const FIELDS = {
  name: ['fullName', 'name'],
  fatherName: ['fatherName', 'fathersName', 'fatherFullName', 'father_name', 'guardianName'],
  email: ['email'],
  phone: ['contactNumber', 'phoneNumber', 'phone', 'mobile'],
  photo: ['profilePicture', 'photo', 'avatar'],
  startDate: ['joiningDate', 'startDate'],
  endDate: ['expectedCompletionDate', 'completionDate', 'endDate'],
  courseName: ['title', 'courseTitle', 'name', 'courseName'],
  courseHours: ['hours', 'totalHours', 'courseHours', 'title', 'courseTitle', 'name', 'courseName', 'slug', 'duration'],
};

// Files in assets/images. To replace one, save the new picture under the same name.
// Empty transparent space around a picture is ignored, so only its visible part is placed.
export const IMAGES = [
  { file: '1.png', use: 'Certificate background: gold border and lotus', on: ['certificate'] },
  { file: '2.png', use: 'Yogaguru logo', on: ['idCard', 'certificate'] },
  { file: '3.png', use: 'Founder signature (turned white on the ID card)', on: ['idCard', 'certificate'] },
  { file: '4.png', use: 'Director signature', on: ['certificate'] },
  { file: '5.png', use: 'Holistic Healthcare Foundation Society logo', on: ['certificate'] },
  { file: '6.png', use: 'Women Health Research Foundation logo', on: ['certificate'] },
  { file: '7.png', use: 'Indian Yoga Association logo', on: ['certificate'] },
  { file: '8.png', use: 'RYT 1000 badge', on: ['certificate'], hours: 1000 },
  { file: '9.png', use: 'RYT 200 badge', on: ['certificate'], hours: 200 },
  { file: '10.png', use: 'RYT 500 badge', on: ['certificate'], hours: 500 },
];

export const settings = {
  get users() { return process.env.USERS_COLLECTION || 'users'; },
  get enrollments() { return process.env.ENROLLMENTS_COLLECTION || 'teachertrainingenrollments'; },
  get courses() { return process.env.COURSES_COLLECTION || 'courses'; },
  get autoSend() { return process.env.AUTO_SEND === 'true'; },
  get autoSendFrom() { return /^\d{4}-\d{2}-\d{2}$/.test(process.env.AUTO_SEND_FROM || '') ? process.env.AUTO_SEND_FROM : null; },
  get numberStart() { return Number(process.env.NUMBER_START || 2000); },
  get requirePaid() { return process.env.REQUIRE_PAID !== 'false'; },
  get photoHosts() { return (process.env.PHOTO_HOSTS || 'res.cloudinary.com').split(',').map((h) => h.trim()).filter(Boolean); },
  get appUrl() { return (process.env.APP_URL || 'http://localhost:3000').replace(/\/$/, ''); },
};
