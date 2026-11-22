import { useState } from 'react';

interface BrandMarkProps {
  size?: number;
  className?: string;
}

export function BrandMark({ size = 36, className = '' }: BrandMarkProps) {
  const [imgError, setImgError] = useState(false);

  if (imgError) {
    return (
      <svg
        width={size}
        height={size}
        viewBox="0 0 64 64"
        fill="none"
        aria-label="ISHANGI COMPANY LTD emblem"
        className={className}
      >
        <circle cx="32" cy="32" r="27" stroke="#1D4ED8" strokeWidth="4" />
        <path
          d="M27 48C27 33 34 22 46 16C45 29 38 39 27 48Z"
          fill="#14532D"
        />
        <path
          d="M26 42C19 36 17 28 20 20C27 25 30 33 26 42Z"
          fill="#166534"
        />
      </svg>
    );
  }

  return (
    <img
      src="/src/assets/images/ishangi_brand_emblem_1795306365921.jpg"
      alt="ISHANGI COMPANY LTD RWANDA official emblem"
      width={size}
      height={size}
      referrerPolicy="no-referrer"
      onError={() => setImgError(true)}
      className={`rounded-lg object-contain bg-white border border-[#DCE6DF] shrink-0 ${className}`}
      style={{ width: size, height: size }}
    />
  );
}
