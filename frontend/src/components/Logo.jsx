import React from 'react';
import PropTypes from 'prop-types';

/**
 * Official FoodLink Brand Identity Logo
 * Uses the official FoodLink logo containing:
 * - Green and dark green connecting hands
 * - Central food container with food
 * - FoodLink wordmark
 * - "Surplus Food • Stronger Communities" tagline
 */
export default function Logo({ size = 'md', showText = true, className = '' }) {
  const heightClasses = {
    sm: 'h-8 sm:h-9',
    md: 'h-10 sm:h-12',
    lg: 'h-14 sm:h-16',
    xl: 'h-20 sm:h-24',
  }[size] || 'h-10 sm:h-12';

  const iconClasses = {
    sm: 'h-7 w-7',
    md: 'h-9 w-9',
    lg: 'h-12 w-12',
    xl: 'h-16 w-16',
  }[size] || 'h-9 w-9';

  if (!showText) {
    return (
      <img
        src="/logo/foodlink-icon.png"
        alt="FoodLink Symbol"
        className={`object-contain select-none ${iconClasses} ${className}`}
        loading="eager"
      />
    );
  }

  return (
    <img
      src="/logo/foodlink-logo.png"
      alt="FoodLink - Surplus Food • Stronger Communities"
      className={`object-contain select-none ${heightClasses} w-auto ${className}`}
      loading="eager"
    />
  );
}

Logo.propTypes = {
  size: PropTypes.oneOf(['sm', 'md', 'lg', 'xl']),
  showText: PropTypes.bool,
  className: PropTypes.string,
};
