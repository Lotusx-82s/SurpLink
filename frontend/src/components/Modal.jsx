import React, { useEffect } from 'react';
import PropTypes from 'prop-types';

export default function Modal({ isOpen, onClose, title, children }) {
  useEffect(() => {
    const handleKeyDown = (e) => {
      if (e.key === 'Escape') onClose();
    };
    if (isOpen) {
      document.body.style.overflow = 'hidden';
      window.addEventListener('keydown', handleKeyDown);
    }
    return () => {
      document.body.style.overflow = 'unset';
      window.removeEventListener('keydown', handleKeyDown);
    };
  }, [isOpen, onClose]);

  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 z-50 overflow-y-auto bg-[#1F2924]/50 flex items-center justify-center p-4">
      <div className="bg-white rounded-lg border border-[#DDE3DD] shadow-modal max-w-lg w-full p-6 relative">
        <div className="flex justify-between items-center pb-3 border-b border-[#EBEFEB] mb-4">
          <h3 className="text-lg font-semibold text-[#1F2924]">{title}</h3>
          <button
            onClick={onClose}
            className="text-[#68736D] hover:text-[#1F2924] rounded p-1 transition-colors"
            aria-label="Close modal"
          >
            ✕
          </button>
        </div>
        <div>{children}</div>
      </div>
    </div>
  );
}

Modal.propTypes = {
  isOpen: PropTypes.bool.isRequired,
  onClose: PropTypes.func.isRequired,
  title: PropTypes.string.isRequired,
  children: PropTypes.node.isRequired,
};
