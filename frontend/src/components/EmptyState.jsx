import React from 'react';
import PropTypes from 'prop-types';

export default function EmptyState({ title, description, action }) {
  return (
    <div className="text-center py-12 px-4 border border-dashed border-[#DDE3DD] rounded-lg bg-white/70">
      <div className="mx-auto w-12 h-12 rounded-full bg-[#EAF2EC] flex items-center justify-center text-[#2F6B4F] mb-3">
        <svg className="w-6 h-6" fill="none" viewBox="0 0 24 24" stroke="currentColor">
          <path
            strokeLinecap="round"
            strokeLinejoin="round"
            strokeWidth="1.5"
            d="M20 13V6a2 2 0 00-2-2H6a2 2 0 00-2 2v7m16 0v5a2 2 0 01-2 2H6a2 2 0 01-2-2v-5m16 0h-2.586a1 1 0 00-.707.293l-2.414 2.414a1 1 0 01-.707.293h-3.172a1 1 0 01-.707-.293l-2.414-2.414A1 1 0 006.586 13H4"
          />
        </svg>
      </div>
      <h3 className="text-base font-semibold text-[#1F2924]">{title}</h3>
      {description && (
        <p className="mt-1 text-sm text-[#68736D] max-w-sm mx-auto leading-relaxed">
          {description}
        </p>
      )}
      {action && <div className="mt-5">{action}</div>}
    </div>
  );
}

EmptyState.propTypes = {
  title: PropTypes.string.isRequired,
  description: PropTypes.string,
  action: PropTypes.node,
};
