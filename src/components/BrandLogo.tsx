import React from 'react';
import { loadHotelSettings } from '../utils';

export function BrandLogo({ className = '', variant = 'full', hotelNameAr, hotelNameEn }: { className?: string, variant?: 'full' | 'icon', hotelNameAr?: string, hotelNameEn?: string }) {
  const currentSettings = loadHotelSettings();
  const arName = hotelNameAr || currentSettings.hotelNameAr || "فندق او مرقد";
  const enName = hotelNameEn || currentSettings.hotelNameEn || "HOTEL OR INN";

  return (
    <div className={`flex items-center gap-4 ${className} select-none group`}>
      {/* Luxury Zellige Moorish Crest */}
      <div className="relative shrink-0 flex items-center justify-center transform transition-transform group-hover:scale-110 duration-500 w-12 h-12">
        <svg viewBox="0 0 100 100" className="w-full h-full drop-shadow-xl" xmlns="http://www.w3.org/2000/svg">
          <defs>
            <linearGradient id="goldGradient" x1="0%" y1="0%" x2="100%" y2="100%">
              <stop offset="0%" stopColor="#fde047" />
              <stop offset="40%" stopColor="#cca43b" />
              <stop offset="100%" stopColor="#926c15" />
            </linearGradient>
            <linearGradient id="cobaltGradient" x1="0%" y1="0%" x2="100%" y2="100%">
              <stop offset="0%" stopColor="#2563eb" />
              <stop offset="50%" stopColor="#0B3C5D" />
              <stop offset="100%" stopColor="#05162e" />
            </linearGradient>
            <linearGradient id="emeraldGradient" x1="0%" y1="0%" x2="100%" y2="100%">
              <stop offset="0%" stopColor="#008a94" />
              <stop offset="50%" stopColor="#024d38" />
              <stop offset="100%" stopColor="#011b14" />
            </linearGradient>
            <linearGradient id="emeraldGradientLight" x1="0%" y1="0%" x2="100%" y2="100%">
              <stop offset="0%" stopColor="#0d9488" />
              <stop offset="50%" stopColor="#0d9488" />
              <stop offset="100%" stopColor="#024d38" />
            </linearGradient>
          </defs>
          
          <g transform="translate(50, 50)">
            {/* Outer 8-point star base - Layer 1 Cobalt */}
            <rect x="-44" y="-44" width="88" height="88" fill="url(#cobaltGradient)" rx="12" className="transition-all duration-700 group-hover:rotate-45" />
            <rect x="-44" y="-44" width="88" height="88" fill="url(#cobaltGradient)" rx="12" transform="rotate(45)" className="transition-all duration-700 group-hover:rotate-[90deg]" />
            
            {/* Outer 8-point star base - Layer 2 Emerald */}
            <rect x="-38" y="-38" width="76" height="76" fill="url(#emeraldGradient)" rx="10" transform="rotate(22.5)" className="transition-all duration-700 group-hover:-rotate-12" />
            <rect x="-38" y="-38" width="76" height="76" fill="url(#emeraldGradient)" rx="10" transform="rotate(67.5)" className="transition-all duration-700 group-hover:rotate-45" />
            
            {/* Inner Golden Intricate Border */}
            <rect x="-32" y="-32" width="64" height="64" stroke="url(#goldGradient)" strokeWidth="2" fill="none" rx="8" className="transition-all duration-700 group-hover:-rotate-45" />
            <rect x="-32" y="-32" width="64" height="64" stroke="url(#goldGradient)" strokeWidth="2" fill="none" rx="8" transform="rotate(45)" className="transition-all duration-700 group-hover:rotate-0" />

            {/* Inner Cobalt Jewel Core */}
            <circle cx="0" cy="0" r="24" fill="url(#cobaltGradient)" stroke="url(#goldGradient)" strokeWidth="1" />
            
            {/* Moorish Archway (Hotel Gate / "A" Monogram) */}
            <path d="M -11, 14 V 0 C -14, -5 -5, -11 0, -17 C 5, -11 14, -5 11, 0 V 14 H 7 V 0 C 9, -4 3, -8 0, -13 C -3, -8 -9, -4 -7, 0 V 14 Z" fill="url(#goldGradient)" />
            
            {/* Central Diamond inside Arch */}
            <polygon points="0,-3 -3,4 0,11 3,4" fill="url(#goldGradient)" className="animate-pulse" />
            <polygon points="0,0 -1,4 0,8 1,4" fill="#fff" opacity="0.9" />
          </g>
        </svg>
      </div>

      {/* Typography */}
      {variant !== 'icon' && (
        <div className="flex flex-col">
          <h1 className="text-xl sm:text-2xl font-black tracking-wide font-sans drop-shadow-sm text-gray-900 dark:text-white mb-0 text-right" dir="rtl">
            {arName}
          </h1>
          <p className="text-[9px] sm:text-[10px] font-bold tracking-[0.05em] uppercase font-mono mt-0.5 text-[#024d38] dark:text-gray-305 text-left" dir="ltr">
            {enName}
          </p>
        </div>
      )}
    </div>
  );
}
