const cloudinary = require('cloudinary').v2;

const clean = (val) => (typeof val === 'string' ? val.trim().replace(/^['"]|['"]$/g, '') : val);

const parseCloudinaryUrl = (rawUrl) => {
  if (!rawUrl) return null;
  const cleaned = clean(rawUrl);
  // Match cloudinary://<api_key>:<api_secret>@<cloud_name>
  const match = cleaned.match(/^cloudinary:\/\/([^:]+):([^@]+)@(.+)$/);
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

if (parsedUrl) {
  cloudinary.config({
    cloud_name: parsedUrl.cloud_name,
    api_key: parsedUrl.api_key,
    api_secret: parsedUrl.api_secret,
    secure: true,
  });
} else {
  cloudinary.config({
    cloud_name: clean(process.env.CLOUDINARY_CLOUD_NAME),
    api_key: clean(process.env.CLOUDINARY_API_KEY),
    api_secret: clean(process.env.CLOUDINARY_API_SECRET),
    secure: true,
  });
}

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

module.exports = { cloudinary, isCloudinaryConfigured };
