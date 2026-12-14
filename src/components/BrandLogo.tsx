import React from 'react';

export function SRibbonLogo({ size = 28 }: { size?: number }) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 36 36"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      className="shrink-0"
      aria-hidden="true"
    >
      <defs>
        <linearGradient id="neonRibbonA" x1="4" y1="4" x2="32" y2="32" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#4285F4" />
          <stop offset="45%" stopColor="#9B72CB" />
          <stop offset="100%" stopColor="#D96570" />
        </linearGradient>
        <linearGradient id="neonRibbonB" x1="30" y1="6" x2="6" y2="30" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#34A853" />
          <stop offset="50%" stopColor="#4285F4" />
          <stop offset="100%" stopColor="#FBBC05" />
        </linearGradient>
      </defs>
      <path
        d="M24.5 6.5C19.5 4.2 12.2 5.6 9.8 10.6C7.6 15.1 11.4 18.2 17.8 19.6C24.2 21 27.6 24.1 25.4 28.5C23 33.2 15.2 33.4 9.5 30.2"
        stroke="url(#neonRibbonA)"
        strokeWidth="4.6"
        strokeLinecap="round"
      />
      <path
        d="M11.5 5.8C16.2 4 22.8 5.4 25.6 9.6"
        stroke="url(#neonRibbonB)"
        strokeWidth="4.6"
        strokeLinecap="round"
        opacity="0.88"
      />
    </svg>
  );
}

export function BlueSparkle({ size = 16, className = '' }: { size?: number; className?: string }) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      className={`shrink-0 ${className}`}
      aria-hidden="true"
    >
      <path
        d="M12 2L14.4 9.6L22 12L14.4 14.4L12 22L9.6 14.4L2 12L9.6 9.6L12 2Z"
        fill="url(#sparkleGrad)"
      />
      <defs>
        <linearGradient id="sparkleGrad" x1="2" y1="2" x2="22" y2="22" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#60A5FA" />
          <stop offset="100%" stopColor="#4285F4" />
        </linearGradient>
      </defs>
    </svg>
  );
}
