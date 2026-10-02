const cloudinary = require('cloudinary').v2;

const clean = (val) => (typeof val === 'string' ? val.trim().replace(/^['"]|['"]$/g, '') : val);

if (process.env.CLOUDINARY_URL) {
  cloudinary.config({
    cloudinary_url: clean(process.env.CLOUDINARY_URL),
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
  if (process.env.CLOUDINARY_URL) return true;
  const cloudName = clean(process.env.CLOUDINARY_CLOUD_NAME);
  const apiKey = clean(process.env.CLOUDINARY_API_KEY);
  const apiSecret = clean(process.env.CLOUDINARY_API_SECRET);
  return Boolean(
    cloudName &&
    cloudName !== 'your_cloud_name' &&
    apiKey &&
    apiKey !== 'your_api_key' &&
    apiSecret &&
    apiSecret !== 'your_api_secret'
  );
};

module.exports = { cloudinary, isCloudinaryConfigured };
