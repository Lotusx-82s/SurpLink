const fs = require('fs');
const path = require('path');
const { cloudinary, isCloudinaryConfigured, cloudName } = require('../config/cloudinary');

const ALLOWED_MIME_TYPES = ['image/jpeg', 'image/png', 'image/webp', 'image/jpg'];
const ALLOWED_EXTENSIONS = ['.jpg', '.jpeg', '.png', '.webp'];
const MAX_FILE_SIZE = 5 * 1024 * 1024; // 5MB

/**
 * Validates file buffer magic bytes (file signature)
 * Does NOT rely solely on user-provided extension or MIME type
 */
const validateImageBuffer = (buffer) => {
  if (!buffer || buffer.length < 12) {
    return false;
  }

  // 1. JPEG: FF D8 FF
  const isJpeg = buffer[0] === 0xff && buffer[1] === 0xd8 && buffer[2] === 0xff;

  // 2. PNG: 89 50 4E 47 0D 0A 1A 0A
  const isPng =
    buffer[0] === 0x89 &&
    buffer[1] === 0x50 &&
    buffer[2] === 0x4e &&
    buffer[3] === 0x47 &&
    buffer[4] === 0x0d &&
    buffer[5] === 0x0a &&
    buffer[6] === 0x1a &&
    buffer[7] === 0x0a;

  // 3. WEBP: RIFF (bytes 0..3) and WEBP (bytes 8..11)
  const isWebp =
    buffer[0] === 0x52 && // 'R'
    buffer[1] === 0x49 && // 'I'
    buffer[2] === 0x46 && // 'F'
    buffer[3] === 0x46 && // 'F'
    buffer[8] === 0x57 && // 'W'
    buffer[9] === 0x45 && // 'E'
    buffer[10] === 0x42 && // 'B'
    buffer[11] === 0x50; // 'P'

  return isJpeg || isPng || isWebp;
};

/**
 * Rigorous multi-layer image validation
 * Checks MIME type, extension, size, and binary magic bytes
 */
const validateImageFile = (file) => {
  if (!file) {
    throw new Error('No image file was provided.');
  }

  // 1. Size Validation
  if (file.size > MAX_FILE_SIZE) {
    const sizeMb = (file.size / (1024 * 1024)).toFixed(1);
    throw new Error(`Image file size (${sizeMb}MB) exceeds maximum limit of 5MB.`);
  }

  // 2. Extension Validation
  const ext = path.extname(file.originalname || '').toLowerCase();
  if (!ext || !ALLOWED_EXTENSIONS.includes(ext)) {
    throw new Error('Invalid file extension. Only .jpg, .jpeg, .png, and .webp files are allowed.');
  }

  // 3. MIME Type Validation
  const mime = (file.mimetype || '').toLowerCase();
  if (!ALLOWED_MIME_TYPES.includes(mime)) {
    throw new Error('Invalid MIME type. Only JPEG, PNG, and WebP images are permitted.');
  }

  // 4. Binary Signature / Magic Bytes Validation (Prevents renamed executables / payloads)
  if (!file.buffer || !validateImageBuffer(file.buffer)) {
    throw new Error('Invalid image file content. File does not match authentic JPEG, PNG, or WebP binary signatures.');
  }
};

/**
 * Validates that an image URL belongs to Cloudinary or approved local upload
 * Prevents arbitrary remote image URLs (SSRF, external tracking, malicious origins)
 */
const isValidFoodImageUrl = (url) => {
  if (!url) return true; // Optional field
  if (typeof url !== 'string') return false;

  const trimmed = url.trim();
  if (trimmed === '') return true;

  // Cloudinary secure HTTPS URL check
  const isCloudinary = /^https:\/\/res\.cloudinary\.com\/[a-zA-Z0-9_-]+\/image\/upload\/.+/i.test(trimmed);

  // Local development fallback path check
  const isLocalUpload = /^\/uploads\/donations\/donation_[a-zA-Z0-9_-]+\.(jpg|jpeg|png|webp)$/i.test(trimmed);

  return isCloudinary || isLocalUpload;
};

