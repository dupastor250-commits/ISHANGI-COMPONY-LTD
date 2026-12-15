import { useState } from 'react';

interface BrandMarkProps {
  size?: number;
  className?: string;
}

export function BrandMark({ size = 40, className = '' }: BrandMarkProps) {
  const [imgError, setImgError] = useState(false);

  if (imgError) {
    return (
      <div
        aria-label="ISHANGI COMPANY LTD official logo"
        className={`rounded-full bg-[#002F56] text-[#fcd34d] border border-[#eda100]/40 font-bold flex items-center justify-center shrink-0 ${className}`}
        style={{ width: size, height: size, fontSize: Math.max(12, Math.round(size * 0.36)) }}
      >
        IS
      </div>
    );
  }

  return (
    <img
      src="/assets/aistudio/WhatsApp_Image_2026-11-22_at_02.05.11_3f97b15d.jpeg"
      alt="ISHANGI COMPANY L.T.D RWANDA official logo"
      width={size}
      height={size}
      referrerPolicy="no-referrer"
      onError={() => setImgError(true)}
      className={`rounded-full object-cover bg-white border border-slate-200 shrink-0 ${className}`}
      style={{ width: size, height: size }}
    />
  );
}
