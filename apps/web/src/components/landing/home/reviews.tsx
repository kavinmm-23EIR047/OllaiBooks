import { Quote, Star } from 'lucide-react';
import { REVIEWS } from './reviews-data';

function Stars({ value, className = 'h-4 w-4' }: { value: number; className?: string }) {
  return (
    <span className="flex items-center gap-0.5" aria-label={`${value} out of 5 stars`}>
      {[1, 2, 3, 4, 5].map((n) => (
        <Star key={n} className={`${className} ${n <= Math.round(value) ? 'fill-amber-400 text-amber-400' : 'fill-slate-200 text-slate-200'}`} />
      ))}
    </span>
  );
}

/** Ratings from real OlaiBooks customers. Renders nothing until reviews-data.ts has entries. */
export function Reviews() {
  if (!REVIEWS.length) return null;
  const average = REVIEWS.reduce((sum, review) => sum + review.rating, 0) / REVIEWS.length;

  return (
    <section id="reviews" className="lp-defer scroll-mt-20 bg-[color:var(--lp-soft)] py-14 sm:py-24">
      <div className="lp-container">
        <div className="flex flex-col items-center text-center">
          <span className="lp-eyebrow" data-reveal>RATINGS & REVIEWS</span>
          <h2 className="lp-h2 mt-4" data-reveal style={{ ['--d' as string]: '60ms' }}>
            What shop owners <span className="lp-fuse">say about us.</span>
          </h2>
          <div className="mt-6 flex items-center gap-3 rounded-full border border-[color:var(--lp-line)] bg-white px-5 py-2.5" data-reveal style={{ ['--d' as string]: '120ms' }}>
            <span className="text-[22px] font-extrabold">{average.toFixed(1)}</span>
            <Stars value={average} className="h-5 w-5" />
            <span className="text-[13px] font-semibold text-slate-500">from {REVIEWS.length} review{REVIEWS.length === 1 ? '' : 's'}</span>
          </div>
        </div>

        <div className="mt-12 grid gap-5 md:grid-cols-2 lg:grid-cols-3">
          {REVIEWS.map((review, i) => (
            <figure key={`${review.name}-${i}`} className="lp-card lp-lift flex flex-col p-6" data-reveal style={{ ['--d' as string]: `${(i % 3) * 90}ms` }}>
              <div className="flex items-center justify-between">
                <Stars value={review.rating} />
                <Quote className="h-6 w-6 text-blue-100" />
              </div>
              <blockquote className="mt-4 flex-1 text-[15px] leading-7 text-slate-700">“{review.quote}”</blockquote>
              <figcaption className="mt-5 flex items-center gap-3 border-t border-[color:var(--lp-line)] pt-4">
                <span className="flex h-10 w-10 items-center justify-center rounded-full bg-[#eef4ff] text-[15px] font-extrabold text-[color:var(--lp-blue)]">
                  {review.name.charAt(0)}
                </span>
                <span>
                  <span className="block text-[14px] font-bold text-[color:var(--lp-ink)]">{review.name}</span>
                  <span className="block text-[13px] text-slate-500">{[review.business, review.city].filter(Boolean).join(' · ')}</span>
                </span>
              </figcaption>
            </figure>
          ))}
        </div>
      </div>
    </section>
  );
}
