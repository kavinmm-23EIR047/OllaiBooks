/**
 * "Horizon": a gently curved edge lit by a thin line of blue light, like sunrise over a dark field.
 * Pure CSS (see .lp-horizon in landing.css), rendered on the server, no animation.
 *
 * variant:
 *  - 'seam' full width, page colour above and footer colour below; sits at the top of the footer
 *  - 'rise' absolutely placed along the bottom of a dark card, a softer arc behind the content
 */
export function Horizon({ variant = 'seam', className = '' }: { variant?: 'seam' | 'rise'; className?: string }) {
  return (
    <div className={`lp-horizon lp-horizon-${variant} ${className}`} aria-hidden="true">
      <span className="lp-horizon-glow" />
      <span className="lp-horizon-arc" />
      <span className="lp-horizon-rim" />
    </div>
  );
}
