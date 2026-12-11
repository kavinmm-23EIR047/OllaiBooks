/* eslint-disable @next/next/no-img-element */

/** The OlaiBooks logo, used everywhere the brand appears. */
export function BrandLogo({ className = 'h-8 w-8' }: { className?: string }) {
  return (
    <img
      src="/ollaibooks-logo.png"
      alt="OlaiBooks"
      width={64}
      height={64}
      className={`${className} flex-shrink-0 rounded-xl object-cover shadow-xs ring-1 ring-blue-700/15`}
    />
  );
}
