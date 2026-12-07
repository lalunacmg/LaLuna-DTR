interface LaLunaLogoProps {
  compact?: boolean;
  className?: string;
}

export function LaLunaIcon({ className = 'w-9 h-9' }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 64 64"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      className={className}
      aria-hidden="true"
    >
      {/* Outer golden crescent outline matching LaLuna Grill + Cafe crest */}
      <path
        d="M36.5 8.5C21.8 9.2 10.5 21.3 10.5 36C10.5 50.8 22.5 60 36.2 60C47.5 60 56.2 52.8 58.6 43.2C54.6 47.4 48.8 49.8 42.6 49.8C29.8 49.8 20.4 40.3 20.4 27.9C20.4 19.6 25.1 12.4 32.3 9.2C33.7 8.7 35.1 8.5 36.5 8.5Z"
        stroke="#F5C249"
        strokeWidth="2.8"
        strokeLinejoin="round"
      />
      {/* Inner crescent highlight stroke */}
      <path
        d="M30.5 13.8C21.2 17.1 15.2 25.5 15.2 35.7C15.2 47.4 24.4 55.4 35.8 55.4C43.1 55.4 49.4 52.2 53.3 47.2"
        stroke="#F5C249"
        strokeWidth="1.5"
        strokeLinecap="round"
        opacity="0.72"
      />
      {/* Vibrant LaLuna grill flame nestled in the crescent */}
      <path
        d="M38.8 14.5C41.2 19.8 45.8 23.4 45.8 30.2C45.8 35.7 41.7 39.8 36.4 39.8C31.1 39.8 27.3 35.8 27.3 30.6C27.3 27.5 28.9 24.6 31.1 22.8C30.8 25.2 31.8 26.8 33.4 27.4C32.4 22.7 35.2 17.6 38.8 14.5Z"
        fill="url(#laluna-flame-outer)"
      />
      <path
        d="M37.4 24.2C39.2 27.1 41.2 29.2 41.2 32.4C41.2 35.3 39 37.5 36.3 37.5C33.7 37.5 31.8 35.5 31.8 32.9C31.8 31.1 32.8 29.5 34.1 28.5C34.2 29.8 34.9 30.7 35.8 31C35.3 28.6 36 26.1 37.4 24.2Z"
        fill="url(#laluna-flame-inner)"
      />
      <defs>
        <linearGradient
          id="laluna-flame-outer"
          x1="36.5"
          y1="14.5"
          x2="36.5"
          y2="39.8"
          gradientUnits="userSpaceOnUse"
        >
          <stop stopColor="#FF9800" />
          <stop offset="0.55" stopColor="#F25C05" />
          <stop offset="1" stopColor="#D93B00" />
        </linearGradient>
        <linearGradient
          id="laluna-flame-inner"
          x1="36.5"
          y1="24.2"
          x2="36.5"
          y2="37.5"
          gradientUnits="userSpaceOnUse"
        >
          <stop stopColor="#FFF08A" />
          <stop offset="1" stopColor="#F59E0B" />
        </linearGradient>
      </defs>
    </svg>
  );
}

export function LaLunaLogo({ compact = false, className = '' }: LaLunaLogoProps) {
  return (
    <div
      className={`inline-flex items-center gap-2 shrink-0 select-none ${className}`}
      aria-label="LaLuna Grill + Cafe"
    >
      <LaLunaIcon className={compact ? 'w-8 h-8 sm:w-9 sm:h-9' : 'w-11 h-11'} />
      <div className="flex flex-col leading-none">
        <div
          className={`font-display font-extrabold tracking-[-0.03em] leading-none flex items-baseline ${
            compact ? 'text-[20px] sm:text-[23px]' : 'text-[28px]'
          }`}
        >
          <span className="text-[#1EA84C]">la</span>
          <span className="text-[#F25C05]">Luna</span>
        </div>
        <div className="mt-0.5 flex items-center gap-1">
          <span className="h-[1.5px] w-2.5 sm:w-3 bg-[#1EA84C]/80 rounded-full" />
          <span
            className={`font-display font-bold uppercase tracking-[0.18em] text-[#F25C05] whitespace-nowrap ${
              compact ? 'text-[7.5px] sm:text-[8.5px]' : 'text-[10px]'
            }`}
          >
            GRILL+CAFE
          </span>
          <span className="h-[1.5px] w-2.5 sm:w-3 bg-[#1EA84C]/80 rounded-full" />
        </div>
      </div>
    </div>
  );
}
