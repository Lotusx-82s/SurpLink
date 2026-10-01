import React from 'react';
import PropTypes from 'prop-types';

export default function Badge({ children, variant = 'neutral' }) {
  const styles = {
    neutral: 'bg-slate-50 text-slate-700 border-slate-200',
    primary: 'bg-[#ECFDF5] text-[#065F46] border-[#A7F3D0]',
    success: 'bg-[#ECFDF5] text-[#065F46] border-[#A7F3D0]',
    warning: 'bg-amber-50 text-amber-800 border-amber-200',
    error: 'bg-red-50 text-red-700 border-red-200',
    info: 'bg-sky-50 text-sky-800 border-sky-200',
  }[variant] || 'bg-slate-50 text-slate-700 border-slate-200';

  return (
    <span className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-semibold border ${styles}`}>
      {children}
    </span>
  );
}

Badge.propTypes = {
  children: PropTypes.node.isRequired,
  variant: PropTypes.oneOf(['neutral', 'primary', 'success', 'warning', 'error', 'info']),
};
