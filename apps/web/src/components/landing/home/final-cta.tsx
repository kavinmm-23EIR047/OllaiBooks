import Link from 'next/link';
import { ArrowRight, MessageCircle } from 'lucide-react';
import { PalmLeaf } from './palm-leaf';
import { Horizon } from './horizon';

export function FinalCta() {
  return (
    <section className="lp-defer bg-[color:var(--lp-bg)] py-20 sm:py-24">
      <div className="lp-container">
        <div
          className="lp-on-dark relative overflow-hidden rounded-[20px] px-6 pb-28 pt-14 text-center text-white sm:px-12 sm:pb-36 sm:pt-16"
          style={{ background: 'radial-gradient(60% 70% at 50% 0%, rgba(51,64,217,0.45), transparent 70%), linear-gradient(180deg, #0b1530 0%, #0a1024 100%)' }}
          data-reveal="tilt"
        >
          <PalmLeaf className="pointer-events-none absolute -left-10 top-6 w-56 rotate-[-18deg] opacity-25" lines={3} tone="pale" />
          <PalmLeaf className="pointer-events-none absolute -right-12 bottom-6 w-64 rotate-[14deg] opacity-20" lines={4} tone="pale" />
          <Horizon variant="rise" />
          <img src="/olaibooks-icon-192.png" alt="" width={64} height={64} loading="lazy" className="relative mx-auto h-16 w-16 rounded-2xl ring-4 ring-white/20" />
          <h2 className="relative mx-auto mt-6 max-w-2xl text-[30px] font-extrabold leading-tight tracking-[-0.02em] sm:text-[42px]">
            Write your shop’s next chapter <span className="lp-fuse">on OlaiBooks.</span>
          </h2>
          <p className="relative mx-auto mt-4 max-w-xl text-[16px] leading-7 text-slate-300">
            Set up in minutes, bill offline from day one, and pay nothing for the first 15 days.
          </p>
          <div className="relative mt-8 flex flex-col justify-center gap-3 sm:flex-row">
            <Link href="/login?mode=register" className="lp-btn lp-keep bg-white text-[#0b1530] hover:bg-blue-50">
              Start free 15-day trial <ArrowRight className="h-4 w-4" />
            </Link>
            <a href="https://wa.me/919600732162" target="_blank" rel="noopener noreferrer" className="lp-btn border border-white/30 text-white hover:bg-white/10">
              <MessageCircle className="h-4 w-4" /> Chat on WhatsApp
            </a>
          </div>
        </div>
      </div>
    </section>
  );
}
