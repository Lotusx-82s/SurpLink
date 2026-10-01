import React from 'react';
import PropTypes from 'prop-types';

export default function Select({ label, id, value, onChange, options, error, required = false }) {
  return (
    <div className="mb-4">
      {label && (
        <label htmlFor={id} className="block text-sm font-medium text-[#1F2924] mb-1">
          {label}
          {required && <span className="text-[#C94C4C] ml-0.5">*</span>}
        </label>
      )}
      <select
        id={id}
        value={value}
        onChange={onChange}
        required={required}
        className={`mt-1 block w-full rounded-md shadow-card py-2 px-3 border bg-white text-sm text-[#1F2924] transition-colors ${
          error
            ? 'border-[#C94C4C] focus:border-[#C94C4C] focus:ring-[#C94C4C]'
            : 'border-[#DDE3DD] focus:border-[#2F6B4F] focus:ring-[#2F6B4F]'
        }`}
      >
        {options.map((opt) => (
          <option key={opt.value} value={opt.value}>
            {opt.label}
          </option>
        ))}
      </select>
      {error && (
        <p className="mt-1 text-xs text-[#C94C4C]" role="alert">
          {error}
        </p>
      )}
    </div>
  );
}

Select.propTypes = {
  label: PropTypes.string,
  id: PropTypes.string.isRequired,
  value: PropTypes.oneOfType([PropTypes.string, PropTypes.number]),
  onChange: PropTypes.func.isRequired,
  options: PropTypes.arrayOf(
    PropTypes.shape({
      value: PropTypes.oneOfType([PropTypes.string, PropTypes.number]).isRequired,
      label: PropTypes.string.isRequired,
    })
  ).isRequired,
  error: PropTypes.string,
  required: PropTypes.bool,
};
