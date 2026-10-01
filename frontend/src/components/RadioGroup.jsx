import React from 'react';
import PropTypes from 'prop-types';

export default function RadioGroup({ label, name, options, selectedValue, onChange, required = false }) {
  return (
    <fieldset className="mb-4">
      {label && (
        <legend className="block text-sm font-medium text-[#1F2924] mb-2">
          {label}
          {required && <span className="text-[#C94C4C] ml-0.5">*</span>}
        </legend>
      )}
      <div className="space-y-2">
        {options.map((opt) => {
          const isSelected = selectedValue === opt.value;
          return (
            <label
              key={opt.value}
              className={`flex items-start p-3 border rounded-md cursor-pointer transition-colors ${
                isSelected
                  ? 'border-[#2F6B4F] bg-[#EAF2EC] text-[#1F2924]'
                  : 'border-[#DDE3DD] bg-white hover:border-[#7FAF78] text-[#1F2924]'
              }`}
            >
              <input
                type="radio"
                name={name}
                value={opt.value}
                checked={isSelected}
                onChange={() => onChange(opt.value)}
                className="mt-1 h-4 w-4 text-[#2F6B4F] border-[#DDE3DD] focus:ring-[#2F6B4F]"
              />
              <div className="ml-3">
                <span className="block text-sm font-medium">{opt.label}</span>
                {opt.description && (
                  <span className="block text-xs text-[#68736D] mt-0.5">{opt.description}</span>
                )}
              </div>
            </label>
          );
        })}
      </div>
    </fieldset>
  );
}

RadioGroup.propTypes = {
  label: PropTypes.string,
  name: PropTypes.string.isRequired,
  options: PropTypes.arrayOf(
    PropTypes.shape({
      value: PropTypes.string.isRequired,
      label: PropTypes.string.isRequired,
      description: PropTypes.string,
    })
  ).isRequired,
  selectedValue: PropTypes.string.isRequired,
  onChange: PropTypes.func.isRequired,
  required: PropTypes.bool,
};
