import React from 'react';
import PropTypes from 'prop-types';

export default function LoadingState({ message = 'Loading details...' }) {
  return (
    <div className="flex flex-col items-center justify-center py-12 px-4">
      <div className="w-8 h-8 border-2 border-[#DDE3DD] border-t-[#2F6B4F] rounded-full animate-spin"></div>
      <p className="mt-3 text-sm text-[#68736D] font-medium">{message}</p>
    </div>
  );
}

LoadingState.propTypes = {
  message: PropTypes.string,
};
