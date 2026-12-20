import { Bot, FileScan, MessageCircle, Mic, PhoneCall, Printer, Send, Sparkles, Workflow } from 'lucide-react';

const AI_FEATURES = [
  {
    icon: Mic,
    title: '“Hey OlaiBooks” voice assistant',
    body: 'Say what you need: make a GST invoice, add a customer, record a payment, add a product or pull a report. Hands-free with the wake word.',
  },
  {
    icon: FileScan,
    title: 'AI supplier-bill reader',
    body: 'Snap a photo or upload a PDF of a supplier bill. AI reads the shop, items, quantities and rates straight into Purchases.',
  },
  {
    icon: PhoneCall,
    title: 'AI payment-reminder calls',
    body: 'Polite voice calls when a bill is overdue. The agent says it is an AI, asks for a payment date and can send a UPI link on WhatsApp.',
  },
  {
    icon: MessageCircle,
    title: 'WhatsApp invoices',
    body: 'Send the bill PDF with a UPI payment link to the customer’s WhatsApp in one tap.',
  },
  {
    icon: Workflow,
    title: 'Automations',
    body: '“When an order arrives, create the GST invoice and send a WhatsApp confirmation.” Set it once and it runs on its own.',
  },
];

const WAVE = [0.1, 0.5, 0.25, 0.8, 0.35, 0.65, 0.15, 0.9, 0.45, 0.3, 0.7, 0.2];