/**
 * Uploads an image file buffer to Cloudinary (or local fallback in dev if unconfigured)
 * @param {Object} file - Multer file object with buffer, mimetype, originalname, size
 * @returns {Promise<{ secure_url: string, public_id: string }>}
 */
const uploadFoodImage = async (file) => {
  validateImageFile(file);

  if (isCloudinaryConfigured()) {
    return new Promise((resolve, reject) => {
      const uploadStream = cloudinary.uploader.upload_stream(
        {
          folder: 'foodlink/donations',
          resource_type: 'image',
          allowed_formats: ['jpg', 'jpeg', 'png', 'webp'],
          transformation: [
            { quality: 'auto', fetch_format: 'auto' },
            { width: 1200, height: 900, crop: 'limit' },
          ],
        },
        (error, result) => {
          if (error) {
            console.error('Cloudinary upload error:', error);
            return reject(new Error('Cloudinary upload failed: ' + (error.message || 'Unknown error')));
          }
          if (!result || !result.secure_url) {
            return reject(new Error('Upload completed but secure URL was not returned by Cloudinary.'));
          }
          resolve({
            secure_url: result.secure_url,
            public_id: result.public_id,
          });
        }
      );

      uploadStream.end(file.buffer);
    });
  }

  // Graceful fallback for local development only (not supported on Vercel serverless read-only filesystem)
  if (process.env.NODE_ENV !== 'production' && !process.env.VERCEL) {
    try {
      const uploadsDir = path.join(__dirname, '../../uploads/donations');
      if (!fs.existsSync(uploadsDir)) {
        fs.mkdirSync(uploadsDir, { recursive: true });
      }

      const ext = path.extname(file.originalname).toLowerCase() || (file.mimetype === 'image/png' ? '.png' : '.jpg');
      const filename = `donation_${Date.now()}_${Math.random().toString(36).substring(2, 9)}${ext}`;
      const filepath = path.join(uploadsDir, filename);

      await fs.promises.writeFile(filepath, file.buffer);
      const localUrl = `/uploads/donations/${filename}`;

      return {
        secure_url: localUrl,
        public_id: `local_donations_${filename}`,
      };
    } catch (localErr) {
      console.warn('Local upload fallback failed:', localErr.message);
    }
  }

  throw new Error(
    'Cloudinary storage is not configured or credentials could not be verified. Please verify CLOUDINARY_CLOUD_NAME, CLOUDINARY_API_KEY, and CLOUDINARY_API_SECRET.'
  );
};

/**
 * Deletes an image asset from Cloudinary or local storage
 * @param {string} publicId - The Cloudinary public_id or local filename
 */
const deleteFoodImage = async (publicId) => {
  if (!publicId || typeof publicId !== 'string') return null;

  // Handle local development fallback
  if (publicId.startsWith('local_donations_')) {
    try {
      const filename = publicId.replace('local_donations_', '');
      const filepath = path.join(__dirname, '../../uploads/donations', filename);
      if (fs.existsSync(filepath)) {
        await fs.promises.unlink(filepath);
      }
      return { result: 'ok', source: 'local' };
    } catch (err) {
      console.warn('Failed to delete local fallback image:', err.message);
      return null;
    }
  }

  // Handle Cloudinary asset deletion
  if (isCloudinaryConfigured()) {
    try {
      const result = await cloudinary.uploader.destroy(publicId, {
        resource_type: 'image',
        invalidate: true,
      });
      return result;
    } catch (error) {
      console.error('Failed to destroy Cloudinary image asset:', error.message);
      return null;
    }
  }

  return null;
};

module.exports = {
  validateImageFile,
  validateImageBuffer,
  isValidFoodImageUrl,
  uploadFoodImage,
  deleteFoodImage,
  isCloudinaryConfigured,
  cloudName,
};
