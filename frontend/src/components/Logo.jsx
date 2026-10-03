import React from 'react';
import PropTypes from 'prop-types';

/**
 * Official FOODLINK Brand Logo Component
 * Renders the official FoodLink brand identity with zero distortion:
 * - 'horizontal' (default): Wide header lockup with connecting hands symbol + FOODLINK wordmark & tagline
 * - 'stacked': Full stacked official logo (connecting hands above FOODLINK wordmark)
 * - 'icon': Connecting hands + food container symbol only (for avatars, badges, compact spaces)
 */
export default function Logo({
  variant = 'horizontal',
  size = 'md',
  showText = true,
  className = '',
}) {
  const activeVariant = !showText || variant === 'icon' ? 'icon' : variant;

  const sizeClasses = {
    horizontal: {
      sm: 'h-8 sm:h-9',
      md: 'h-10 sm:h-12',
      lg: 'h-14 sm:h-16',
      xl: 'h-18 sm:h-20',
    },
    stacked: {
      sm: 'h-16 w-auto',
      md: 'h-24 sm:h-28 w-auto',
      lg: 'h-32 sm:h-36 w-auto',
      xl: 'h-44 sm:h-48 w-auto',
    },
    icon: {
      sm: 'w-7 h-7',
      md: 'w-10 h-10',
      lg: 'w-14 h-14',
      xl: 'w-20 h-20',
    },
  };

  const imageSrc =
    activeVariant === 'icon'
      ? '/logo/foodlink-icon.png'
      : activeVariant === 'stacked'
      ? '/logo/foodlink-logo.png'
      : '/logo/foodlink-horizontal.png';

  const chosenClass = sizeClasses[activeVariant]?.[size] || sizeClasses[activeVariant]?.md;

  return (
    <div className={`inline-flex items-center justify-center select-none ${className}`}>
      <img
        src={imageSrc}
        alt="FOODLINK — Surplus Food • Stronger Communities"
        className={`${chosenClass} object-contain`}
        loading="eager"
      />
    </div>
  );
}

Logo.propTypes = {
  variant: PropTypes.oneOf(['horizontal', 'stacked', 'icon']),
  size: PropTypes.oneOf(['sm', 'md', 'lg', 'xl']),
  showText: PropTypes.bool,
  className: PropTypes.string,
};
