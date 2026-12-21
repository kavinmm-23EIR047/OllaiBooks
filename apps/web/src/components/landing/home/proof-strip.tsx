import { CakeSlice, Croissant, Cpu, Pill, Scissors, Shirt, ShoppingBasket, Store, UtensilsCrossed } from 'lucide-react';

const STATS = [
  { value: '0', unit: 'internet needed', label: 'Bills save on the device and sync later' },
  { value: '4', unit: 'platforms', label: 'Windows, Android, macOS and web' },
  { value: 'AES-256', unit: 'encryption', label: 'Only your device can read your bills' },
  { value: '15', unit: 'days free', label: 'Full app, no card needed to start' },
];

const SHOPS = [
  { icon: Croissant, label: 'Bakeries' },
  { icon: CakeSlice, label: 'Sweets & cakes' },
  { icon: UtensilsCrossed, label: 'Restaurants & cafés' },
  { icon: Shirt, label: 'Boutiques & tailoring' },
  { icon: ShoppingBasket, label: 'Grocery & supermarkets' },
  { icon: Scissors, label: 'Salons' },
  { icon: Cpu, label: 'Electronics' },
  { icon: Pill, label: 'Pharmacies' },
  { icon: Store, label: 'General retail' },
];

export function ProofStrip() {
  return (
    <section className="border-y border-[color:var(--lp-line)] bg-white">
      <div className="lp-container grid grid-cols-2 divide-y divide-[color:var(--lp-line)] overflow-hidden lg:grid-cols-4 lg:divide-y-0 lg:divide-x">
        {STATS.map((stat, i) => (
          <div key={stat.unit} data-reveal style={{ ['--d' as string]: `${i * 80}ms` }} className="px-3 py-6 sm:px-6 sm:py-7">
            <p className="flex flex-col gap-0.5 sm:flex-row sm:flex-wrap sm:items-baseline sm:gap-x-2">
              <span className="whitespace-nowrap text-[28px] font-semibold leading-none tracking-tight tabular-nums text-[color:var(--lp-ink)] sm:text-[34px]">{stat.value}</span>
              <span className="text-[13px] font-semibold text-[color:var(--lp-blue)]">{stat.unit}</span>
            </p>
            <p className="mt-1.5 text-[13px] leading-5 text-slate-500">{stat.label}</p>
          </div>
        ))}
      </div>

      <div className="border-t border-[color:var(--lp-line)] bg-[color:var(--lp-soft)] py-5">
        <div className="lp-marquee-mask">
          <div className="lp-marquee">
            {[0, 1].map((copy) => (
              <ul key={copy} className="flex shrink-0 items-center gap-3 pr-3" aria-hidden={copy === 1}>
                {SHOPS.map(({ icon: Icon, label }) => (
                  <li key={label} className="flex items-center gap-2 whitespace-nowrap rounded-full border border-[color:var(--lp-line)] bg-white px-4 py-2 text-[13px] font-semibold text-slate-600">
                    <Icon className="h-4 w-4 text-[color:var(--lp-blue)]" />
                    {label}
                  </li>
                ))}
              </ul>
            ))}
          </div>
        </div>
      </div>
    </section>
  );
}
