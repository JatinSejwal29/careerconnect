const fs = require('fs');
const path = require('path');
const crypto = require('crypto');
const cloudinary = require('cloudinary').v2;

const useCloudinary = () =>
  !!(process.env.CLOUDINARY_CLOUD_NAME && process.env.CLOUDINARY_API_KEY && process.env.CLOUDINARY_API_SECRET);

const UPLOAD_DIR = path.join(__dirname, '..', 'uploads');

// Saves an in-memory file buffer. Returns { url, publicId, resourceType }.
// - Cloudinary configured -> persistent cloud storage (use this in production)
// - otherwise             -> local ./uploads folder (development only; Render wipes it on redeploy)
async function saveFile(file, folder, req) {
  if (useCloudinary()) {
    cloudinary.config({
      cloud_name: process.env.CLOUDINARY_CLOUD_NAME,
      api_key: process.env.CLOUDINARY_API_KEY,
      api_secret: process.env.CLOUDINARY_API_SECRET,
      secure: true,
    });
    const isPdf = file.mimetype === 'application/pdf';
    return new Promise((resolve, reject) => {
      cloudinary.uploader
        .upload_stream(
          {
            folder: `careerconnect/${folder}`,
            resource_type: isPdf ? 'raw' : 'image',
            public_id: crypto.randomBytes(12).toString('hex') + (isPdf ? '.pdf' : ''),
          },
          (err, result) =>
            err ? reject(err) : resolve({ url: result.secure_url, publicId: result.public_id, resourceType: isPdf ? 'raw' : 'image' })
        )
        .end(file.buffer);
    });
  }
  const ext = file.mimetype === 'application/pdf' ? '.pdf' : path.extname(file.originalname).toLowerCase() || '.img';
  const name = `${folder}-${crypto.randomBytes(12).toString('hex')}${ext}`;
  fs.mkdirSync(UPLOAD_DIR, { recursive: true });
  fs.writeFileSync(path.join(UPLOAD_DIR, name), file.buffer);
  const base = `${req.protocol}://${req.get('host')}`;
  return { url: `${base}/uploads/${name}`, publicId: `local:${name}`, resourceType: 'local' };
}

async function deleteFile(publicId, resourceType) {
  if (!publicId) return;
  try {
    if (publicId.startsWith('local:')) {
      const f = path.join(UPLOAD_DIR, publicId.slice(6));
      if (fs.existsSync(f)) fs.unlinkSync(f);
    } else if (useCloudinary()) {
      await cloudinary.uploader.destroy(publicId, { resource_type: resourceType || 'raw' });
    }
  } catch (err) {
    console.error('File delete failed:', err.message);
  }
}

module.exports = { saveFile, deleteFile };
