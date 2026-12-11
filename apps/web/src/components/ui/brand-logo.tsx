/* eslint-disable @next/next/no-img-element */

/** The OlaiBooks logo, used everywhere the brand appears. */
export function BrandLogo({ className = 'h-8 w-8' }: { className?: string }) {
  return (
    <img
      src="/ollaibooks-logo.png"
      alt="OlaiBooks"
      width={64}
      height={64}
      className={`${className} flex-shrink-0 rounded-xl border border-slate-200/90 bg-white object-cover shadow-xs`}
    />
  );
}
