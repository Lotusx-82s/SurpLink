import React, { useState, useRef } from 'react';
import axios from 'axios';
import PropTypes from 'prop-types';
import Button from './Button';

const ALLOWED_TYPES = ['image/jpeg', 'image/png', 'image/webp', 'image/jpg'];
const ALLOWED_EXTENSIONS = ['.jpg', '.jpeg', '.png', '.webp'];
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

    // 1. Extension validation
    const fileName = (file.name || '').toLowerCase();
    const ext = fileName.slice(fileName.lastIndexOf('.'));
    if (!ext || !ALLOWED_EXTENSIONS.includes(ext)) {
      setError('Invalid file extension. Please select a .jpg, .jpeg, .png, or .webp image.');
      return;
    }

    // 2. MIME type validation
    if (!ALLOWED_TYPES.includes(file.type.toLowerCase())) {
      setError('Invalid image format. Allowed formats: JPG, PNG, WEBP.');
      return;
    }

    // 3. Size validation
    if (file.size > MAX_SIZE_BYTES) {
      const sizeMb = (file.size / (1024 * 1024)).toFixed(1);
      setError(`Image file size (${sizeMb}MB) exceeds maximum limit of ${MAX_SIZE_MB}MB.`);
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
        setError('Upload completed but secure URL was not returned.');
      }
    } catch (err) {
      console.error('Image upload failed:', err);
      const errMsg =
        err.response?.data?.message ||
        'Failed to upload image to Cloudinary. Please verify your network and try again.';
      setError(errMsg);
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
          Food Photo (Optional)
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
        <div className="flex items-start justify-between gap-2 text-xs text-[#C94C4C] bg-red-50 p-2.5 rounded-lg border border-red-200">
          <div className="flex items-center gap-1.5">
            <svg className="w-4 h-4 flex-shrink-0 text-red-500" fill="currentColor" viewBox="0 0 20 20">
              <path
                fillRule="evenodd"
                d="M18 10a8 8 0 11-16 0 8 8 0 0116 0zm-7 4a1 1 0 11-2 0 1 1 0 012 0zm-1-9a1 1 0 00-1 1v4a1 1 0 102 0V6a1 1 0 00-1-1z"
                clipRule="evenodd"
              />
            </svg>
            <span>{error}</span>
          </div>
          <button
            type="button"
            onClick={() => setError('')}
            className="text-red-400 hover:text-red-600 font-bold px-1"
          >
            ✕
          </button>
        </div>
      )}

      {value ? (
        /* Preview & Successful Upload State */
        <div className="p-3 bg-white border border-[#DDE3DD] rounded-xl shadow-sm flex flex-col sm:flex-row items-center gap-4">
          <div className="relative w-full sm:w-36 h-28 bg-[#F4F8F5] rounded-lg overflow-hidden border border-[#DDE3DD] flex items-center justify-center flex-shrink-0">
            <img
              src={value}
              alt="Surplus food preview"
              className="w-full h-full object-cover"
              onError={(e) => {
                e.target.style.display = 'none';
              }}
            />
          </div>
          <div className="flex-1 text-center sm:text-left space-y-1 w-full min-w-0">
            <div className="flex items-center justify-center sm:justify-start gap-2">
              <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[11px] font-semibold bg-[#ECFDF5] text-[#065F46] border border-[#A7F3D0]">
                <span>✓</span> Cloudinary Uploaded
              </span>
            </div>
            <p className="text-[11px] text-slate-500 truncate max-w-sm">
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
          onClick={() => !uploading && !disabled && fileInputRef.current?.click()}
          className={`border-2 border-dashed rounded-xl p-6 text-center cursor-pointer transition-all ${
            dragActive
              ? 'border-emerald-600 bg-emerald-50'
              : 'border-slate-300 bg-slate-50/50 hover:border-emerald-500 hover:bg-emerald-50/30'
          } ${disabled ? 'opacity-60 cursor-not-allowed' : ''}`}
        >
          {uploading ? (
            <div className="py-2 space-y-2">
              <div className="w-8 h-8 border-3 border-emerald-600 border-t-transparent rounded-full animate-spin mx-auto" />
              <p className="text-xs font-semibold text-emerald-800">Uploading to Cloudinary storage...</p>
              <p className="text-[11px] text-slate-500">Validating image file signature and securing URL</p>
            </div>
          ) : (
            <div className="space-y-2">
              <div className="w-10 h-10 rounded-full bg-emerald-100 text-emerald-700 flex items-center justify-center text-lg mx-auto">
                📷
              </div>
              <div className="text-xs text-[#0F172A]">
                <span className="font-semibold text-emerald-700">Click to upload</span> or drag and drop food photo
              </div>
              <p className="text-[11px] text-slate-500 max-w-sm mx-auto">
                Photos help recipient organizations evaluate storage containers and portion sizes accurately.
              </p>
            </div>
          )}
        </div>
      )}
    </div>
  );
}

ImageUpload.propTypes = {
  value: PropTypes.string,
  onChange: PropTypes.func.isRequired,
  onClear: PropTypes.func.isRequired,
  disabled: PropTypes.bool,
};
