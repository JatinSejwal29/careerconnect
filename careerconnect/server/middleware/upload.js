const multer = require('multer');
const ApiError = require('../utils/ApiError');

// Files are kept in memory, validated, then handed to utils/storage.js.
const memory = multer.memoryStorage();

const pdfUpload = multer({
  storage: memory,
  limits: { fileSize: 2 * 1024 * 1024 }, // 2 MB
  fileFilter: (req, file, cb) =>
    file.mimetype === 'application/pdf' ? cb(null, true) : cb(new ApiError(400, 'Only PDF files are allowed for resumes')),
}).single('resume');

const imageUpload = multer({
  storage: memory,
  limits: { fileSize: 1024 * 1024 }, // 1 MB
  fileFilter: (req, file, cb) =>
    ['image/png', 'image/jpeg', 'image/webp'].includes(file.mimetype)
      ? cb(null, true)
      : cb(new ApiError(400, 'Logo must be a PNG, JPG or WEBP image')),
}).single('logo');

// Extra safety: a real PDF starts with "%PDF" regardless of what the client claims.
const verifyPdfSignature = (req, res, next) => {
  if (!req.file) return next(new ApiError(400, 'Please attach a PDF file in the "resume" field'));
  if (req.file.buffer.slice(0, 4).toString() !== '%PDF') return next(new ApiError(400, 'The uploaded file is not a valid PDF'));
  next();
};

const requireImage = (req, res, next) => {
  if (!req.file) return next(new ApiError(400, 'Please attach an image in the "logo" field'));
  next();
};

module.exports = { pdfUpload, imageUpload, verifyPdfSignature, requireImage };
