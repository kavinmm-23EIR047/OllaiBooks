/**
 * Realistic phone and tablet frames for real OlaiBooks screenshots.
 * A status bar sits above the app (time, signal, Wi-Fi, battery, and a pill-shaped camera cut-out on the phone),
 * so the frame never covers the app's own header. Sizes scale with the frame's width (CSS container units),
 * so the same frame looks right from a small thumbnail to a large hero. Styles: .lp-phone / .lp-tablet in landing.css.
 */

type ShotProps = {
  src: string;
  alt: string;
  width: number;
  height: number;
  className?: string;
  imgClassName?: string;
  priority?: boolean;
};

function StatusBar({ tablet = false }: { tablet?: boolean }) {
  return (
    <div className="lp-status" aria-hidden="true">
      <span>{tablet ? '9:41  Sun 20 Dec' : '9:41'}</span>
      {!tablet && <span className="lp-island" />}
      <span className="lp-status-icons">
        {/* Signal */}
        <svg viewBox="0 0 18 12" fill="currentColor">
          <rect x="0" y="8" width="3" height="4" rx="1" />
          <rect x="5" y="5.5" width="3" height="6.5" rx="1" />
          <rect x="10" y="3" width="3" height="9" rx="1" />
          <rect x="15" y="0" width="3" height="12" rx="1" />
        </svg>
        {/* Wi-Fi */}
        <svg viewBox="0 0 16 12" fill="currentColor">
          <path d="M8 2.2c2.4 0 4.6.9 6.3 2.5l1.2-1.3A10.8 10.8 0 0 0 8 .4C5.1.4 2.5 1.5.5 3.4l1.2 1.3A9 9 0 0 1 8 2.2Z" />
          <path d="M8 5.6c1.5 0 2.8.5 3.9 1.5l1.2-1.3A7.4 7.4 0 0 0 8 3.8c-1.9 0-3.7.7-5.1 2l1.2 1.3c1.1-1 2.4-1.5 3.9-1.5Z" />
          <path d="M8 9c.6 0 1.1.2 1.5.6L8 11.6 6.5 9.6c.4-.4.9-.6 1.5-.6Z" />
        </svg>
        <span className="lp-battery"><i /></span>
      </span>
    </div>
  );
}

export function PhoneFrame({ src, alt, width, height, className = '', imgClassName = '', priority = false }: ShotProps) {
  return (
    <div className={`lp-phone ${className}`}>
      <div className="lp-phone-body">
        <div className="lp-phone-screen">
          <StatusBar />
          <img
            src={src}
            alt={alt}
            width={width}
            height={height}
            loading={priority ? 'eager' : 'lazy'}
            fetchPriority={priority ? 'high' : undefined}
            decoding="async"
            className={imgClassName}
          />
        </div>
      </div>
    </div>
  );
}

export function TabletFrame({ src, alt, width, height, className = '', imgClassName = '', priority = false }: ShotProps) {
  return (
    <div className={`lp-tablet ${className}`}>
      <div className="lp-tablet-body">
        <div className="lp-tablet-screen">
          <StatusBar tablet />
          <img
            src={src}
            alt={alt}
            width={width}
            height={height}
            loading={priority ? 'eager' : 'lazy'}
            fetchPriority={priority ? 'high' : undefined}
            decoding="async"
            className={imgClassName}
          />
        </div>
      </div>
    </div>
  );
}
