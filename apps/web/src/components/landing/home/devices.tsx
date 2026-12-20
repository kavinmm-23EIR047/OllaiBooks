import { ArrowDown, Laptop, Monitor, Smartphone, Tablet } from 'lucide-react';

const PLATFORMS = [
  { icon: Monitor, name: 'Windows', note: 'Desktop app (.exe) for the main counter' },
  { icon: Laptop, name: 'macOS', note: 'Desktop app (.dmg) for laptops' },
  { icon: Smartphone, name: 'Android', note: 'Phone and tablet app (.apk)' },
  { icon: Tablet, name: 'Web', note: 'Any browser, nothing to install' },
];

export function Devices() {
  return (
    <section className="lp-on-dark lp-defer relative overflow-hidden bg-[color:var(--lp-deep)] py-20 text-white sm:py-28">
      <div
        className="pointer-events-none absolute inset-0"
        style={{ background: 'radial-gradient(50% 60% at 70% 30%, rgba(0,102,255,0.35), transparent 70%), radial-gradient(40% 50% at 10% 100%, rgba(201,150,62,0.18), transparent 70%)' }}
      />
      <div className="lp-container relative grid items-center gap-16 lg:grid-cols-12">
        <div className="lg:col-span-5">
          <span className="lp-eyebrow lp-eyebrow-dark" data-reveal>ONE ACCOUNT · EVERY COUNTER</span>
          <h2 className="lp-h2 mt-4 !text-white" data-reveal style={{ ['--d' as string]: '60ms' }}>
            Desktop, tablet or phone: <span className="lp-fuse">it just fits.</span>
          </h2>
          <p className="mt-5 text-[16px] leading-7 text-slate-300" data-reveal style={{ ['--d' as string]: '120ms' }}>
            The same screens adjust to a 24-inch counter monitor, a tablet on the cake display or the phone in your pocket. Keep billing at the
            counter, check today’s sales from home.
          </p>
          <ul className="mt-8 grid gap-3 sm:grid-cols-2">
            {PLATFORMS.map((platform, i) => (
              <li key={platform.name} className="flex items-start gap-3 rounded-2xl border border-white/10 bg-white/[0.04] p-4" data-reveal style={{ ['--d' as string]: `${160 + i * 70}ms` }}>
                <platform.icon className="mt-0.5 h-5 w-5 text-[#8fb8ff]" />
                <div>
                  <p className="text-[15px] font-bold">{platform.name}</p>
                  <p className="text-[13px] leading-5 text-slate-400">{platform.note}</p>
                </div>
              </li>
            ))}
          </ul>
          <a href="#download-app" className="lp-btn lp-keep mt-8 bg-white text-[#0b1530] hover:bg-blue-50" data-reveal>
            Get the apps <ArrowDown className="h-4 w-4" />
          </a>
        </div>

        <div className="lp-devices relative lg:col-span-7" data-tilt="6">
          {/* Phones: tablet and phone side by side, both readable */}
          <div className="mx-auto grid max-w-[420px] grid-cols-[1.4fr_1fr] items-end gap-4 sm:hidden" data-reveal>
            <div className="lp-tablet">
              <img src="/landing/pos-tablet.webp" width={820} height={1094} alt="OlaiBooks billing on a tablet" loading="lazy" decoding="async" />
            </div>
            <div className="lp-phone">
              <img src="/landing/pos-mobile-dashboard.webp" width={520} height={1125} alt="OlaiBooks dashboard on a phone" loading="lazy" decoding="async" />
            </div>
          </div>

          <div className="lp-devices-3d mx-auto hidden max-w-[680px] pb-[14%] sm:block" data-tilt-target>
            <div className="w-[88%]" data-reveal="tilt">
              <div className="lp-frame !border-white/10">
                <div className="lp-frame-bar">
                  <i /><i /><i />
                  <span className="lp-frame-url">olaibooks · Dashboard</span>
                </div>
                <img
                  src="/landing/pos-dashboard-1600.webp"
                  srcSet="/landing/pos-dashboard-900.webp 900w, /landing/pos-dashboard-1600.webp 1600w"
                  sizes="(min-width: 1024px) 600px, 90vw"
                  width={1600}
                  height={1000}
                  alt="OlaiBooks dashboard on a desktop counter"
                  loading="lazy"
                  decoding="async"
                  className="block h-auto w-full"
                />
              </div>
            </div>
            <div className="absolute -bottom-[10%] right-[12%] hidden w-[30%] [transform:translateZ(60px)] sm:block">
              <div data-reveal style={{ ['--d' as string]: '200ms' }}>
              <div className="lp-float-slow">
                <div className="lp-tablet">
                  <img src="/landing/pos-tablet.webp" width={820} height={1094} alt="OlaiBooks billing on a tablet" loading="lazy" decoding="async" />
                </div>
              </div>
              </div>
            </div>
            <div className="absolute -bottom-[16%] right-0 hidden w-[17%] [transform:translateZ(110px)] sm:block">
              <div data-reveal style={{ ['--d' as string]: '340ms' }}>
              <div className="lp-float">
                <div className="lp-phone">
                  <img src="/landing/pos-mobile-dashboard.webp" width={520} height={1125} alt="OlaiBooks dashboard on a phone" loading="lazy" decoding="async" />
                </div>
              </div>
              </div>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
