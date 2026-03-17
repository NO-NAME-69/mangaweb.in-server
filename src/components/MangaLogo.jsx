import React from 'react';

export const MangaLogo = ({ className }) => (
    <svg viewBox="0 0 32 32" fill="none" xmlns="http://www.w3.org/2000/svg" className={className}>
        <rect width="32" height="32" rx="8" className="fill-orange-600" />
        <path d="M8 10C8 10 12 10 16 13C20 10 24 10 24 10V24C24 24 20 21 16 24C12 21 8 24 8 24V10Z" stroke="white" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
        <path d="M16 13V24" stroke="white" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
        <path d="M11 12L13 14" stroke="white" strokeWidth="1.5" strokeLinecap="round" />
        <path d="M21 12L19 14" stroke="white" strokeWidth="1.5" strokeLinecap="round" />
    </svg>
);
