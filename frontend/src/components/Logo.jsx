import React from 'react';
import PropTypes from 'prop-types';

/**
 * FoodLink Logo
 * Matching the exact visual style from the reference:
 * - Emerald Green circle with white inner food-handover symbol
 * - Wordmark: "Food" (#0F172A) + "Link" (#047857)
 */
export default function Logo({ size = 'md', showText = true, className = '' }) {
  const sizes = {
    sm: { icon: 'w-6 h-6', text: 'text-lg', gap: 'gap-2' },
    md: { icon: 'w-7 h-7', text: 'text-xl sm:text-2xl', gap: 'gap-2.5' },
    lg: { icon: 'w-9 h-9', text: 'text-2xl sm:text-3xl', gap: 'gap-3' },
  }[size] || { icon: 'w-7 h-7', text: 'text-2xl', gap: 'gap-2.5' };

  return (
    <div className={`inline-flex items-center ${sizes.gap} select-none ${className}`}>
      {/* Exact Vector Disc Icon */}
      <svg
        className={`${sizes.icon} flex-shrink-0`}
        viewBox="0 0 32 32"
        fill="none"
        xmlns="http://www.w3.org/2000/svg"
        aria-hidden="true"
      >
        <circle cx="16" cy="16" r="16" fill="#047857" />
        {/* White inner handover/food tray arrow symbol */}
        <path
          d="M10 18.5C10 21.8 12.7 24.5 16 24.5C19.3 24.5 22 21.8 22 18.5"
          stroke="white"
          strokeWidth="2.2"
          strokeLinecap="round"
        />
        <path
          d="M16 8.5V18M16 18L12.5 14.5M16 18L19.5 14.5"
          stroke="white"
          strokeWidth="2.2"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
      </svg>

      {/* Wordmark: "Food" (Dark Slate) + "Link" (Emerald Green) */}
      {showText && (
        <span className={`font-bold tracking-tight ${sizes.text} leading-none`}>
          <span className="text-[#0F172A]">Food</span>
          <span className="text-[#047857]">Link</span>
        </span>
      )}
    </div>
  );
}

Logo.propTypes = {
  size: PropTypes.oneOf(['sm', 'md', 'lg']),
  showText: PropTypes.bool,
  className: PropTypes.string,
};
