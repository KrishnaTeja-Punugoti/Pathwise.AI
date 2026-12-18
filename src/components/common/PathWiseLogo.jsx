const FULL_SIZES = {
  small: 'h-9 w-9 sm:h-10 sm:w-10',
  medium: 'h-12 w-12 sm:h-14 sm:w-14',
  large: 'h-24 w-24 sm:h-28 sm:w-28',
};

const ICON_SIZES = {
  small: 'h-8 w-8',
  medium: 'h-10 w-10',
  large: 'h-14 w-14',
};

export default function PathWiseLogo({
  variant = 'full',
  size = 'medium',
  className = '',
}) {
  const isIcon = variant === 'icon';
  const sizeClass = isIcon
    ? ICON_SIZES[size] || ICON_SIZES.medium
    : FULL_SIZES[size] || FULL_SIZES.medium;

  const src = isIcon
    ? '/assets/pathwise-icon.png'
    : '/assets/pathwise-logo.png';

  return (
    <div
      className={`inline-flex shrink-0 items-center justify-center overflow-hidden rounded-xl bg-[#060A26] p-1 shadow-sm ring-1 ring-slate-900/10 transition-transform duration-200 hover:scale-[1.02] dark:ring-white/15 ${sizeClass} ${className}`}
    >
      <img
        src={src}
        alt="PathWise - AI Personalized Learning Platform"
        className="h-full w-full object-contain"
        loading="eager"
      />
    </div>
  );
}