export function AiSection() {
  return (
    <section id="ai" className="lp-defer relative scroll-mt-20 overflow-hidden bg-[color:var(--lp-bg)] py-10 sm:py-16">
      <div className="lp-container relative">
      <div className="lp-panel-dark rounded-[28px] px-5 py-12 sm:px-10 sm:py-16 lg:px-14">
        {/* Heading across the top, so the two columns below start and end together */}
        <div className="grid gap-6 lg:grid-cols-12 lg:items-end">
          <div className="lg:col-span-7">
            <span className="lp-eyebrow" data-reveal>
              <Sparkles className="h-3.5 w-3.5" /> OLAIBOOKS AI
            </span>
            <h2 className="lp-h2 mt-4" data-reveal style={{ ['--d' as string]: '60ms' }}>
              AI that works the counter <span className="lp-fuse">with you.</span>
            </h2>
          </div>
          <p className="lp-lead lg:col-span-5" data-reveal style={{ ['--d' as string]: '120ms' }}>
            Talk to your billing software, let it read supplier bills, and let it follow up on payments, so you can look after customers.
          </p>
        </div>

      <div className="mt-12 grid gap-10 lg:grid-cols-12 lg:gap-12">
        <div className="lg:col-span-6">
          <ul className="space-y-3">
            {AI_FEATURES.map((feature, i) => (
              <li key={feature.title} className="lp-card flex gap-4 p-4" data-reveal style={{ ['--d' as string]: `${160 + i * 70}ms` }}>
                <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-[color:var(--lp-tint)] text-[color:var(--lp-blue)]">
                  <feature.icon className="h-5 w-5" />
                </span>
                <div>
                  <h3 className="text-[15px] font-bold text-[color:var(--lp-ink)]">{feature.title}</h3>
                  <p className="mt-1 text-[14px] leading-6 text-[color:var(--lp-muted)]">{feature.body}</p>
                </div>
              </li>
            ))}
          </ul>
          <p className="mt-4 text-[13px] text-[color:var(--lp-faint)]" data-reveal>AI tools need an internet connection. Billing itself always works offline.</p>
        </div>

        {/* Animated scene: voice request → GST bill → reminder call → supplier bill, filling the column to the list's height */}
        <div className="relative flex flex-col gap-4 lg:col-span-6 lg:justify-between" data-reveal="tilt">
          <div className="lp-card relative overflow-hidden p-5 sm:p-6">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-3">
                <span className="flex h-10 w-10 items-center justify-center rounded-lg bg-[color:var(--lp-blue)] text-white">
                  <Bot className="h-5 w-5" />
                </span>
                <div>
                  <p className="text-[14px] font-bold text-[color:var(--lp-ink)]">Hey OlaiBooks</p>
                  <p className="text-[12px] text-[color:var(--lp-faint)]">Listening…</p>
                </div>
              </div>
              <div className="lp-wave" aria-hidden="true">
                {WAVE.map((d, i) => (
                  <i key={i} style={{ ['--wd' as string]: `${-d}s` }} />
                ))}
              </div>
            </div>

            <div className="mt-5 flex justify-end">
              <p className="max-w-[92%] rounded-xl rounded-br-sm bg-[color:var(--lp-blue)] px-4 py-3 text-[14px] font-semibold text-white" style={{ ['--type-bg' as string]: 'var(--lp-blue)' }}>
                <span className="lp-type">Bill 2 truffle cakes with 5% GST, pay by UPI</span>
                <span className="lp-caret" style={{ background: "#fff" }} />
              </p>
            </div>

            <div className="lp-ai-out mt-4 rounded-xl border border-[color:var(--lp-line)] bg-[color:var(--lp-soft)] p-4">
              <div className="flex items-center justify-between">
                <p className="flex items-center gap-2 text-[13px] font-bold text-[color:var(--lp-ink)]">
                  <span className="lp-pulse-dot" /> GST invoice ready · INV/26-27/5
                </p>
                <p className="text-[12px] text-[color:var(--lp-faint)]">Demo Customer</p>
              </div>
              <div className="mt-3 space-y-1.5 text-[13px] text-[color:var(--lp-body)]">
                <div className="flex justify-between"><span>Chocolate Truffle Cake 1kg × 2</span><span>₹2,300.00</span></div>
                <div className="flex justify-between text-[color:var(--lp-muted)]"><span>CGST 2.5%</span><span>₹57.50</span></div>
                <div className="flex justify-between text-[color:var(--lp-muted)]"><span>SGST 2.5%</span><span>₹57.50</span></div>
                <div className="flex justify-between border-t border-[color:var(--lp-line)] pt-2 text-[15px] font-extrabold text-[color:var(--lp-ink)]"><span>Total</span><span>₹2,415.00</span></div>
              </div>
              <div className="mt-4 flex gap-2">
                <span className="lp-btn lp-btn-primary !min-h-[36px] flex-1 !px-3 !text-[13px]"><Send className="h-3.5 w-3.5" /> Send on WhatsApp</span>
                <span className="lp-btn lp-btn-ghost !min-h-[36px] !px-3 !text-[13px]"><Printer className="h-3.5 w-3.5" /> Print</span>
              </div>
            </div>
          </div>

          {/* AI payment-reminder call (sample) */}
          <div className="lp-card relative p-4 sm:p-5">
            <div className="flex items-center justify-between gap-3">
              <div className="flex items-center gap-3">
                <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-emerald-500/15 text-emerald-400">
                  <PhoneCall className="h-[18px] w-[18px]" />
                </span>
                <div>
                  <p className="text-[13px] font-semibold text-[color:var(--lp-ink)]">AI reminder call · Demo Customer</p>
                  <p className="text-[12px] text-[color:var(--lp-muted)]">INV/26-27/2 · ₹1,180 overdue</p>
                </div>
              </div>
              <span className="lp-mono rounded-full border border-[color:var(--lp-line)] px-2.5 py-1 !text-[10px] text-emerald-400">On call</span>
            </div>
            <p className="mt-3 rounded-xl bg-[color:var(--lp-soft)] px-3.5 py-2.5 text-[13px] leading-5 text-[color:var(--lp-body)]">
              “Hello, I’m an AI assistant calling about your bill. When would you like to pay? I can send a UPI link on WhatsApp.”
            </p>
            <p className="mt-2.5 flex items-center gap-2 text-[12px] text-[color:var(--lp-muted)]">
              <span className="lp-pulse-dot shrink-0" /> Payment date noted: Friday · UPI link sent on WhatsApp
            </p>
          </div>

          <div className="lp-card relative flex items-center gap-3 p-4">
            <span className="relative flex h-12 w-10 shrink-0 overflow-hidden rounded-md border border-[color:var(--lp-line)] bg-white lp-keep">
              <span className="absolute inset-x-1.5 top-2 h-[3px] rounded bg-slate-300" />
              <span className="absolute inset-x-1.5 top-4 h-[3px] rounded bg-slate-300" />
              <span className="absolute inset-x-1.5 top-6 h-[3px] rounded bg-slate-300" />
              <span className="absolute inset-x-1.5 top-8 h-[3px] w-1/2 rounded bg-slate-300" />
              <span className="lp-scan absolute inset-x-0 top-0 h-[2px] bg-[color:var(--lp-blue)]" />
            </span>
            <div>
              <p className="text-[13px] font-bold text-[color:var(--lp-ink)]">Supplier bill read by AI</p>
              <p className="text-[12px] text-[color:var(--lp-muted)]">12 items · quantities and rates added to Purchases</p>
            </div>
          </div>
        </div>
      </div>
      </div>
      </div>
    </section>
  );
}
