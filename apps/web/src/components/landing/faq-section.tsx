'use client';

import * as React from 'react';
import { HelpCircle, ChevronDown } from 'lucide-react';

export function FaqSection() {
  const [openIndex, setOpenIndex] = React.useState<number | null>(0);

  const faqs = [
    {
      question: 'How does OlaiBooks Offline POS pricing work?',
      answer:
        'You start with a completely free 15-day trial with no credit card required. After the trial, the Offline POS setup & license is ₹8,000 one-time, plus ₹1,200 per month for ongoing maintenance, software updates, and cloud backup support.',
    },
    {
      question: 'How fast does OlaiBooks generate and send an invoice?',
      answer:
        'In real-world business use, creating and sending an invoice takes just 12 seconds. Simply select a customer, add line items with auto-suggested rates, and click "Dispatch". The platform instantly computes GST/VAT, attaches a dynamic UPI QR code, generates the signed PDF, and delivers it via WhatsApp and email.',
    },
    {
      question: 'How does the AI Voice Telephony bot handle payment follow-ups?',
      answer:
        'OlaiBooks uses friendly, human-sounding courtesy calls that speak politely on behalf of your brand. When an invoice reaches Net terms or passes its due date, the system places a polite courtesy phone call. It confirms receipt of the bill, asks for an expected payment date, and offers to ping a direct UPI link to WhatsApp while on the phone.',
    },
    {
      question: 'Is OlaiBooks fully compliant with GST and Indian tax regulations?',
      answer:
        'Yes, completely. OlaiBooks is built from the ground up for Indian GST as well as international VAT. It validates customer GSTINs, applies exact intra-state (CGST+SGST) or inter-state (IGST) rates, supports HSN/SAC item tags, and exports one-click audit reports formatted for GSTR-1 and GSTR-3B submissions.',
    },
    {
      question: 'Can I connect my own website orders, WooCommerce, or Shopify?',
      answer:
        'Yes. You can connect your own custom website, WooCommerce, or Shopify store securely and easily using signed API credentials. Online website orders land straight inside your OlaiBooks POS Orders tab so you can print bills and update stock in one click.',
    },
    {
      question: 'Can I test OlaiBooks before paying?',
      answer:
        'Absolutely. Your first 15 days are completely free with no credit card required. Try billing, thermal/A4 GST receipts, stock tracking, and Setting Cloud Postgres backup before choosing the ₹8,000 setup + ₹1,200/month maintenance plan.',
    },
  ];

  return (
    <section id="faq" className="py-16 sm:py-24 bg-[#F8FAFC] border-t border-blue-100/80 dark:bg-slate-900 dark:border-slate-800">
      <div className="mx-auto w-full max-w-[1440px] px-4 sm:px-6 lg:px-10 xl:px-14">
        {/* Section Header */}
        <div className="mx-auto max-w-3xl text-center">
          <div className="inline-flex items-center gap-1.5 rounded-full border border-blue-200/80 bg-white/90 px-3.5 py-1 text-xs font-bold text-blue-800 shadow-xs dark:bg-blue-950 dark:text-blue-300">
            <HelpCircle className="h-3.5 w-3.5 text-[#0066FF]" />
            <span>GOT QUESTIONS?</span>
          </div>
          <h2 className="mt-3 text-3xl font-extrabold tracking-[-0.02em] text-slate-950 sm:text-4xl lg:text-[42px] dark:text-white">
            Frequently Asked{' '}
            <span className="font-serif italic font-normal text-[1.1em] tracking-normal text-[#0066FF] dark:text-blue-400">
              Questions
            </span>
          </h2>
          <p className="mt-4 text-base text-slate-600 dark:text-slate-300">
            Everything you need to know about OlaiBooks Offline POS, 15-day trial, pricing, and Setting Cloud sync.
          </p>
        </div>

        {/* FAQ Accordion */}
        <div className="mt-12 grid grid-cols-1 lg:grid-cols-2 gap-4 items-start">
          {faqs.map((faq, index) => {
            const isOpen = openIndex === index;
            return (
              <div
                key={index}
                className="ob-liquid-card rounded-2xl overflow-hidden"
              >
                <button
                  onClick={() => setOpenIndex(isOpen ? null : index)}
                  className="flex w-full items-center justify-between gap-4 p-5 text-left font-bold text-slate-900 hover:text-[#0066FF] transition-colors cursor-pointer dark:text-white"
                >
                  <span className="text-sm sm:text-base">{faq.question}</span>
                  <ChevronDown
                    className={`h-5 w-5 text-slate-500 transition-transform duration-200 ${isOpen ? 'rotate-180 text-blue-600' : ''
                      }`}
                  />
                </button>
                {isOpen && (
                  <div className="px-5 pb-5 pt-1 text-sm text-slate-600 dark:text-slate-300 leading-relaxed border-t border-slate-200/60 dark:border-slate-700/60">
                    {faq.answer}
                  </div>
                )}
              </div>
            );
          })}
        </div>
      </div>
    </section>
  );
}

