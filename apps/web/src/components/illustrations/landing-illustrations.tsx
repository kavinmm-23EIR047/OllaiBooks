import * as React from 'react';

/**
 * Rich, Sharp Vector Illustrations & Infographics for OlaiBooks Homepage
 * Crisp geometry, modern SVG visuals, vibrant #0066FF brand accents.
 */

// 1. Hero Cockpit Graphic (Full visual overview of OlaiBooks in action)
export function HeroCockpitGraphic({ className = 'w-full h-auto' }: { className?: string }) {
  return (
    <div className={`relative rounded-xl border border-slate-200 bg-white/95 p-4 sm:p-6 shadow-2xl backdrop-blur-md dark:border-slate-800 dark:bg-slate-900/90 ${className}`}>
      {/* Top Window Bar */}
      <div className="flex items-center justify-between border-b border-slate-100 pb-3 dark:border-slate-800">
        <div className="flex items-center gap-2">
          <div className="h-3 w-3 rounded-full bg-rose-400" />
          <div className="h-3 w-3 rounded-full bg-amber-400" />
          <div className="h-3 w-3 rounded-full bg-emerald-400" />
          <span className="ml-2 text-xs font-semibold text-slate-500">OlaiBooks Cockpit · Real-Time Activity</span>
        </div>
        <div className="flex items-center gap-2">
          <span className="inline-flex items-center gap-1.5 rounded-full bg-emerald-50 px-2.5 py-0.5 text-xs font-semibold text-emerald-700 border border-emerald-200">
            <span className="h-1.5 w-1.5 rounded-full bg-emerald-500 animate-pulse" />
            AI Autonomous Engine Active
          </span>
        </div>
      </div>

      {/* Grid of Live Modules */}
      <div className="mt-4 grid grid-cols-1 md:grid-cols-12 gap-4">
        {/* Left Column: Live Invoicing Card */}
        <div className="md:col-span-7 space-y-3">
          <div className="rounded-lg border border-slate-200 bg-slate-50/70 p-4 dark:border-slate-800 dark:bg-slate-800/40">
            <div className="flex items-center justify-between">
              <div>
                <span className="text-[10px] font-bold uppercase tracking-wider text-blue-600">INVOICE GENERATOR</span>
                <h4 className="text-sm font-bold text-slate-900 dark:text-white">INV-2026-8842 · Acme Retail Hub</h4>
              </div>
              <span className="rounded bg-emerald-100 px-2 py-0.5 text-xs font-bold text-emerald-800 border border-emerald-300">
                PAID IN 12s
              </span>
            </div>

            <div className="mt-3 space-y-2 text-xs">
              <div className="flex justify-between border-b border-slate-200 pb-1.5 text-slate-600 dark:border-slate-700 dark:text-slate-400">
                <span>Enterprise SaaS License (Annual)</span>
                <span className="font-semibold text-slate-900 dark:text-white">₹72,000.00</span>
              </div>
              <div className="flex justify-between border-b border-slate-200 pb-1.5 text-slate-600 dark:border-slate-700 dark:text-slate-400">
                <span>Integrated AI Voice Telephony (10,000 min)</span>
                <span className="font-semibold text-slate-900 dark:text-white">₹18,500.00</span>
              </div>
              <div className="flex justify-between text-slate-500">
                <span>GST (18% Integrated IGST)</span>
                <span>₹16,290.00</span>
              </div>
              <div className="flex justify-between pt-1 font-bold text-sm text-blue-600">
                <span>Total Settled (Instant UPI QR)</span>
                <span>₹1,06,790.00</span>
              </div>
            </div>

            {/* Quick Speed Meter Pill */}
            <div className="mt-3 flex items-center justify-between rounded bg-white p-2 border border-blue-100 text-xs text-slate-700">
              <div className="flex items-center gap-1.5">
                <span className="flex h-5 w-5 items-center justify-center rounded bg-blue-600 text-[10px] font-bold text-white">⚡</span>
                <span className="font-medium">Generation to dispatch</span>
              </div>
              <span className="font-bold text-blue-600">1.4 seconds</span>
            </div>
          </div>

          {/* Real-time Business Pipeline & Velocity bar */}
          <div className="rounded-lg border border-slate-200 bg-white p-4 shadow-sm dark:border-slate-800 dark:bg-slate-900">
            <div className="flex items-center justify-between text-xs">
              <span className="font-semibold text-slate-700 dark:text-slate-300">Cash Flow Velocity Rate</span>
              <span className="font-bold text-emerald-600">+34.8% vs last month</span>
            </div>
            {/* Progress / Velocity track */}
            <div className="mt-2 h-2 w-full overflow-hidden rounded-full bg-slate-100 dark:bg-slate-800">
              <div className="h-full rounded-full bg-gradient-to-r from-blue-600 to-emerald-500" style={{ width: '84%' }} />
            </div>
            <div className="mt-2 flex justify-between text-[11px] text-slate-500">
              <span>Avg. Settlement: <strong className="text-slate-800 dark:text-slate-200">1.8 Days</strong> (was 24 days)</span>
              <span>Reconciled: <strong className="text-slate-800 dark:text-slate-200">99.4%</strong></span>
            </div>
          </div>
        </div>

        {/* Right Column: AI Telephony & WhatsApp Real-time Feed */}
        <div className="md:col-span-5 space-y-3">
          {/* AI Voice Call Card */}
          <div className="rounded-lg border border-blue-200 bg-blue-50/50 p-3.5 dark:border-blue-900/50 dark:bg-blue-950/20">
            <div className="flex items-center gap-2">
              <div className="flex h-7 w-7 items-center justify-center rounded-full bg-blue-600 text-white animate-pulse">
                <svg className="h-3.5 w-3.5 fill-current" viewBox="0 0 24 24">
                  <path d="M12 14c1.66 0 3-1.34 3-3V5c0-1.66-1.34-3-3-3S9 3.34 9 5v6c0 1.66 1.34 3 3 3z" />
                  <path d="M17 11c0 2.76-2.24 5-5 5s-5-2.24-5-5H5c0 3.53 2.61 6.43 6 6.92V21h2v-3.08c3.39-.49 6-3.39 6-6.92h-2z" />
                </svg>
              </div>
              <div className="flex-1">
                <div className="flex items-center justify-between">
                  <span className="text-[11px] font-bold text-blue-900 dark:text-blue-300">AI Voice Telephony Call</span>
                  <span className="text-[10px] font-mono text-blue-600 font-semibold">00:42</span>
                </div>
                <p className="text-[11px] text-blue-700 dark:text-blue-400 font-medium">Auto-Calling: Zenith Supplies</p>
              </div>
            </div>

            {/* Simulated Voice Waveform */}
            <div className="mt-2.5 flex items-center justify-center gap-1 h-6">
              {[4, 12, 20, 8, 24, 16, 28, 14, 22, 10, 18, 6, 20, 15, 8].map((h, i) => (
                <div
                  key={i}
                  className="w-1 bg-blue-600 rounded-full"
                  style={{ height: `${h}px` }}
                />
              ))}
            </div>

            <div className="mt-2 rounded bg-white p-2 text-[11px] text-slate-700 border border-blue-100 dark:border-slate-800 dark:bg-slate-900 dark:text-slate-300">
              <span className="font-semibold text-blue-600">AI:</span> "Hi Mr. Sharma, OlaiBooks detected your invoice #1042 was due today. Would you like me to send an instant UPI link to WhatsApp?"
            </div>
          </div>

          {/* WhatsApp Payment Message Mockup */}
          <div className="rounded-lg border border-emerald-200 bg-emerald-50/50 p-3.5 dark:border-emerald-900/50 dark:bg-emerald-950/20">
            <div className="flex items-center gap-2">
              <div className="flex h-7 w-7 items-center justify-center rounded-full bg-emerald-600 text-white">
                <svg className="h-4 w-4 fill-current" viewBox="0 0 24 24">
                  <path d="M12.04 2C6.58 2 2.13 6.45 2.13 11.91C2.13 13.66 2.59 15.36 3.45 16.86L2.05 22L7.3 20.62C8.75 21.41 10.38 21.83 12.04 21.83C17.5 21.83 21.95 17.38 21.95 11.92C21.95 6.46 17.5 2 12.04 2Z" />
                </svg>
              </div>
              <div>
                <span className="text-[11px] font-bold text-emerald-950 dark:text-emerald-300">WhatsApp Autonomous Bot</span>
                <p className="text-[10px] text-emerald-700 dark:text-emerald-400">Delivered · 1-Click Pay</p>
              </div>
            </div>

            <div className="mt-2 rounded bg-white p-2 text-[11px] border border-emerald-200 shadow-xs dark:bg-slate-900 dark:border-slate-800">
              <p className="font-medium text-slate-800 dark:text-slate-200">Invoice PDF & Payment Link</p>
              <p className="text-slate-500 text-[10px] mt-0.5">Amount: ₹18,500 | Due: Today</p>
              <div className="mt-2 inline-flex items-center gap-1 rounded bg-emerald-600 px-2 py-1 text-[10px] font-bold text-white shadow-xs">
                <span>Pay ₹18,500 via UPI</span>
                <span>→</span>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

// 2. Speed Comparison Graphic (Manual vs OlaiBooks)
export function SpeedComparisonGraphic({ className = 'w-full' }: { className?: string }) {
  return (
    <div className={`grid grid-cols-1 md:grid-cols-2 gap-6 ${className}`}>
      {/* Old Manual Way */}
      <div className="rounded-xl border border-rose-200 bg-rose-50/40 p-6 relative overflow-hidden">
        <div className="flex items-center justify-between">
          <span className="inline-flex items-center gap-1.5 rounded-full bg-rose-100 px-3 py-1 text-xs font-bold text-rose-800">
            ❌ The Old Manual Way
          </span>
          <span className="text-xs font-semibold text-rose-600 font-mono">Slow & Error-Prone</span>
        </div>

        <h3 className="mt-4 text-lg font-bold text-slate-900">Manual Paper &amp; Slow Spreadsheets</h3>
        <p className="text-sm text-slate-600 mt-1">Handwritten bill books, slow tallying, and risky unbacked PCs.</p>

        <div className="mt-5 space-y-3">
          <div className="flex items-center justify-between gap-2 text-xs text-slate-700 border-b border-rose-200/60 pb-2">
            <span>Billing 1 Customer</span>
            <span className="font-bold text-rose-700">2–3 minutes</span>
          </div>
          <div className="flex items-center justify-between gap-2 text-xs text-slate-700 border-b border-rose-200/60 pb-2">
            <span>When Internet Drops</span>
            <span className="font-bold text-rose-700">Cloud apps freeze</span>
          </div>
          <div className="flex items-center justify-between gap-2 text-xs text-slate-700 border-b border-rose-200/60 pb-2">
            <span>Backup &amp; Restore</span>
            <span className="font-bold text-rose-700">Lost if hard drive fails</span>
          </div>
          <div className="flex items-center justify-between gap-2 text-xs text-slate-700">
            <span>GST &amp; April 1 Reset</span>
            <span className="font-bold text-rose-700">Manual register recount</span>
          </div>
        </div>
      </div>

      {/* OlaiBooks Offline POS Way */}
      <div className="rounded-xl border border-blue-300 bg-gradient-to-br from-blue-50/80 via-white to-emerald-50/40 p-6 shadow-md relative overflow-hidden">
        <div className="flex items-center justify-between gap-2">
          <span className="inline-flex items-center gap-1.5 rounded-full bg-blue-600 px-3 py-1 text-xs font-bold text-white shadow-xs">
            ⚡ OlaiBooks Offline POS
          </span>
          <span className="text-xs font-bold text-blue-700 font-mono">Zero Counter Delay</span>
        </div>

        <h3 className="mt-4 text-lg font-bold text-slate-900">12-Second Billing — Anywhere</h3>
        <p className="text-sm text-slate-600 mt-1">Local encrypted speed with Setting Cloud compressed sync.</p>

        <div className="mt-5 space-y-3">
          <div className="flex items-center justify-between gap-2 text-xs text-slate-700 border-b border-blue-100 pb-2">
            <span>Billing 1 Customer</span>
            <span className="font-bold text-blue-700 bg-blue-100/80 px-2 py-0.5 rounded">~12 seconds (Thermal / A4)</span>
          </div>
          <div className="flex items-center justify-between gap-2 text-xs text-slate-700 border-b border-blue-100 pb-2">
            <span>When Internet Drops</span>
            <span className="font-bold text-emerald-700 bg-emerald-100/80 px-2 py-0.5 rounded">Keeps billing 100% offline</span>
          </div>
          <div className="flex items-center justify-between gap-2 text-xs text-slate-700 border-b border-blue-100 pb-2">
            <span>Backup &amp; Restore</span>
            <span className="font-bold text-blue-700 bg-blue-100/80 px-2 py-0.5 rounded">Gzip Setting Cloud + ZIP</span>
          </div>
          <div className="flex items-center justify-between gap-2 text-xs text-slate-700">
            <span>GST &amp; April 1 Reset</span>
            <span className="font-bold text-emerald-700 bg-emerald-100/80 px-2 py-0.5 rounded">Auto FY Reset &amp; CSVs</span>
          </div>
        </div>
      </div>
    </div>
  );
}

// 3. Interactive Invoicing Illustration
export function InvoiceIllustrationGraphic({ className = 'w-full h-auto' }: { className?: string }) {
  return (
    <svg viewBox="0 0 400 240" fill="none" xmlns="http://www.w3.org/2000/svg" className={className}>
      {/* Background card with gentle shadow */}
      <rect x="20" y="15" width="360" height="210" rx="8" fill="#FFFFFF" stroke="#CBD5E1" strokeWidth="1.5" />
      
      {/* Top Brand Bar */}
      <rect x="20" y="15" width="360" height="28" rx="8" fill="#0066FF" />
      <rect x="20" y="35" width="360" height="8" fill="#0066FF" />
      <circle cx="42" cy="29" r="4" fill="#FFFFFF" />
      <text x="54" y="33" fill="#FFFFFF" fontSize="12" fontWeight="bold" fontFamily="sans-serif">OlaiBooks Smart Invoice</text>
      <text x="310" y="32" fill="#BAE0FF" fontSize="9" fontWeight="600" fontFamily="sans-serif">GST COMPLIANT</text>

      {/* Invoice Meta */}
      <text x="40" y="65" fill="#0F172A" fontSize="12" fontWeight="bold" fontFamily="sans-serif">INV-2026-9041</text>
      <text x="40" y="78" fill="#64748B" fontSize="9" fontFamily="sans-serif">Billed to: Reliance Logistics Solutions</text>
      <text x="260" y="65" fill="#64748B" fontSize="9" fontFamily="sans-serif">Issue Date: 06 Nov 2026</text>
      <text x="260" y="78" fill="#DC2626" fontSize="9" fontWeight="bold" fontFamily="sans-serif">Due Date: Net 15 Days</text>

      {/* Table Header */}
      <rect x="40" y="90" width="320" height="18" rx="3" fill="#F1F5F9" />
      <text x="50" y="103" fill="#475569" fontSize="8" fontWeight="bold" fontFamily="sans-serif">ITEM DESCRIPTION</text>
      <text x="210" y="103" fill="#475569" fontSize="8" fontWeight="bold" fontFamily="sans-serif">QTY</text>
      <text x="250" y="103" fill="#475569" fontSize="8" fontWeight="bold" fontFamily="sans-serif">RATE</text>
      <text x="310" y="103" fill="#475569" fontSize="8" fontWeight="bold" fontFamily="sans-serif">AMOUNT</text>

      {/* Table Rows */}
      <text x="50" y="122" fill="#0F172A" fontSize="8" fontWeight="500" fontFamily="sans-serif">Cloud ERP Implementation Sprint</text>
      <text x="215" y="122" fill="#0F172A" fontSize="8" fontFamily="sans-serif">1</text>
      <text x="245" y="122" fill="#0F172A" fontSize="8" fontFamily="sans-serif">₹85,000</text>
      <text x="315" y="122" fill="#0F172A" fontSize="8" fontWeight="bold" fontFamily="sans-serif">₹85,000</text>

      <line x1="40" y1="130" x2="360" y2="130" stroke="#E2E8F0" strokeWidth="1" />

      <text x="50" y="142" fill="#0F172A" fontSize="8" fontWeight="500" fontFamily="sans-serif">AI Telephony & WhatsApp Gateway</text>
      <text x="215" y="142" fill="#0F172A" fontSize="8" fontFamily="sans-serif">1</text>
      <text x="245" y="142" fill="#0F172A" fontSize="8" fontFamily="sans-serif">₹15,000</text>
      <text x="315" y="142" fill="#0F172A" fontSize="8" fontWeight="bold" fontFamily="sans-serif">₹15,000</text>

      <line x1="40" y1="150" x2="360" y2="150" stroke="#CBD5E1" strokeWidth="1" />

      {/* Totals & QR Code */}
      <rect x="40" y="160" width="50" height="50" rx="4" fill="#F8FAFC" stroke="#CBD5E1" strokeWidth="1" />
      {/* QR Code pattern simulation */}
      <rect x="46" y="166" width="12" height="12" fill="#0F172A" />
      <rect x="72" y="166" width="12" height="12" fill="#0F172A" />
      <rect x="46" y="192" width="12" height="12" fill="#0F172A" />
      <rect x="62" y="178" width="6" height="6" fill="#0066FF" />
      <rect x="72" y="192" width="6" height="6" fill="#0F172A" />
      <text x="100" y="175" fill="#475569" fontSize="8" fontFamily="sans-serif">Scan with any UPI app</text>
      <text x="100" y="188" fill="#0066FF" fontSize="8" fontWeight="bold" fontFamily="sans-serif">GPay · PhonePe · Paytm</text>

      {/* Right Totals */}
      <text x="240" y="172" fill="#64748B" fontSize="9" fontFamily="sans-serif">Subtotal:</text>
      <text x="315" y="172" fill="#0F172A" fontSize="9" fontWeight="600" fontFamily="sans-serif">₹1,00,000</text>
      <text x="240" y="186" fill="#64748B" fontSize="9" fontFamily="sans-serif">IGST (18%):</text>
      <text x="315" y="186" fill="#0F172A" fontSize="9" fontWeight="600" fontFamily="sans-serif">₹18,000</text>

      <line x1="240" y1="192" x2="360" y2="192" stroke="#0066FF" strokeWidth="1.5" />
      <text x="240" y="206" fill="#0066FF" fontSize="11" fontWeight="bold" fontFamily="sans-serif">Total Due:</text>
      <text x="305" y="206" fill="#0066FF" fontSize="12" fontWeight="bold" fontFamily="sans-serif">₹1,18,000</text>

      {/* Floating Instant Paid Stamp */}
      <g transform="translate(160, 160) rotate(-10)">
        <rect x="0" y="0" width="70" height="24" rx="4" fill="#ECFDF5" stroke="#10B981" strokeWidth="1.5" strokeDasharray="3 2" />
        <text x="12" y="16" fill="#059669" fontSize="10" fontWeight="bold" fontFamily="sans-serif">✓ RECONCILED</text>
      </g>
    </svg>
  );
}

// 4. CRM & Sales Pipeline Illustration
export function CrmPipelineGraphic({ className = 'w-full h-auto' }: { className?: string }) {
  return (
    <svg viewBox="0 0 400 240" fill="none" xmlns="http://www.w3.org/2000/svg" className={className}>
      {/* Outer Window */}
      <rect x="15" y="15" width="370" height="210" rx="8" fill="#F8FAFC" stroke="#CBD5E1" strokeWidth="1.5" />
      
      {/* 3 Pipeline Stages */}
      {/* Column 1: Qualified Leads */}
      <rect x="25" y="30" width="110" height="185" rx="6" fill="#FFFFFF" stroke="#E2E8F0" strokeWidth="1" />
      <rect x="33" y="38" width="60" height="6" rx="2" fill="#64748B" />
      <text x="98" y="44" fill="#0F172A" fontSize="8" fontWeight="bold" fontFamily="sans-serif">3</text>
      {/* Deal Card 1 */}
      <rect x="33" y="52" width="94" height="42" rx="4" fill="#F8FAFC" stroke="#CBD5E1" strokeWidth="1" />
      <text x="40" y="66" fill="#0F172A" fontSize="8" fontWeight="bold" fontFamily="sans-serif">Titan Industries</text>
      <text x="40" y="78" fill="#0066FF" fontSize="8" fontWeight="bold" fontFamily="sans-serif">₹2,40,000</text>
      <circle cx="115" cy="74" r="5" fill="#EEF6FF" />
      {/* Deal Card 2 */}
      <rect x="33" y="100" width="94" height="42" rx="4" fill="#F8FAFC" stroke="#CBD5E1" strokeWidth="1" />
      <text x="40" y="114" fill="#0F172A" fontSize="8" fontWeight="bold" fontFamily="sans-serif">Metro Mart Ltd</text>
      <text x="40" y="126" fill="#0066FF" fontSize="8" fontWeight="bold" fontFamily="sans-serif">₹95,000</text>

      {/* Column 2: Proposal Sent (Active Highlight) */}
      <rect x="145" y="30" width="110" height="185" rx="6" fill="#EEF6FF" stroke="#91CAFF" strokeWidth="1.5" />
      <rect x="153" y="38" width="60" height="6" rx="2" fill="#0066FF" />
      <text x="218" y="44" fill="#0066FF" fontSize="8" fontWeight="bold" fontFamily="sans-serif">2</text>
      {/* Deal Card Active */}
      <rect x="153" y="52" width="94" height="52" rx="4" fill="#FFFFFF" stroke="#0066FF" strokeWidth="1.5" />
      <text x="160" y="66" fill="#0F172A" fontSize="8" fontWeight="bold" fontFamily="sans-serif">NexGen Logistics</text>
      <text x="160" y="78" fill="#059669" fontSize="9" fontWeight="bold" fontFamily="sans-serif">₹5,80,000</text>
      <rect x="160" y="86" width="65" height="10" rx="2" fill="#ECFDF5" />
      <text x="164" y="94" fill="#059669" fontSize="7" fontWeight="bold" fontFamily="sans-serif">AI Invoice Drafted</text>

      {/* Column 3: Won & Closed */}
      <rect x="265" y="30" width="110" height="185" rx="6" fill="#FFFFFF" stroke="#E2E8F0" strokeWidth="1" />
      <rect x="273" y="38" width="60" height="6" rx="2" fill="#059669" />
      <text x="338" y="44" fill="#059669" fontSize="8" fontWeight="bold" fontFamily="sans-serif">5</text>
      {/* Won Deal Card */}
      <rect x="273" y="52" width="94" height="42" rx="4" fill="#ECFDF5" stroke="#A7F3D0" strokeWidth="1" />
      <text x="280" y="66" fill="#0F172A" fontSize="8" fontWeight="bold" fontFamily="sans-serif">Apex Global</text>
      <text x="280" y="78" fill="#059669" fontSize="8" fontWeight="bold" fontFamily="sans-serif">₹12,40,000</text>
      <text x="280" y="87" fill="#10B981" fontSize="7" fontWeight="bold" fontFamily="sans-serif">✓ Paid & Reconciled</text>

      {/* Connecting Flow Arrow */}
      <path d="M 240 120 Q 255 120 265 120" stroke="#0066FF" strokeWidth="2" strokeDasharray="3 2" markerEnd="url(#arrow)" />
    </svg>
  );
}

// 5. AI Voice Telephony & WhatsApp Graphic
export function VoiceAndWhatsAppGraphic({ className = 'w-full h-auto' }: { className?: string }) {
  return (
    <svg viewBox="0 0 400 240" fill="none" xmlns="http://www.w3.org/2000/svg" className={className}>
      {/* Outer Canvas */}
      <rect x="15" y="15" width="370" height="210" rx="8" fill="#FFFFFF" stroke="#CBD5E1" strokeWidth="1.5" />

      {/* Left: AI Telephony Bot */}
      <rect x="30" y="30" width="160" height="180" rx="6" fill="#F8FAFC" stroke="#E2E8F0" strokeWidth="1" />
      <circle cx="60" cy="55" r="16" fill="#0066FF" />
      {/* Mic icon */}
      <path d="M 57 51 C 57 49 63 49 63 51 L 63 56 C 63 58 57 58 57 56 Z" fill="#FFFFFF" />
      <path d="M 54 54 C 54 60 66 60 66 54" stroke="#FFFFFF" strokeWidth="1.5" strokeLinecap="round" />
      <line x1="60" y1="60" x2="60" y2="64" stroke="#FFFFFF" strokeWidth="1.5" />
      <text x="85" y="52" fill="#0F172A" fontSize="9" fontWeight="bold" fontFamily="sans-serif">AI Voice Agent</text>
      <text x="85" y="64" fill="#059669" fontSize="8" fontWeight="bold" fontFamily="sans-serif">● Live Call Active</text>

      {/* Audio Wave Visualizer */}
      <rect x="40" y="80" width="140" height="30" rx="4" fill="#EEF6FF" />
      {[8, 16, 24, 12, 28, 14, 20, 10, 26, 18, 12, 22, 14, 8].map((h, i) => (
        <rect key={i} x={48 + i * 9} y={95 - h / 2} width="4" height={h} rx="2" fill="#0066FF" />
      ))}

      {/* Live Transcript Bubble */}
      <rect x="40" y="120" width="140" height="48" rx="4" fill="#FFFFFF" stroke="#CBD5E1" strokeWidth="1" />
      <text x="46" y="133" fill="#0066FF" fontSize="7" fontWeight="bold" fontFamily="sans-serif">Transcript (AI Agent):</text>
      <text x="46" y="145" fill="#475569" fontSize="7" fontFamily="sans-serif">"Payment of ₹45,000 confirmed.</text>
      <text x="46" y="156" fill="#475569" fontSize="7" fontFamily="sans-serif">Dispatching receipt to WhatsApp."</text>
      <rect x="40" y="176" width="140" height="22" rx="4" fill="#ECFDF5" />
      <text x="56" y="190" fill="#059669" fontSize="8" fontWeight="bold" fontFamily="sans-serif">✓ 100% Polite & Compliant</text>

      {/* Right: WhatsApp Message Phone Mockup */}
      <rect x="210" y="30" width="160" height="180" rx="6" fill="#25D366" fillOpacity="0.06" stroke="#25D366" strokeWidth="1.5" />
      <rect x="210" y="30" width="160" height="28" rx="6" fill="#075E54" />
      <rect x="210" y="50" width="160" height="8" fill="#075E54" />
      <circle cx="226" cy="44" r="8" fill="#FFFFFF" />
      <text x="240" y="47" fill="#FFFFFF" fontSize="9" fontWeight="bold" fontFamily="sans-serif">OlaiBooks WhatsApp Bot</text>

      {/* Message Bubble 1 */}
      <rect x="220" y="68" width="140" height="50" rx="4" fill="#FFFFFF" stroke="#E2E8F0" strokeWidth="1" />
      <text x="226" y="80" fill="#0F172A" fontSize="7" fontWeight="bold" fontFamily="sans-serif">Invoice #9042 Generated</text>
      <text x="226" y="91" fill="#64748B" fontSize="7" fontFamily="sans-serif">Total: ₹45,000.00</text>
      <rect x="226" y="98" width="128" height="14" rx="2" fill="#0066FF" />
      <text x="245" y="108" fill="#FFFFFF" fontSize="7" fontWeight="bold" fontFamily="sans-serif">Pay Instantly via UPI</text>

      {/* Message Bubble 2 (User Reply) */}
      <rect x="240" y="126" width="120" height="26" rx="4" fill="#DCF8C6" stroke="#C5E1A5" strokeWidth="1" />
      <text x="246" y="137" fill="#0F172A" fontSize="7" fontFamily="sans-serif">Paid! Sent ref #UPI9981</text>
      <text x="340" y="146" fill="#0066FF" fontSize="7" fontWeight="bold" fontFamily="sans-serif">✓✓</text>

      {/* Message Bubble 3 (Bot Receipt) */}
      <rect x="220" y="158" width="140" height="42" rx="4" fill="#FFFFFF" stroke="#E2E8F0" strokeWidth="1" />
      <text x="226" y="170" fill="#059669" fontSize="7" fontWeight="bold" fontFamily="sans-serif">✓ Payment Confirmed!</text>
      <text x="226" y="181" fill="#64748B" fontSize="7" fontFamily="sans-serif">Receipt & GSTR input PDF sent.</text>
      <text x="226" y="192" fill="#0066FF" fontSize="7" fontWeight="bold" fontFamily="sans-serif">Zero human follow-up needed.</text>
    </svg>
  );
}

// 6. Visual Automations Flow Graphic
export function AutomationFlowGraphic({ className = 'w-full h-auto' }: { className?: string }) {
  return (
    <svg viewBox="0 0 400 240" fill="none" xmlns="http://www.w3.org/2000/svg" className={className}>
      <rect x="15" y="15" width="370" height="210" rx="8" fill="#0F172A" stroke="#334155" strokeWidth="1.5" />
      
      {/* Node 1: Trigger */}
      <rect x="35" y="90" width="85" height="60" rx="6" fill="#1E293B" stroke="#0066FF" strokeWidth="1.5" />
      <circle cx="50" cy="105" r="5" fill="#0066FF" />
      <text x="60" y="108" fill="#FFFFFF" fontSize="8" fontWeight="bold" fontFamily="sans-serif">TRIGGER</text>
      <text x="42" y="125" fill="#94A3B8" fontSize="7" fontFamily="sans-serif">New Order Placed</text>
      <text x="42" y="136" fill="#38BDF8" fontSize="7" fontWeight="bold" fontFamily="sans-serif">Shopify / Webhook</text>

      {/* Connecting Wire 1 */}
      <line x1="120" y1="120" x2="160" y2="120" stroke="#0066FF" strokeWidth="2" strokeDasharray="3 2" />
      <circle cx="140" cy="120" r="3" fill="#38BDF8" />

      {/* Node 2: AI Action */}
      <rect x="160" y="90" width="85" height="60" rx="6" fill="#1E293B" stroke="#10B981" strokeWidth="1.5" />
      <circle cx="175" cy="105" r="5" fill="#10B981" />
      <text x="185" y="108" fill="#FFFFFF" fontSize="8" fontWeight="bold" fontFamily="sans-serif">AI ACTION</text>
      <text x="167" y="125" fill="#94A3B8" fontSize="7" fontFamily="sans-serif">Create GST Invoice</text>
      <text x="167" y="136" fill="#4ADE80" fontSize="7" fontWeight="bold" fontFamily="sans-serif">Calculate 18% Tax</text>

      {/* Connecting Wire 2 Split */}
      <path d="M 245 120 L 265 120 L 265 70 L 285 70" stroke="#10B981" strokeWidth="2" strokeDasharray="3 2" />
      <path d="M 245 120 L 265 120 L 265 170 L 285 170" stroke="#10B981" strokeWidth="2" strokeDasharray="3 2" />

      {/* Node 3A: WhatsApp Delivery */}
      <rect x="285" y="45" width="85" height="50" rx="6" fill="#1E293B" stroke="#25D366" strokeWidth="1.5" />
      <text x="295" y="62" fill="#25D366" fontSize="8" fontWeight="bold" fontFamily="sans-serif">ACTION A</text>
      <text x="295" y="75" fill="#FFFFFF" fontSize="7" fontFamily="sans-serif">WhatsApp UPI PDF</text>
      <text x="295" y="85" fill="#94A3B8" fontSize="6" fontFamily="sans-serif">Delivered in 0.8s</text>

      {/* Node 3B: CRM Deal Update */}
      <rect x="285" y="145" width="85" height="50" rx="6" fill="#1E293B" stroke="#F59E0B" strokeWidth="1.5" />
      <text x="295" y="162" fill="#F59E0B" fontSize="8" fontWeight="bold" fontFamily="sans-serif">ACTION B</text>
      <text x="295" y="175" fill="#FFFFFF" fontSize="7" fontFamily="sans-serif">Move Deal to WON</text>
      <text x="295" y="185" fill="#94A3B8" fontSize="6" fontFamily="sans-serif">Ledger Synced</text>

      {/* Bottom Status Banner */}
      <text x="35" y="200" fill="#94A3B8" fontSize="8" fontFamily="sans-serif">Status: 100% Fully Automated · Zero Manual Intervention Needed</text>
    </svg>
  );
}

// 7. Redesigned Responsive Multi-Device Offline POS Showcase (Zero overlap on all screens)
export function OfflinePosAppAnimatedShowcase({ className = '' }: { className?: string }) {
  return (
    <div
      className={`relative overflow-hidden rounded-3xl border border-blue-200/80 bg-gradient-to-br from-blue-50/90 via-white to-emerald-50/70 p-4 sm:p-6 shadow-xl dark:border-slate-800 dark:from-slate-900 dark:via-slate-900 dark:to-slate-950 ${className}`}
    >
      {/* Subtle Ambient Orbs */}
      <div className="pointer-events-none -top-12 -left-12 absolute h-40 w-40 rounded-full bg-blue-200/40 blur-2xl dark:bg-blue-900/20" />
      <div className="pointer-events-none -bottom-12 -right-12 absolute h-44 w-44 rounded-full bg-emerald-200/40 blur-2xl dark:bg-emerald-900/20" />

      {/* Top Sync Architecture Pill + Moving Connection Beam */}
      <div className="relative mx-auto mb-3 flex w-fit max-w-full items-center gap-2.5 overflow-hidden rounded-full border border-blue-200 bg-white/95 px-3.5 py-2 shadow-sm dark:border-slate-700 dark:bg-slate-800">
        <div className="ob-shimmer-sweep pointer-events-none absolute inset-y-0 left-0 w-20 bg-gradient-to-r from-transparent via-blue-200/35 to-transparent" />
        <span className="relative flex h-2.5 w-2.5 flex-shrink-0">
          <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-emerald-400 opacity-75" />
          <span className="relative inline-flex h-2.5 w-2.5 rounded-full bg-emerald-500" />
        </span>
        <div className="min-w-0">
          <p className="truncate text-[10px] sm:text-[11px] font-extrabold tracking-wide text-slate-900 dark:text-white">
            OFFLINE DEVICE VAULT · SETTING CLOUD SYNC
          </p>
          <p className="truncate text-[10px] font-semibold text-emerald-700 dark:text-emerald-400">
            Zero data loss · Gzip compressed (~77% less bandwidth)
          </p>
        </div>
      </div>

      {/* Animated Sync Flow Connectors */}
      <div className="relative mx-auto mb-3 hidden sm:grid max-w-sm grid-cols-2 gap-6 px-6">
        <div className="relative h-1.5 overflow-hidden rounded-full bg-blue-100 dark:bg-slate-800">
          <div className="ob-flow-beam h-full w-14 rounded-full bg-gradient-to-r from-transparent via-blue-600 to-transparent" />
        </div>
        <div className="relative h-1.5 overflow-hidden rounded-full bg-emerald-100 dark:bg-slate-800">
          <div className="ob-flow-beam h-full w-14 rounded-full bg-gradient-to-r from-transparent via-emerald-500 to-transparent" style={{ animationDelay: '0.8s' }} />
        </div>
      </div>

      {/* Multi-Device Grid: Desktop (left) + Android Phone (right) */}
      <div className="relative grid grid-cols-1 gap-4 sm:grid-cols-12 items-stretch">
        {/* Desktop Counter Window */}
        <div className="ob-pos-float sm:col-span-8 flex flex-col justify-between rounded-2xl border-2 border-slate-900 bg-white shadow-lg overflow-hidden dark:border-slate-700 dark:bg-slate-900">
          {/* Window Title Bar */}
          <div className="flex items-center justify-between gap-2 bg-slate-900 px-3 py-2 text-white">
            <div className="flex items-center gap-1.5 min-w-0">
              <span className="h-2.5 w-2.5 rounded-full bg-rose-400 flex-shrink-0" />
              <span className="h-2.5 w-2.5 rounded-full bg-amber-400 flex-shrink-0" />
              <span className="h-2.5 w-2.5 rounded-full bg-emerald-400 flex-shrink-0" />
              <span className="ml-1.5 truncate text-[11px] font-bold">OlaiBooks POS · Offline Counter</span>
            </div>
            <span className="inline-flex flex-shrink-0 items-center gap-1 rounded-full bg-emerald-600 px-2 py-0.5 text-[9px] font-extrabold uppercase tracking-wide text-white whitespace-nowrap">
              <span className="h-1.5 w-1.5 rounded-full bg-white" />
              Offline Ready
            </span>
          </div>

          {/* Desktop Interior Split */}
          <div className="grid grid-cols-1 gap-3 p-3 sm:grid-cols-12">
            {/* Fast Billing Grid */}
            <div className="sm:col-span-7 rounded-xl border border-slate-200 bg-slate-50/80 p-2.5 dark:border-slate-800 dark:bg-slate-800/40">
              <div className="mb-2 flex items-center justify-between">
                <span className="text-[9px] font-extrabold uppercase tracking-wider text-slate-500">FAST BILLING GRID</span>
                <span className="text-[9px] font-bold text-blue-600">Bakery / Retail</span>
              </div>
              <div className="grid grid-cols-2 gap-2">
                <div className="ob-pos-card-pop relative rounded-lg border-2 border-blue-600 bg-blue-50/80 p-2 dark:bg-blue-950/40">
                  <span className="absolute -top-1.5 -right-1.5 grid h-4 w-4 place-items-center rounded-full bg-blue-600 text-[9px] font-extrabold text-white">
                    2
                  </span>
                  <p className="truncate text-[10px] font-bold text-slate-900 dark:text-white">Masala Dosa</p>
                  <p className="text-[11px] font-extrabold text-blue-600">₹90.00</p>
                  <p className="text-[9px] text-slate-500">HSN 9963</p>
                </div>
                <div className="rounded-lg border border-slate-200 bg-white p-2 dark:border-slate-700 dark:bg-slate-900">
                  <p className="truncate text-[10px] font-bold text-slate-900 dark:text-white">Filter Coffee</p>
                  <p className="text-[11px] font-extrabold text-slate-900 dark:text-white">₹40.00</p>
                  <p className="text-[9px] text-slate-500">48 pcs left</p>
                </div>
                <div className="rounded-lg border border-slate-200 bg-white p-2 dark:border-slate-700 dark:bg-slate-900">
                  <p className="truncate text-[10px] font-bold text-slate-900 dark:text-white">Truffle Cake</p>
                  <p className="text-[11px] font-extrabold text-slate-900 dark:text-white">₹650.00</p>
                  <p className="text-[9px] text-slate-500">Preorder</p>
                </div>
                <div className="rounded-lg border border-slate-200 bg-white p-2 dark:border-slate-700 dark:bg-slate-900">
                  <p className="truncate text-[10px] font-bold text-slate-900 dark:text-white">Custom Fit</p>
                  <p className="text-[11px] font-extrabold text-indigo-600">₹950.00</p>
                  <p className="text-[9px] text-slate-500">Boutique</p>
                </div>
              </div>
            </div>

            {/* Current Bill Summary (cleanly spaced, zero overlap) */}
            <div className="sm:col-span-5 flex flex-col justify-between rounded-xl border border-slate-200 bg-white p-2.5 dark:border-slate-700 dark:bg-slate-950">
              <div>
                <div className="border-b border-slate-100 pb-1.5 text-[9px] font-extrabold uppercase tracking-wider text-slate-700 dark:border-slate-800 dark:text-slate-300">
                  CURRENT BILL
                </div>
                <div className="mt-2 space-y-1 text-[10px]">
                  <div className="flex justify-between gap-1 text-slate-700 dark:text-slate-300">
                    <span className="truncate">Masala Dosa ×2</span>
                    <span className="font-bold tabular-nums">₹180</span>
                  </div>
                  <div className="flex justify-between gap-1 text-slate-700 dark:text-slate-300">
                    <span className="truncate">Filter Coffee ×2</span>
                    <span className="font-bold tabular-nums">₹80</span>
                  </div>
                  <div className="flex justify-between gap-1 text-slate-500">
                    <span>GST (5%)</span>
                    <span className="font-semibold tabular-nums">₹13</span>
                  </div>
                </div>
              </div>

              <div className="mt-2.5 space-y-1.5">
                <div className="grid grid-cols-2 gap-1.5">
                  <span className="rounded-md border border-amber-300 bg-amber-50 py-1 text-center text-[9px] font-extrabold text-amber-800">
                    HOLD
                  </span>
                  <span className="rounded-md border border-slate-200 bg-slate-100 py-1 text-center text-[9px] font-extrabold text-slate-700">
                    KOT
                  </span>
                </div>
                <div className="rounded-lg bg-gradient-to-r from-blue-600 to-blue-700 py-1.5 text-center text-[10px] font-extrabold text-white shadow-sm">
                  SAVE &amp; BILL ₹273
                </div>
                <div className="flex items-center justify-between rounded-md bg-emerald-50 px-2 py-1 text-[9px] font-bold text-emerald-700 border border-emerald-200">
                  <span>✓ Saved offline</span>
                  <span className="rounded bg-emerald-600 px-1.5 py-0.5 text-[8px] font-extrabold text-white">PAID</span>
                </div>
              </div>
            </div>
          </div>
        </div>

        {/* Mobile POS Phone Frame */}
        <div className="ob-pos-float-delay sm:col-span-4 mx-auto w-full max-w-[210px] sm:max-w-none flex flex-col justify-between rounded-[22px] border-[3px] border-slate-900 bg-white p-2 shadow-lg dark:border-slate-700 dark:bg-slate-900">
          <div>
            <div className="mx-auto mb-1.5 h-1.5 w-10 rounded-full bg-slate-300 dark:bg-slate-700" />
            <div className="rounded-xl bg-blue-600 px-2.5 py-2 text-white">
              <p className="text-[10px] font-extrabold tracking-tight">OlaiBooks Mobile POS</p>
              <p className="text-[9px] text-blue-100">Android APK · Touch Ready</p>
            </div>

            <div className="mt-2 grid grid-cols-3 gap-1 text-center text-[9px] font-bold">
              <span className="rounded-full bg-blue-600 py-0.5 text-white">Bill</span>
              <span className="rounded-full bg-blue-50 py-0.5 text-blue-700">Orders</span>
              <span className="rounded-full bg-blue-50 py-0.5 text-blue-700">Stock</span>
            </div>

            <div className="mt-2 rounded-xl border border-slate-200 bg-slate-50 p-2.5 dark:border-slate-700 dark:bg-slate-800/60">
              <p className="text-[9px] font-extrabold text-slate-700 dark:text-slate-200">OB-26/0418</p>
              <p className="text-[9px] text-slate-500">3 items · Cash / UPI</p>
              <p className="mt-1 text-sm font-black text-blue-600 tabular-nums">₹1,240.00</p>
              <div className="mt-2 grid grid-cols-2 gap-1 text-center text-[9px] font-bold">
                <span className="rounded bg-blue-600 py-1 text-white">PDF Bill</span>
                <span className="rounded bg-emerald-100 py-1 text-emerald-800">UPI QR</span>
              </div>
            </div>
          </div>

          <div className="mt-2 rounded-xl bg-emerald-600 py-2 text-center text-[10px] font-extrabold text-white shadow-sm">
            Bill &amp; Print →
          </div>
        </div>
      </div>

      {/* Bottom Supported Platforms Strip */}
      <div className="relative mt-4 flex flex-wrap items-center justify-center gap-x-3 gap-y-1 rounded-full border border-slate-200 bg-white/95 px-4 py-1.5 text-[10px] sm:text-[11px] font-bold text-slate-700 shadow-2xs dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200">
        <span>Windows (.EXE)</span>
        <span className="text-slate-300">·</span>
        <span>Android (.APK)</span>
        <span className="text-slate-300">·</span>
        <span>macOS (.DMG)</span>
        <span className="text-slate-300">·</span>
        <span>Web Offline POS</span>
      </div>
    </div>
  );
}

// 8. Animated AI Voice Agent App Showcase (Separate LiveKit WebRTC + Sarvam Telephony Companion App)
export function VoiceAgentAppAnimatedShowcase({ className = 'w-full h-auto' }: { className?: string }) {
  const waveHeights = [14, 28, 42, 22, 48, 32, 52, 26, 44, 18, 36, 24, 46, 20, 30];
  return (
    <div className={`relative select-none ${className}`}>
      <svg viewBox="0 0 560 390" fill="none" xmlns="http://www.w3.org/2000/svg" className="w-full h-auto drop-shadow-xl">
        <defs>
          <linearGradient id="obVoiceBg" x1="0" y1="0" x2="1" y2="1">
            <stop offset="0%" stopColor="#0F172A" />
            <stop offset="55%" stopColor="#1E1B4B" />
            <stop offset="100%" stopColor="#0F172A" />
          </linearGradient>
          <linearGradient id="obVoiceAccent" x1="0" y1="0" x2="1" y2="1">
            <stop offset="0%" stopColor="#38BDF8" />
            <stop offset="100%" stopColor="#6366F1" />
          </linearGradient>
        </defs>

        {/* Dark Studio Backdrop */}
        <rect x="8" y="12" width="544" height="366" rx="28" fill="url(#obVoiceBg)" stroke="#334155" strokeWidth="1.5" />
        <circle cx="110" cy="95" r="72" fill="#3B82F6" opacity="0.14" />
        <circle cx="445" cy="290" r="82" fill="#6366F1" opacity="0.18" />

        {/* Left Mobile Phone: Dedicated AI Voice Agent App */}
        <g>
          <rect x="44" y="34" width="214" height="322" rx="28" fill="#020617" stroke="#475569" strokeWidth="2.5" />
          <rect x="54" y="46" width="194" height="298" rx="20" fill="#0F172A" />
          <rect x="116" y="54" width="70" height="6" rx="3" fill="#334155" />

          {/* Active Call Header */}
          <rect x="66" y="72" width="170" height="26" rx="13" fill="#1E293B" stroke="#334155" />
          <circle cx="81" cy="85" r="4.5" fill="#10B981" />
          <text x="92" y="88" fill="#E2E8F0" fontSize="8.5" fontWeight="700" fontFamily="sans-serif">LIVEKIT VOICE CALL · 00:34</text>

          {/* Pulsing AI Caller Avatar */}
          <circle cx="151" cy="146" r="34" stroke="#38BDF8" strokeWidth="2" className="ob-voice-ring" />
          <circle cx="151" cy="146" r="28" fill="url(#obVoiceAccent)" />
          <path d="M151 134a6 6 0 0 0-6 6v10a6 6 0 0 0 12 0v-10a6 6 0 0 0-6-6Zm-10 15a1 1 0 1 0-2 0 12 12 0 0 0 11 11.95V165h-4a1 1 0 1 0 0 2h10a1 1 0 1 0 0-2h-4v-4.05A12 12 0 0 0 163 149a1 1 0 1 0-2 0 10 10 0 0 1-20 0Z" fill="#FFFFFF" />

          <text x="151" y="196" fill="#FFFFFF" fontSize="11.5" fontWeight="800" textAnchor="middle" fontFamily="sans-serif">AI Payment Assistant</text>
          <text x="151" y="210" fill="#94A3B8" fontSize="8.5" textAnchor="middle" fontFamily="sans-serif">Calling: Priya Raman · INV-1042</text>

          {/* Animated Voice Waveform Equalizer */}
          <g>
            {waveHeights.map((h, i) => (
              <rect
                key={i}
                x={82 + i * 9.5}
                y={246 - h / 2}
                width="5"
                height={h}
                rx="2.5"
                fill={i % 2 === 0 ? '#38BDF8' : '#818CF8'}
                className="ob-voice-bar"
                style={{ animationDelay: `${(i % 6) * 140}ms` }}
              />
            ))}
          </g>

          {/* Call Controls (Mute / Speaker / Hangup) */}
          <circle cx="96" cy="308" r="16" fill="#1E293B" stroke="#334155" />
          <text x="96" y="311" fill="#CBD5E1" fontSize="7.5" fontWeight="700" textAnchor="middle" fontFamily="sans-serif">MUTE</text>
          <circle cx="151" cy="308" r="18" fill="#EF4444" />
          <rect x="143" y="306" width="16" height="4" rx="2" fill="#FFFFFF" />
          <circle cx="206" cy="308" r="16" fill="#1E293B" stroke="#334155" />
          <text x="206" y="311" fill="#CBD5E1" fontSize="7.5" fontWeight="700" textAnchor="middle" fontFamily="sans-serif">SPKR</text>
        </g>

        {/* Animated Dashed Flow to Right Cards */}
        <path d="M 258 148 L 296 112" stroke="#38BDF8" strokeWidth="2.5" strokeLinecap="round" className="ob-pos-sync-dash" />
        <path d="M 258 214 L 296 214" stroke="#34D399" strokeWidth="2.5" strokeLinecap="round" className="ob-pos-sync-dash" />
        <path d="M 258 272 L 296 306" stroke="#818CF8" strokeWidth="2.5" strokeLinecap="round" className="ob-pos-sync-dash" />

        {/* Right Floating Card 1: Real-Time Speech Transcript */}
        <g className="ob-pos-float">
          <rect x="294" y="48" width="232" height="92" rx="14" fill="#1E293B" stroke="#38BDF8" strokeWidth="1.5" />
          <text x="310" y="69" fill="#38BDF8" fontSize="8.5" fontWeight="800" fontFamily="sans-serif">SARVAM MULTILINGUAL VOICE AI</text>
          <text x="310" y="87" fill="#F8FAFC" fontSize="9.5" fontWeight="600" fontFamily="sans-serif">“Hello Priya, invoice INV-1042 for</text>
          <text x="310" y="101" fill="#F8FAFC" fontSize="9.5" fontWeight="600" fontFamily="sans-serif">₹4,850 is due today. Shall I text the</text>
          <text x="310" y="115" fill="#F8FAFC" fontSize="9.5" fontWeight="600" fontFamily="sans-serif">UPI payment link on WhatsApp?”</text>
          <text x="310" y="130" fill="#94A3B8" fontSize="7.5" fontFamily="sans-serif">en-IN / Tamil / Hindi · Barge-in ready</text>
        </g>

        {/* Right Floating Card 2: Tool Action (WhatsApp Payment Link) */}
        <g className="ob-pos-float-delay">
          <rect x="294" y="158" width="232" height="84" rx="14" fill="#064E3B" stroke="#10B981" strokeWidth="1.5" />
          <circle cx="316" cy="182" r="10" fill="#10B981" />
          <path d="m312 182 3 3 6-6" stroke="#FFFFFF" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" />
          <text x="334" y="180" fill="#ECFDF5" fontSize="9.5" fontWeight="800" fontFamily="sans-serif">WhatsApp UPI Link Sent</text>
          <text x="334" y="193" fill="#A7F3D0" fontSize="8" fontFamily="sans-serif">Triggered live by AI tool during call</text>
          <rect x="310" y="206" width="200" height="24" rx="7" fill="#022C22" />
          <text x="320" y="221" fill="#6EE7B7" fontSize="8.5" fontWeight="700" fontFamily="sans-serif">Outcome: PROMISE_TO_PAY · Logged in CRM</text>
        </g>

        {/* Right Floating Card 3: Consent & DNC Guardrails */}
        <g>
          <rect x="294" y="260" width="232" height="86" rx="14" fill="#1E293B" stroke="#475569" strokeWidth="1.5" />
          <text x="310" y="281" fill="#A5B4FC" fontSize="8.5" fontWeight="800" fontFamily="sans-serif">COMPLIANCE &amp; CALL CONTROLS</text>
          <rect x="310" y="292" width="96" height="20" rx="6" fill="#312E81" />
          <text x="358" y="305" fill="#E0E7FF" fontSize="8" fontWeight="700" textAnchor="middle" fontFamily="sans-serif">✓ Opt-in Verified</text>
          <rect x="414" y="292" width="96" height="20" rx="6" fill="#312E81" />
          <text x="462" y="305" fill="#E0E7FF" fontSize="8" fontWeight="700" textAnchor="middle" fontFamily="sans-serif">✓ DNC Protected</text>
          <text x="310" y="331" fill="#94A3B8" fontSize="8" fontFamily="sans-serif">Separate companion app for AI voice calls</text>
        </g>
      </svg>
    </div>
  );
}

// 7. Four Interactive Tour Card Graphics (zero external PNG assets, crisp animated SVG)
export function TourCardIllustration({ cardId }: { cardId: string }) {
  if (cardId === 'invoicing') {
    return (
      <svg viewBox="0 0 360 220" className="relative z-10 w-full max-w-[320px] h-52 sm:h-56 drop-shadow-md" fill="none" role="img" aria-label="Indian GST Tax Invoice with Paid Verification Stamp">
        <rect x="28" y="14" width="230" height="192" rx="14" fill="#FFFFFF" stroke="#BFDBFE" strokeWidth="1.5" />
        <rect x="44" y="28" width="108" height="10" rx="5" fill="#1E293B" />
        <rect x="44" y="44" width="76" height="6" rx="3" fill="#94A3B8" />
        <line x1="44" y1="62" x2="242" y2="62" stroke="#E2E8F0" strokeWidth="1.2" />
        <rect x="44" y="74" width="118" height="7" rx="3.5" fill="#475569" />
        <rect x="194" y="74" width="48" height="7" rx="3.5" fill="#0F172A" />
        <rect x="44" y="92" width="96" height="7" rx="3.5" fill="#64748B" />
        <rect x="194" y="92" width="48" height="7" rx="3.5" fill="#0F172A" />
        <rect x="44" y="110" width="84" height="6" rx="3" fill="#94A3B8" />
        <rect x="194" y="110" width="48" height="6" rx="3" fill="#64748B" />
        <line x1="44" y1="128" x2="242" y2="128" stroke="#E2E8F0" strokeWidth="1.2" strokeDasharray="4 3" />
        <text x="44" y="150" fill="#64748B" fontSize="9.5" fontWeight="700" fontFamily="sans-serif">TOTAL AMOUNT</text>
        <text x="44" y="172" fill="#0066FF" fontSize="20" fontWeight="900" fontFamily="sans-serif">₹1,480.00</text>
        <text x="44" y="188" fill="#10B981" fontSize="8.5" fontWeight="700" fontFamily="sans-serif">CGST + SGST Included · INV-1082</text>

        <g className="ob-pos-float">
          <rect x="234" y="28" width="98" height="104" rx="12" fill="#EFF6FF" stroke="#3B82F6" strokeWidth="1.5" />
          <rect x="255" y="42" width="56" height="56" rx="6" fill="#FFFFFF" stroke="#CBD5E1" />
          <rect x="263" y="50" width="14" height="14" rx="2" fill="#0F172A" />
          <rect x="289" y="50" width="14" height="14" rx="2" fill="#0F172A" />
          <rect x="263" y="76" width="14" height="14" rx="2" fill="#0F172A" />
          <rect x="282" y="69" width="8" height="8" rx="1.5" fill="#0066FF" />
          <rect x="291" y="79" width="12" height="11" rx="2" fill="#0066FF" />
          <text x="283" y="116" fill="#1D4ED8" fontSize="9.5" fontWeight="800" textAnchor="middle" fontFamily="sans-serif">SCAN UPI QR</text>
        </g>

        <g transform="rotate(-8 265 168)" className="ob-pos-float-delay">
          <rect x="210" y="144" width="118" height="44" rx="10" fill="#ECFDF5" stroke="#10B981" strokeWidth="2.5" />
          <circle cx="232" cy="166" r="10" fill="#10B981" />
          <path d="m227 166 3.5 3.5 6.5-6.5" stroke="#FFFFFF" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" />
          <text x="249" y="170" fill="#047857" fontSize="14" fontWeight="900" fontFamily="sans-serif">PAID</text>
        </g>
      </svg>
    );
  }

  if (cardId === 'copilot') {
    return (
      <svg viewBox="0 0 360 220" className="relative z-10 w-full max-w-[320px] h-52 sm:h-56 drop-shadow-md" fill="none" role="img" aria-label="OlaiBooks Custom Business Store Presets">
        <rect x="22" y="18" width="316" height="184" rx="14" fill="#FFFFFF" stroke="#A7F3D0" strokeWidth="1.5" />
        <rect x="38" y="34" width="148" height="10" rx="5" fill="#065F46" />
        <text x="38" y="60" fill="#64748B" fontSize="9" fontWeight="700" fontFamily="sans-serif">STORE PRESET CUSTOMIZER</text>

        <g className="ob-pos-float">
          <rect x="38" y="72" width="134" height="52" rx="10" fill="#ECFDF5" stroke="#10B981" strokeWidth="1.5" />
          <circle cx="58" cy="98" r="10" fill="#10B981" />
          <text x="58" y="102" fill="#FFFFFF" fontSize="10" fontWeight="900" textAnchor="middle" fontFamily="sans-serif">B</text>
          <text x="76" y="94" fill="#064E3B" fontSize="10.5" fontWeight="800" fontFamily="sans-serif">Bakery &amp; Cakes</text>
          <text x="76" y="110" fill="#047857" fontSize="8.5" fontWeight="600" fontFamily="sans-serif">KOT · Preorders ON</text>
        </g>

        <g className="ob-pos-float-delay">
          <rect x="188" y="72" width="134" height="52" rx="10" fill="#EFF6FF" stroke="#3B82F6" strokeWidth="1.5" />
          <circle cx="208" cy="98" r="10" fill="#0066FF" />
          <text x="208" y="102" fill="#FFFFFF" fontSize="10" fontWeight="900" textAnchor="middle" fontFamily="sans-serif">Q</text>
          <text x="226" y="94" fill="#1E3A8A" fontSize="10.5" fontWeight="800" fontFamily="sans-serif">Boutique Studio</text>
          <text x="226" y="110" fill="#1D4ED8" fontSize="8.5" fontWeight="600" fontFamily="sans-serif">Trial Date · Fittings</text>
        </g>

        <rect x="38" y="138" width="284" height="48" rx="10" fill="#F8FAFC" stroke="#E2E8F0" />
        <text x="52" y="157" fill="#334155" fontSize="9.5" fontWeight="800" fontFamily="sans-serif">Active Modules Controlled via Admin</text>
        <rect x="52" y="165" width="54" height="14" rx="7" fill="#10B981" />
        <text x="79" y="175" fill="#FFFFFF" fontSize="7.5" fontWeight="800" textAnchor="middle" fontFamily="sans-serif">Billing ON</text>
        <rect x="112" y="165" width="66" height="14" rx="7" fill="#0066FF" />
        <text x="145" y="175" fill="#FFFFFF" fontSize="7.5" fontWeight="800" textAnchor="middle" fontFamily="sans-serif">Web Orders ON</text>
        <rect x="184" y="165" width="58" height="14" rx="7" fill="#6366F1" />
        <text x="213" y="175" fill="#FFFFFF" fontSize="7.5" fontWeight="800" textAnchor="middle" fontFamily="sans-serif">Stock ON</text>
        <rect x="248" y="165" width="60" height="14" rx="7" fill="#E2E8F0" />
        <text x="278" y="175" fill="#64748B" fontSize="7.5" fontWeight="700" textAnchor="middle" fontFamily="sans-serif">Tables OFF</text>
      </svg>
    );
  }

  if (cardId === 'audit') {
    return (
      <svg viewBox="0 0 360 220" className="relative z-10 w-full max-w-[320px] h-52 sm:h-56 drop-shadow-md" fill="none" role="img" aria-label="Balance Sheet and Financial Audit Clipboard">
        <rect x="36" y="20" width="212" height="184" rx="14" fill="#FFFFFF" stroke="#FCD34D" strokeWidth="1.5" />
        <rect x="108" y="10" width="68" height="18" rx="6" fill="#F59E0B" />
        <text x="142" y="22" fill="#FFFFFF" fontSize="8.5" fontWeight="900" textAnchor="middle" fontFamily="sans-serif">GSTR AUDIT</text>
        <text x="54" y="48" fill="#0F172A" fontSize="11.5" fontWeight="900" fontFamily="sans-serif">Rule 46 Tax Register</text>
        <text x="54" y="63" fill="#64748B" fontSize="8.5" fontFamily="sans-serif">Tamper-evident hash chain verified</text>

        {[
          { y: 80, label: 'CGST @ 2.5%', val: '₹12,450' },
          { y: 108, label: 'SGST @ 2.5%', val: '₹12,450' },
          { y: 136, label: 'IGST Exports', val: '₹8,190' },
        ].map((row) => (
          <g key={row.label}>
            <rect x="52" y={row.y} width="180" height="22" rx="6" fill="#FFFBEB" stroke="#FDE68A" />
            <circle cx="66" cy={row.y + 11} r="5" fill="#10B981" />
            <text x="78" y={row.y + 14} fill="#334155" fontSize="9" fontWeight="700" fontFamily="sans-serif">{row.label}</text>
            <text x="222" y={row.y + 14} fill="#0F172A" fontSize="9" fontWeight="800" textAnchor="end" fontFamily="sans-serif">{row.val}</text>
          </g>
        ))}

        <text x="54" y="182" fill="#B45309" fontSize="9" fontWeight="800" fontFamily="sans-serif">✓ 0 Missing Serials · Ready for CA</text>

        <g className="ob-pos-float">
          <rect x="226" y="114" width="108" height="72" rx="12" fill="#0F172A" stroke="#F59E0B" strokeWidth="1.5" />
          <text x="280" y="138" fill="#FBBF24" fontSize="18" fontWeight="900" textAnchor="middle" fontFamily="sans-serif">100%</text>
          <text x="280" y="154" fill="#F8FAFC" fontSize="9" fontWeight="700" textAnchor="middle" fontFamily="sans-serif">Tax Accuracy</text>
          <text x="280" y="170" fill="#94A3B8" fontSize="8" textAnchor="middle" fontFamily="sans-serif">Excel &amp; A4 PDF</text>
        </g>
      </svg>
    );
  }

  // analytics (Real-time Financial Calculator and Analytics Tape)
  return (
    <svg viewBox="0 0 360 220" className="relative z-10 w-full max-w-[320px] h-52 sm:h-56 drop-shadow-md" fill="none" role="img" aria-label="Real-time Financial Calculator and Analytics Tape">
      <rect x="24" y="16" width="312" height="188" rx="14" fill="#FFFFFF" stroke="#DDD6FE" strokeWidth="1.5" />
      <text x="42" y="40" fill="#6D28D9" fontSize="9.5" fontWeight="800" fontFamily="sans-serif">DAILY PROFIT &amp; CASH FLOW</text>
      <text x="42" y="64" fill="#0F172A" fontSize="22" fontWeight="900" fontFamily="sans-serif">₹42,890</text>
      <rect x="148" y="47" width="66" height="18" rx="9" fill="#ECFDF5" stroke="#A7F3D0" />
      <text x="181" y="59" fill="#047857" fontSize="9" fontWeight="800" textAnchor="middle" fontFamily="sans-serif">+24.6%</text>

      {/* Animated Bar Chart */}
      {[
        { x: 48, h: 42, c: '#C4B5FD', day: 'Mon' },
        { x: 84, h: 58, c: '#A78BFA', day: 'Tue' },
        { x: 120, h: 48, c: '#C4B5FD', day: 'Wed' },
        { x: 156, h: 74, c: '#8B5CF6', day: 'Thu' },
        { x: 192, h: 64, c: '#A78BFA', day: 'Fri' },
        { x: 228, h: 92, c: '#0066FF', day: 'Sat' },
        { x: 264, h: 102, c: '#10B981', day: 'Today' },
      ].map((b) => (
        <g key={b.day}>
          <rect x={b.x} y={176 - b.h} width="24" height={b.h} rx="6" fill={b.c} />
          <text x={b.x + 12} y="192" fill="#64748B" fontSize="8" fontWeight="700" textAnchor="middle" fontFamily="sans-serif">{b.day}</text>
        </g>
      ))}

      <g className="ob-pos-float">
        <rect x="220" y="24" width="104" height="44" rx="10" fill="#4C1D95" />
        <text x="232" y="42" fill="#DDD6FE" fontSize="8" fontWeight="700" fontFamily="sans-serif">NET MARGIN</text>
        <text x="232" y="58" fill="#FFFFFF" fontSize="13" fontWeight="900" fontFamily="sans-serif">₹14,960</text>
      </g>
    </svg>
  );
}


