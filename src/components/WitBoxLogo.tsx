import React from 'react';

interface WitBoxLogoProps {
  variant?: 'light' | 'dark';
  size?: 'sm' | 'md' | 'lg';
  showWordmark?: boolean;
}

export function WitBoxLogo({
  variant = 'dark',
  size = 'md',
  showWordmark = true,
}: WitBoxLogoProps) {
  const iconSizes = {
    sm: 'w-8 h-8',
    md: 'w-9 h-9',
    lg: 'w-11 h-11',
  };
  const textSizes = {
    sm: 'text-lg',
    md: 'text-xl',
    lg: 'text-2xl',
  };

  return (
    <div className="inline-flex items-center gap-2.5 select-none shrink-0">
      <div
        className={`${iconSizes[size]} rounded-xl bg-[#7542D6] flex items-center justify-center shadow-sm shadow-[#7542D6]/25`}
        aria-hidden="true"
      >
        <svg viewBox="0 0 36 36" fill="none" className="w-[68%] h-[68%]">
          <path
            d="M5.5 10L10.8 25.5L15.2 14.5L19.6 25.5L24.9 10"
            stroke="#FFFFFF"
            strokeWidth="3.4"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
          <circle cx="29.5" cy="24.5" r="2.6" fill="#E9DDFF" />
        </svg>
      </div>
      {showWordmark && (
        <span
          className={`font-display font-extrabold tracking-tight whitespace-nowrap ${textSizes[size]} ${
            variant === 'light' ? 'text-white' : 'text-[#171224]'
          }`}
        >
          Wit<span className={variant === 'light' ? 'text-[#C8AEFF]' : 'text-[#7542D6]'}>Box</span>
        </span>
      )}
    </div>
  );
}
