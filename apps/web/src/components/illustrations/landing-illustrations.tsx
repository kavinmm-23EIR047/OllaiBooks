'use client';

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
      <div className="rounded-2xl border border-rose-200/80 bg-gradient-to-br from-rose-50/80 via-white/90 to-rose-50/40 p-6 backdrop-blur-md shadow-sm relative overflow-hidden dark:border-rose-900/50 dark:from-rose-950/30 dark:via-slate-900 dark:to-slate-900">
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
      <div className="ob-liquid-card rounded-2xl p-6 relative overflow-hidden">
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
// 7. Authentic 4-Device Hardware Ensemble Showcase (Monitor + Tablet + Mobile + Laptop with Real OlaiBooks UI)
export function OfflinePosAppAnimatedShowcase({ className = '' }: { className?: string }) {
  const [mobileDevice, setMobileDevice] = React.useState<'desktop' | 'laptop' | 'tablet' | 'phone'>('desktop');

  return (
    <div className={`relative py-2 ${className}`}>
      {/* Open-Air Luminous Ambient Orbs Behind Floating Hardware (No Cramped Outer Box) */}
      <div className="ob-orb-drift pointer-events-none top-4 left-8 absolute h-64 w-64 rounded-full bg-[#0066FF]/18 blur-[95px] dark:bg-blue-700/25" />
      <div className="ob-orb-drift-reverse pointer-events-none bottom-4 right-8 absolute h-64 w-64 rounded-full bg-emerald-400/18 blur-[95px] dark:bg-emerald-700/20" />

      {/* Top Animated Glass Pill */}
      <div className="relative mx-auto mb-5 flex w-fit max-w-full items-center gap-2.5 overflow-hidden rounded-full border border-white/95 bg-white/80 px-4 py-1.5 shadow-md backdrop-blur-2xl dark:border-white/15 dark:bg-slate-900/80">
        <div className="ob-glass-sweep pointer-events-none absolute inset-y-0 left-0 w-28 bg-gradient-to-r from-transparent via-white/75 to-transparent" />
        <span className="relative flex h-2 w-2 flex-shrink-0">
          <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-emerald-400 opacity-75" />
          <span className="relative inline-flex h-2 w-2 rounded-full bg-emerald-500" />
        </span>
        <p className="truncate text-[10px] sm:text-[11px] font-extrabold tracking-wide text-slate-900 dark:text-white">
          OLAIBOOKS REAL APP · PC, LAPTOP, TABLET &amp; ANDROID APK
        </p>
      </div>

      {/* =================================================================== */}
      {/* DESKTOP / TABLET (md+): CLEAN 3-HARDWARE COMPOSITE SCENE            */}
      {/* Back Right/Center Desktop PC | Front Left Tablet on Stand | Front Right Phone */}
      {/* =================================================================== */}
      <div className="relative hidden md:block pt-1 pb-2">
        {/* 1. MAIN CENTER-RIGHT: Slim Laptop / Desktop Display with Silver Studio Base */}
        <div className="relative ml-auto mr-4 w-[86%] max-w-[560px]">
          <div className="relative rounded-t-[18px] border-[6px] border-slate-900 bg-slate-950 p-[2px] shadow-[0_32px_70px_-16px_rgba(15,23,42,0.38)]">
            {/* Subtle Notch/Camera */}
            <div className="mx-auto mb-0.5 h-1.5 w-16 rounded-b-md bg-slate-900" />
            <div className="relative overflow-hidden rounded-[10px] bg-[#F8FAFC] dark:bg-slate-900">
              <div className="grid grid-cols-12 min-h-[268px]">
                {/* Real OlaiBooks Left Sidebar */}
                <div className="col-span-3 border-r border-slate-200/90 bg-white p-2.5 flex flex-col justify-between dark:border-slate-800 dark:bg-slate-950">
                  <div>
                    <div className="flex items-center gap-1.5">
                      <img src="/olaibooks-icon-512.png" alt="OlaiBooks" className="h-5 w-5 rounded-md bg-[#0066FF]" />
                      <span className="text-[10px] font-extrabold text-slate-950 dark:text-white">OlaiBooks</span>
                    </div>
                    <div className="mt-2 rounded-lg border border-blue-100 bg-blue-50/75 px-2 py-1 dark:border-blue-900 dark:bg-blue-950/40">
                      <p className="truncate text-[8.5px] font-extrabold text-slate-900 dark:text-white">The Chocolate Mine</p>
                      <p className="text-[7px] text-[#0066FF] font-bold">Offline Vault ON</p>
                    </div>
                    <div className="mt-2.5 space-y-1 text-[8px] font-bold">
                      <div className="rounded-md bg-[#0066FF] px-2 py-1 text-white shadow-xs">New Bill</div>
                      <div className="rounded-md px-2 py-1 text-slate-600 dark:text-slate-400">Orders (Web + Shop)</div>
                      <div className="rounded-md px-2 py-1 text-slate-600 dark:text-slate-400">Stock &amp; Products</div>
                      <div className="rounded-md px-2 py-1 text-slate-600 dark:text-slate-400">Reports</div>
                    </div>
                  </div>
                  <div className="rounded-md bg-emerald-50 px-1.5 py-1 text-[7px] font-bold text-emerald-700 border border-emerald-200/80">
                    ● Cloud Gzip Synced
                  </div>
                </div>

                {/* Real OlaiBooks Center Menu Grid */}
                <div className="col-span-5 p-2.5 bg-[#F1F5F9]/85 dark:bg-slate-900/90">
                  <div className="mb-2 flex items-center justify-between gap-1 rounded-lg border border-slate-200 bg-white px-2 py-1 text-[8px] text-slate-400 dark:border-slate-700 dark:bg-slate-800">
                    <span>Search item / SKU...</span>
                    <span className="rounded bg-[#0066FF] px-1.5 py-0.5 text-[7px] text-white font-bold">Cakes</span>
                  </div>
                  <div className="mb-1.5 flex gap-1 text-[7.5px] font-bold">
                    <span className="rounded-full bg-[#0066FF] px-2 py-0.5 text-white">Cakes</span>
                    <span className="rounded-full bg-white px-2 py-0.5 text-slate-600 border border-slate-200 dark:bg-slate-800 dark:text-slate-300">Pastries</span>
                  </div>
                  <div className="grid grid-cols-2 gap-1.5">
                    {[
                      { name: 'Vancho 500g', price: '₹830', swatch: 'from-amber-200 via-stone-300 to-amber-900', active: true },
                      { name: 'Choco Truffle', price: '₹670', swatch: 'from-stone-700 via-amber-900 to-stone-950', active: true },
                      { name: 'Brownie Slab', price: '₹950', swatch: 'from-amber-700 via-amber-900 to-stone-900', active: false },
                      { name: 'Plum Tin', price: '₹360', swatch: 'from-orange-200 via-amber-500 to-amber-800', active: false },
                    ].map((it) => (
                      <div
                        key={it.name}
                        className={`rounded-xl border p-1.5 bg-white dark:bg-slate-800 ${
                          it.active ? 'border-[#0066FF]/70 shadow-2xs' : 'border-slate-200/80 dark:border-slate-700'
                        }`}
                      >
                        <div className={`h-8 w-full rounded-lg bg-gradient-to-br ${it.swatch} mb-1 opacity-90 shadow-inner`} />
                        <p className="truncate text-[8px] font-extrabold text-slate-900 dark:text-white">{it.name}</p>
                        <p className="text-[9px] font-black text-[#0066FF]">{it.price}</p>
                      </div>
                    ))}
                  </div>
                </div>

                {/* Real OlaiBooks Right Current Bill Drawer */}
                <div className="col-span-4 border-l border-slate-200/90 bg-white p-2.5 flex flex-col justify-between dark:border-slate-800 dark:bg-slate-950">
                  <div>
                    <div className="flex items-center justify-between text-[8px] font-extrabold text-slate-500 uppercase">
                      <span>Current Bill</span>
                      <span className="text-[#0066FF]">#OB-0048</span>
                    </div>
                    <div className="mt-2 space-y-1 text-[7.5px] text-slate-700 dark:text-slate-300">
                      <div className="flex justify-between"><span>Vancho 500g ×1</span><b>₹830</b></div>
                      <div className="flex justify-between"><span>Truffle 500g ×1</span><b>₹670</b></div>
                      <div className="flex justify-between text-slate-400"><span>GST Incl.</span><span>₹0</span></div>
                    </div>
                  </div>
                  <div className="space-y-1.5">
                    <div className="flex justify-between text-[9px] font-black text-slate-900 dark:text-white border-t border-slate-100 pt-1">
                      <span>Total</span>
                      <span className="text-[#0066FF]">₹1,500</span>
                    </div>
                    <div className="rounded-lg bg-[#0066FF] py-1.5 text-center text-[8px] font-extrabold text-white shadow-sm shadow-blue-500/25">
                      Save &amp; Print →
                    </div>
                  </div>
                </div>
              </div>
            </div>
          </div>

          {/* Sleek Aluminum Laptop/Display Base Lip */}
          <div className="relative h-3.5 rounded-b-xl bg-gradient-to-b from-slate-200 via-slate-300 to-slate-400 border border-slate-300/80 shadow-xl flex items-center justify-center dark:from-slate-700 dark:to-slate-900">
            <div className="h-1 w-16 rounded-full bg-slate-400/75" />
          </div>
        </div>

        {/* 2. FRONT LEFT OVERLAPPING: Tilted Tablet on Silver Aluminum Stand */}
        <div className="ob-pos-float-delay absolute left-0 sm:left-2 bottom-2 z-20 w-[40%] max-w-[235px]">
          <div className="-rotate-2 rounded-[16px] border-[4px] border-slate-900 bg-white/95 p-2 shadow-[0_24px_48px_-12px_rgba(15,23,42,0.32)] backdrop-blur-xl dark:border-slate-700 dark:bg-slate-900">
            <div className="flex items-center justify-between border-b border-slate-100 pb-1 dark:border-slate-800">
              <span className="text-[8px] font-extrabold text-[#0066FF] uppercase">Tablet Orders</span>
              <span className="rounded-full bg-emerald-100 px-1.5 py-0.5 text-[7px] font-extrabold text-emerald-700">● Live</span>
            </div>
            <div className="mt-1.5 space-y-1.5">
              <div className="rounded-lg border border-blue-100 bg-blue-50/75 p-1.5 dark:border-blue-900 dark:bg-blue-950/30">
                <div className="flex justify-between text-[8px] font-black text-slate-900 dark:text-white">
                  <span>WEB-TCM-0048</span>
                  <span className="text-[#0066FF]">₹1,023</span>
                </div>
                <p className="text-[6.5px] text-slate-500 truncate">Brownie Slab · PAID ONLINE</p>
              </div>
              <div className="rounded-lg border border-slate-200/80 bg-white p-1.5 dark:border-slate-700 dark:bg-slate-800">
                <div className="flex justify-between text-[8px] font-black text-slate-900 dark:text-white">
                  <span>WEB-TCM-0047</span>
                  <span className="text-emerald-600">₹901</span>
                </div>
                <p className="text-[6.5px] text-slate-500 truncate">Vancho 500g · DELIVERED</p>
              </div>
              <div className="rounded-md bg-slate-950 py-1 text-center text-[7.5px] font-extrabold text-white">
                Bill &amp; KOT Print
              </div>
            </div>
          </div>
          {/* Realistic Tablet Desk Stand Foot */}
          <div className="mx-auto flex flex-col items-center -mt-0.5">
            <div className="h-3.5 w-6 bg-gradient-to-b from-slate-300 to-slate-400" />
            <div className="h-1.5 w-20 rounded-full bg-gradient-to-r from-slate-300 via-white to-slate-300 shadow-md border border-slate-300/70" />
          </div>
        </div>

        {/* 3. FRONT RIGHT OVERLAPPING: Slim Smartphone Frame (Android APK UI) */}
        <div className="ob-pos-float absolute right-0 sm:right-1 bottom-1 z-30 w-[26%] max-w-[148px]">
          <div className="rounded-[24px] border-[4px] border-slate-900 bg-white p-1.5 shadow-[0_26px_54px_-12px_rgba(0,102,255,0.38)] dark:border-slate-700 dark:bg-slate-900">
            <div className="mx-auto mb-1 h-1.5 w-9 rounded-full bg-slate-900" />
            <div className="flex items-center justify-between px-1 pb-1">
              <span className="text-[8px] font-extrabold text-[#0066FF]">OlaiBooks APK</span>
              <span className="h-1.5 w-1.5 rounded-full bg-emerald-500" />
            </div>
            <div className="space-y-1">
              {[
                { name: 'Vancho 500g', price: '₹830', color: 'bg-amber-700' },
                { name: 'Choco Truffle', price: '₹670', color: 'bg-stone-800' },
                { name: 'Brownie Slab', price: '₹950', color: 'bg-amber-900' },
              ].map((item) => (
                <div key={item.name} className="flex items-center gap-1.5 rounded-lg border border-slate-100 bg-slate-50/90 p-1 dark:border-slate-800 dark:bg-slate-800">
                  <span className={`h-5 w-5 rounded-md ${item.color} shrink-0`} />
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-[7px] font-extrabold text-slate-900 dark:text-white">{item.name}</p>
                    <p className="text-[7.5px] font-black text-[#0066FF]">{item.price}</p>
                  </div>
                </div>
              ))}
            </div>
            <div className="mt-1.5 rounded-lg bg-[#0066FF] py-1 text-center text-[7.5px] font-extrabold text-white">
              Bill ₹1,500 →
            </div>
          </div>
        </div>
      </div>

      {/* =================================================================== */}
      {/* MOBILE (<768px): CLEAN INTERACTIVE HARDWARE DEVICE SWITCHER         */}
      {/* =================================================================== */}
      <div className="md:hidden">
        <div className="mb-3 flex flex-wrap items-center justify-center gap-1.5">
          {([
            ['desktop', 'Desktop PC'],
            ['laptop', 'Laptop Sync'],
            ['tablet', 'Tablet Orders'],
            ['phone', 'Mobile APK'],
          ] as const).map(([key, label]) => (
            <button
              key={key}
              type="button"
              onClick={() => setMobileDevice(key)}
              className={`rounded-full px-3 py-1 text-[11px] font-bold transition-all cursor-pointer ${
                mobileDevice === key
                  ? 'bg-[#0066FF] text-white shadow-md'
                  : 'border border-white/85 bg-white/75 text-slate-700 backdrop-blur-md dark:border-slate-700 dark:bg-slate-900 dark:text-slate-300'
              }`}
            >
              {label}
            </button>
          ))}
        </div>

        <div className="ob-fade-slide rounded-2xl border-[4px] border-slate-900 bg-white/95 p-3 shadow-xl backdrop-blur-xl dark:border-slate-700 dark:bg-slate-900">
          <div className="flex items-center justify-between border-b border-slate-100 pb-2 dark:border-slate-800">
            <div className="flex items-center gap-2">
              <img src="/olaibooks-icon-512.png" alt="OlaiBooks" className="h-6 w-6 rounded-md bg-[#0066FF]" />
              <div>
                <p className="text-xs font-extrabold text-slate-950 dark:text-white">OlaiBooks · The Chocolate Mine</p>
                <p className="text-[10px] text-emerald-600 font-bold">
                  {mobileDevice === 'desktop' ? 'Windows Counter Grid & Bill' : mobileDevice === 'laptop' ? 'Setting Cloud Gzip Sync' : mobileDevice === 'tablet' ? 'Website Orders Inbox' : 'Android APK Touch POS'}
                </p>
              </div>
            </div>
            <span className="rounded-full bg-[#0066FF] px-2 py-0.5 text-[9px] font-bold text-white uppercase">
              {mobileDevice}
            </span>
          </div>

          <div className="mt-3 space-y-2 text-xs">
            {mobileDevice === 'desktop' && (
              <>
                <div className="grid grid-cols-2 gap-2">
                  <div className="rounded-xl border border-[#0066FF] bg-blue-50/70 p-2">
                    <p className="font-extrabold text-slate-900 text-[11px]">Vancho Cake 500g</p>
                    <p className="font-black text-[#0066FF]">₹830.00</p>
                  </div>
                  <div className="rounded-xl border border-slate-200 bg-white p-2">
                    <p className="font-extrabold text-slate-900 text-[11px]">Choco Truffle</p>
                    <p className="font-black text-[#0066FF]">₹670.00</p>
                  </div>
                </div>
                <div className="rounded-xl bg-slate-950 px-3 py-2 text-white flex items-center justify-between">
                  <span className="text-[11px]">Bill #OB-26/0018</span>
                  <span className="font-black text-emerald-400">₹1,500 · Save &amp; Print</span>
                </div>
              </>
            )}
            {mobileDevice === 'laptop' && (
              <div className="space-y-2">
                <div className="flex justify-between rounded-xl bg-blue-50/80 p-2.5 text-[11px] font-bold">
                  <span>Setting Cloud Postgres</span>
                  <span className="text-emerald-600">~77% Gzip Saved</span>
                </div>
                <p className="text-[11px] text-slate-500">Auto Rule 46 PDFs saved locally + delta cloud sync.</p>
              </div>
            )}
            {mobileDevice === 'tablet' && (
              <div className="rounded-xl border border-blue-100 bg-blue-50/60 p-2.5">
                <div className="flex justify-between text-xs font-extrabold">
                  <span>WEB-TCM-2026-0048</span>
                  <span className="text-[#0066FF]">₹1,023 · PAID</span>
                </div>
                <p className="text-[11px] text-slate-600 mt-0.5">Brownie Slab · Confirmed · 1-Tap KOT Print</p>
              </div>
            )}
            {mobileDevice === 'phone' && (
              <div className="rounded-xl bg-[#0066FF] p-3 text-white flex items-center justify-between">
                <div>
                  <p className="text-[10px] text-blue-100">Offline Mobile POS</p>
                  <p className="text-sm font-black">₹1,500 · Ready</p>
                </div>
                <span className="rounded-lg bg-emerald-500 px-3 py-1.5 text-[11px] font-extrabold">Print 58mm</span>
              </div>
            )}
          </div>
        </div>
      </div>

      {/* Bottom Supported Platforms Frosted Glass Pill */}
      <div className="relative mt-5 mx-auto w-fit max-w-full flex flex-wrap items-center justify-center gap-x-3 gap-y-1 rounded-full border border-white/90 bg-white/70 px-4 py-1.5 text-[10px] sm:text-[11px] font-bold text-slate-700 shadow-sm backdrop-blur-xl dark:border-white/15 dark:bg-slate-800/75 dark:text-slate-200">
        <span>Windows (.EXE)</span>
        <span className="text-slate-400">·</span>
        <span>Android (.APK)</span>
        <span className="text-slate-400">·</span>
        <span>macOS (.DMG)</span>
        <span className="text-slate-400">·</span>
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

// 7. Four Interactive Tour Card Graphics (3D Fluent Studio Renders + Crisp Live Overlay Telemetry)
const TOUR_ARTWORK: Record<
  string,
  { src: string; alt: string; badge: string; stat: string; chipBg: string }
> = {
  invoicing: {
    src: '/illustrations/landing/tour-invoicing.jpg',
    alt: 'OlaiBooks 3D GST Invoice and Instant UPI QR Terminal',
    badge: 'INSTANT UPI QR · SETTLED',
    stat: '₹1,480.00 · Paid in 12s',
    chipBg: 'text-emerald-700 border-emerald-200/90',
  },
  copilot: {
    src: '/illustrations/landing/tour-presets.jpg',
    alt: 'OlaiBooks Custom Store-Type Presets and Modular Switchboard',
    badge: 'STORE PRESETS · SYNCED',
    stat: 'Bakery · Boutique · Salon ON',
    chipBg: 'text-[#0066FF] border-blue-200/90',
  },
  audit: {
    src: '/illustrations/landing/tour-audit.jpg',
    alt: 'OlaiBooks Rule 46 Tax Register and Tamper-Evident Audit Folder',
    badge: 'RULE 46 AUDIT · VERIFIED',
    stat: '0 Missing Serials · CA Ready',
    chipBg: 'text-amber-700 border-amber-200/90',
  },
  analytics: {
    src: '/illustrations/landing/tour-analytics.jpg',
    alt: 'OlaiBooks Real-Time Daily Profit and Cash Flow Dashboard',
    badge: 'LIVE CASH FLOW · +24.6%',
    stat: '₹42,890 Today · Margin 34%',
    chipBg: 'text-[#0066FF] border-blue-200/90',
  },
};

export function TourCardIllustration({ cardId }: { cardId: string }) {
  const art = TOUR_ARTWORK[cardId] || TOUR_ARTWORK.invoicing;
  return (
    <div className="relative z-10 w-full overflow-hidden rounded-2xl bg-[#EAF2FF] shadow-inner dark:bg-slate-900">
      <img
        src={art.src}
        alt={art.alt}
        loading="lazy"
        className="h-[250px] sm:h-[310px] w-full object-cover object-center transition-transform duration-700 hover:scale-[1.03]"
      />

      {/* Crisp Floating Live UI Pill Overlay */}
      <div
        className={`ob-pos-float pointer-events-none absolute bottom-3 left-3 sm:bottom-4 sm:left-4 inline-flex items-center gap-2 rounded-xl border bg-white/95 px-3 py-2 shadow-lg backdrop-blur-md dark:border-slate-700 dark:bg-slate-950/90 ${art.chipBg}`}
      >
        <span className="h-2 w-2 rounded-full bg-emerald-500 animate-pulse flex-shrink-0" />
        <div className="text-left">
          <span className="block text-[9px] font-extrabold uppercase tracking-widest text-slate-400">
            {art.badge}
          </span>
          <span className="block text-xs font-extrabold text-slate-900 dark:text-white tabular-nums">
            {art.stat}
          </span>
        </div>
      </div>
    </div>
  );
}


