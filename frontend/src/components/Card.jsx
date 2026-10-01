import React from 'react';
import PropTypes from 'prop-types';

export default function Card({ children, className = '', title, subtitle, footer }) {
  return (
    <div className={`bg-white rounded-xl border border-slate-200 shadow-sm p-6 ${className}`}>
      {(title || subtitle) && (
        <div className="mb-4 pb-3 border-b border-slate-100">
          {title && <h3 className="text-lg font-bold text-[#0F172A] tracking-tight">{title}</h3>}
          {subtitle && <p className="text-xs text-[#64748B] mt-0.5 font-medium">{subtitle}</p>}
        </div>
      )}
      <div>{children}</div>
      {footer && <div className="mt-5 pt-3 border-t border-slate-100">{footer}</div>}
    </div>
  );
}

Card.propTypes = {
  children: PropTypes.node,
  className: PropTypes.string,
  title: PropTypes.node,
  subtitle: PropTypes.node,
  footer: PropTypes.node,
};
