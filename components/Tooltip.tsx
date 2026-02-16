import React, { ReactNode } from 'react';

interface Props {
  content: string;
  children: ReactNode;
  position?: 'top' | 'bottom';
}

export const Tooltip: React.FC<Props> = ({ content, children, position = 'top' }) => {
  return (
    <div className="relative group inline-flex items-center">
      {children}
      <div 
        className={`
          absolute left-1/2 -translate-x-1/2 w-48 p-2 bg-gray-800 text-xs text-gray-200 
          rounded shadow-[0_0_10px_rgba(0,0,0,0.5)] border border-white/10 text-center 
          opacity-0 group-hover:opacity-100 transition-opacity pointer-events-none z-20
          ${position === 'top' ? 'bottom-full mb-2' : 'top-full mt-2'}
        `}
      >
        {content}
        <div 
          className={`
            absolute left-1/2 -translate-x-1/2 border-4 border-transparent 
            ${position === 'top' ? 'top-full border-t-gray-800' : 'bottom-full border-b-gray-800'}
          `} 
        />
      </div>
    </div>
  );
};