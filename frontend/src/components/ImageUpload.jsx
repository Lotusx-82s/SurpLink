import React, { useState, useRef } from 'react';
import axios from 'axios';
import Button from './Button';

const ALLOWED_TYPES = ['image/jpeg', 'image/png', 'image/webp', 'image/jpg'];
const MAX_SIZE_MB = 5;
const MAX_SIZE_BYTES = MAX_SIZE_MB * 1024 * 1024;

export default function ImageUpload({ value, onChange, onClear, disabled = false }) {
  const fileInputRef = useRef(null);
  const [uploading, setUploading] = useState(false);
  const [error, setError] = useState('');
  const [dragActive, setDragActive] = useState(false);

  const handleFile = async (file) => {
    if (!file) return;

    setError('');

    // Format validation
    if (!ALLOWED_TYPES.includes(file.type)) {
      setError('Invalid image format. Please select a JPG, PNG, or WEBP image.');
      return;
    }

    // Size validation
    if (file.size > MAX_SIZE_BYTES) {
      setError(`Image file is too large (${(file.size / (1024 * 1024)).toFixed(1)}MB). Maximum allowed size is ${MAX_SIZE_MB}MB.`);
      return;
    }

    setUploading(true);

    try {
      const formData = new FormData();
      formData.append('image', file);

      const res = await axios.post('/api/donations/upload-image', formData, {
        headers: { 'Content-Type': 'multipart/form-data' },
      });

      if (res.data?.success && res.data?.imageUrl) {
        onChange({
          imageUrl: res.data.imageUrl,
          publicId: res.data.publicId || null,
        });
      } else {
        setError('Upload succeeded but no image URL was returned.');
      }
    } catch (err) {
      console.error('Image upload failed:', err);
      setError(err.response?.data?.message || 'Failed to upload image. Please try again.');
    } finally {
      setUploading(false);
      if (fileInputRef.current) {
        fileInputRef.current.value = '';
      }
    }
  };

  const handleInputChange = (e) => {
    const file = e.target.files?.[0];
    if (file) handleFile(file);
  };

  const handleDrag = (e) => {
    e.preventDefault();
    e.stopPropagation();
    if (e.type === 'dragenter' || e.type === 'dragover') {
      setDragActive(true);
    } else if (e.type === 'dragleave') {
      setDragActive(false);
    }
  };

  const handleDrop = (e) => {
    e.preventDefault();
    e.stopPropagation();
    setDragActive(false);
    const file = e.dataTransfer?.files?.[0];
    if (file) handleFile(file);
  };

  return (
    <div className="space-y-2">
      <div className="flex justify-between items-center">
        <label className="block text-xs font-semibold text-[#1F2924]">
          Food Photo (Cloudinary)
        </label>
        <span className="text-[11px] text-[#68736D]">JPG, PNG, or WEBP (Max 5MB)</span>
      </div>

      <input
        ref={fileInputRef}
        type="file"
        accept="image/jpeg,image/png,image/webp,image/jpg"
        onChange={handleInputChange}
        disabled={disabled || uploading}
        className="hidden"
      />

      {error && (
        <div className="text-xs text-[#C94C4C] bg-red-50 p-2.5 rounded border border-red-200">
          {error}
        </div>
      )}

      {value ? (
        /* Preview State */
        <div className="p-3 bg-white border border-[#DDE3DD] rounded-lg shadow-sm flex flex-col sm:flex-row items-center gap-4">
          <div className="relative w-full sm:w-36 h-28 bg-[#F4F8F5] rounded-md overflow-hidden border border-[#DDE3DD] flex items-center justify-center">
            <img
              src={value}
              alt="Surplus Food Preview"
              className="w-full h-full object-cover"
            />
          </div>
          <div className="flex-1 text-center sm:text-left space-y-1">
            <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded text-[11px] font-semibold bg-[#EAF2EC] text-[#2F6B4F] border border-[#7FAF78]">
              <span>✓</span> Cloudinary Uploaded
            </span>
            <p className="text-xs text-[#68736D] truncate max-w-sm">
              {value}
            </p>
            <div className="pt-2 flex gap-2 justify-center sm:justify-start">
              <Button
                type="button"
                variant="secondary"
                onClick={() => fileInputRef.current?.click()}
                disabled={disabled || uploading}
                className="text-xs px-3 py-1"
              >
                Change Photo
              </Button>
              <button
                type="button"
                onClick={onClear}
                disabled={disabled || uploading}
                className="text-xs text-[#C94C4C] hover:underline font-medium px-2 py-1"
              >
                Remove
              </button>
            </div>
          </div>
        </div>
      ) : (
        /* Dropzone Upload State */
        <div
          onDragEnter={handleDrag}
          onDragLeave={handleDrag}
          onDragOver={handleDrag}
          onDrop={handleDrop}
          onClick={() => !uploading && fileInputRef.current?.click()}
          className={`border-2 border-dashed rounded-lg p-6 text-center cursor-pointer transition-colors ${
            dragActive
              ? 'border-[#2F6B4F] bg-[#EAF2EC]'
              : 'border-[#DDE3DD] bg-[#FAFCFA] hover:border-[#7FAF78] hover:bg-[#F4F8F5]'
          }`}
        >
          {uploading ? (
            <div className="py-2 space-y-2">
              <div className="w-8 h-8 border-3 border-[#2F6B4F] border-t-transparent rounded-full animate-spin mx-auto" />
              <p className="text-xs font-semibold text-[#2F6B4F]">Uploading to Cloudinary storage...</p>
              <p className="text-[11px] text-[#68736D]">Optimizing image and securing URL</p>
            </div>
          ) : (
            <div className="space-y-2">
              <div className="w-10 h-10 rounded-full bg-[#EAF2EC] text-[#2F6B4F] flex items-center justify-center text-lg mx-auto">
                📷
              </div>
              <div className="text-xs text-[#1F2924]">
                <span className="font-semibold text-[#2F6B4F]">Click to upload</span> or drag and drop food photo
              </div>
              <p className="text-[11px] text-[#68736D]">
                Clear photos help recipient organizations evaluate storage and portion needs quickly.
              </p>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
