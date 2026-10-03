const cloudinary = require('cloudinary').v2;

const clean = (val) => (typeof val === 'string' ? val.trim().replace(/^['"]|['"]$/g, '') : '');

const parseCloudinaryUrl = (rawUrl) => {
  if (!rawUrl) return null;
  let s = clean(rawUrl);
  // Strip "export CLOUDINARY_URL=" or "CLOUDINARY_URL=" prefix if accidentally pasted into value
  s = s.replace(/^(export\s+)?CLOUDINARY_URL\s*=\s*/i, '').trim();
  // Strip trailing slashes or query parameters
  s = s.replace(/\/+$/, '');
  const match = s.match(/cloudinary:\/\/([^:]+):([^@]+)@([^\/\?#]+)/i);
  if (match) {
    return {
      api_key: match[1].trim(),
      api_secret: match[2].trim(),
      cloud_name: match[3].trim(),
    };
  }
  return null;
};

const parsedUrl = parseCloudinaryUrl(process.env.CLOUDINARY_URL);
const cloudName = parsedUrl?.cloud_name || clean(process.env.CLOUDINARY_CLOUD_NAME);
const apiKey = parsedUrl?.api_key || clean(process.env.CLOUDINARY_API_KEY);
const apiSecret = parsedUrl?.api_secret || clean(process.env.CLOUDINARY_API_SECRET);

cloudinary.config({
  cloud_name: cloudName || undefined,
  api_key: apiKey || undefined,
  api_secret: apiSecret || undefined,
  secure: true,
});

const isCloudinaryConfigured = () => {
  const cfg = cloudinary.config();
  return Boolean(
    cfg.cloud_name &&
    cfg.cloud_name !== 'your_cloud_name' &&
    cfg.api_key &&
    cfg.api_key !== 'your_api_key' &&
    cfg.api_secret &&
    cfg.api_secret !== 'your_api_secret'
  );
};

module.exports = { cloudinary, isCloudinaryConfigured, cloudName };
