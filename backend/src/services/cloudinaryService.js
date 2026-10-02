const fs = require('fs');
const path = require('path');
const { cloudinary, isCloudinaryConfigured } = require('../config/cloudinary');

const ALLOWED_MIME_TYPES = ['image/jpeg', 'image/png', 'image/webp', 'image/jpg'];
const MAX_FILE_SIZE = 5 * 1024 * 1024; // 5MB

/**
 * Validates image buffer, mimetype, and size
 */
const validateImageFile = (file) => {
  if (!file) {
    throw new Error('No image file was provided.');
  }

  if (!ALLOWED_MIME_TYPES.includes(file.mimetype)) {
    throw new Error('Invalid image format. Allowed formats: JPG, PNG, WEBP.');
  }

  if (file.size > MAX_FILE_SIZE) {
    throw new Error('Image file size exceeds maximum limit of 5MB.');
  }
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

      const ext = path.extname(file.originalname) || (file.mimetype === 'image/png' ? '.png' : '.jpg');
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

  throw new Error('Cloudinary storage is not configured or credentials could not be verified. Please verify CLOUDINARY_URL in Vercel Environment Variables.');
};

module.exports = {
  validateImageFile,
  uploadFoodImage,
  isCloudinaryConfigured,
};
