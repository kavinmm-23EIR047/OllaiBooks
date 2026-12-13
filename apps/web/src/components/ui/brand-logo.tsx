/* eslint-disable @next/next/no-img-element */

/** The OolaiBooks logo, used everywhere the brand appears. */
export function BrandLogo({ className = 'h-8 w-8' }: { className?: string }) {
  return (
    <img
      src="/ollaibooks-logo.png"
      alt="OolaiBooks"
      width={64}
      height={64}
      className={`${className} flex-shrink-0 rounded-xl bg-[#0066FF] object-cover shadow-xs`}
    />
  );
}
