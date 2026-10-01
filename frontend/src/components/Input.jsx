import React from "react";
import PropTypes from "prop-types";

export default function Input({
  label,
  id,
  type = "text",
  value,
  onChange,
  error,
  required = false,
  ...rest
}) {
  return (
    <div className="mb-4">
      {label && (
        <label htmlFor={id} className="block text-sm font-medium text-[#1F2924] mb-1">
          {label}
          {required && <span className="text-[#C94C4C] ml-0.5">*</span>}
        </label>
      )}
      <input
        id={id}
        type={type}
        value={value}
        onChange={onChange}
        required={required}
        className={`mt-1 block w-full rounded-md border bg-white px-3 py-2 text-sm text-[#1F2924] placeholder-[#8A968F] shadow-card transition-colors ${
          error
            ? "border-[#C94C4C] focus:border-[#C94C4C] focus:ring-[#C94C4C]"
            : "border-[#DDE3DD] focus:border-[#2F6B4F] focus:ring-[#2F6B4F]"
        }`}
        {...rest}
      />
      {error && (
        <p className="mt-1 text-xs text-[#C94C4C]" role="alert">
          {error}
        </p>
      )}
    </div>
  );
}

Input.propTypes = {
  label: PropTypes.string,
  id: PropTypes.string.isRequired,
  type: PropTypes.string,
  value: PropTypes.oneOfType([PropTypes.string, PropTypes.number]),
  onChange: PropTypes.func.isRequired,
  error: PropTypes.string,
  required: PropTypes.bool,
};
