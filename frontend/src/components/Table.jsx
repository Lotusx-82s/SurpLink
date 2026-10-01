import React from 'react';
import PropTypes from 'prop-types';

export default function Table({ headers, children }) {
  return (
    <div className="overflow-x-auto border border-[#DDE3DD] rounded-lg shadow-card bg-white">
      <table className="min-w-full divide-y divide-[#EBEFEB] text-sm text-left">
        <thead className="bg-[#F7F5EF] text-[#1F2924] font-semibold">
          <tr>
            {headers.map((h, idx) => (
              <th key={idx} scope="col" className="px-4 py-3">
                {h}
              </th>
            ))}
          </tr>
        </thead>
        <tbody className="divide-y divide-[#EBEFEB] text-[#1F2924]">{children}</tbody>
      </table>
    </div>
  );
}

Table.propTypes = {
  headers: PropTypes.arrayOf(PropTypes.string).isRequired,
  children: PropTypes.node.isRequired,
};
