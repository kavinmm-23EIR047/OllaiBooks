'use client';

import Link from 'next/link';
import { PhoneCall, Mic, ShieldCheck, Smartphone, Apple, ArrowRight, Globe, CheckCircle2, Sparkles, Clock } from 'lucide-react';
import { VoiceAgentAppAnimatedShowcase } from '@/components/illustrations/landing-illustrations';

const androidVoiceUrl = process.env.NEXT_PUBLIC_VOICE_AGENT_ANDROID_URL || '';
const iosVoiceUrl = process.env.NEXT_PUBLIC_VOICE_AGENT_IOS_URL || '';

export function VoiceAgentAppSection() {
  return (
    <section id="voice-agent-app" className="relative overflow-hidden bg-slate-950 py-16 text-white sm:py-24">
      {/* Ambient Glow */}
      <div className="pointer-events-none absolute -top-24 left-1/3 h-80 w-80 rounded-full bg-indigo-500/20 blur-[110px]" />
      <div className="pointer-events-none absolute -bottom-24 right-1/4 h-80 w-80 rounded-full bg-sky-500/15 blur-[110px]" />

      <div className="relative mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
        <div className="grid items-center gap-10 lg:grid-cols-12 lg:gap-12">
          {/* Left: Animated Voice Agent Showcase Illustration */}
          <div className="order-2 lg:order-1 lg:col-span-6">
            <VoiceAgentAppAnimatedShowcase className="mx-auto max-w-xl" />
          </div>

          {/* Right: Copy + Live Web Voice Console + Mobile Companion App Status */}
          <div className="order-1 lg:order-2 lg:col-span-6">
            <div className="flex flex-wrap items-center gap-2">
              <span className="inline-flex items-center gap-1.5 rounded-full border border-sky-400/30 bg-sky-500/15 px-3 py-1 text-xs font-bold text-sky-300">
                <Mic className="h-3.5 w-3.5" /> Dedicated AI Voice Agent App
              </span>
              <span className="inline-flex items-center gap-1 rounded-full border border-indigo-400/30 bg-indigo-500/15 px-3 py-1 text-xs font-bold text-indigo-200">
                <Sparkles className="h-3 w-3" /> Separate from Offline POS
              </span>
            </div>

            <h2 className="mt-4 text-3xl font-black tracking-tight text-white sm:text-4xl lg:text-[40px] lg:leading-[1.12]">
              Automate Payment Calls with the{' '}
              <span className="bg-gradient-to-r from-sky-400 to-indigo-400 bg-clip-text text-transparent">
                AI Voice Agent App
              </span>
            </h2>

            <p className="mt-3 text-sm leading-6 text-slate-300 sm:text-base">
              A separate companion app built exclusively for polite AI payment reminders, real-time LiveKit WebRTC voice calls, automated WhatsApp UPI link delivery, and consent-safe CRM call tracking.
            </p>

            <div className="mt-5 grid grid-cols-1 gap-2.5 text-xs font-semibold text-slate-200 sm:grid-cols-2">
              <span className="flex items-center gap-2"><CheckCircle2 className="h-4 w-4 text-emerald-400 flex-shrink-0" /> LiveKit WebRTC internet voice calls</span>
              <span className="flex items-center gap-2"><CheckCircle2 className="h-4 w-4 text-emerald-400 flex-shrink-0" /> Sarvam multilingual speech (en-IN &amp; regional)</span>
              <span className="flex items-center gap-2"><CheckCircle2 className="h-4 w-4 text-emerald-400 flex-shrink-0" /> Sends WhatsApp UPI link mid-call</span>
              <span className="flex items-center gap-2"><CheckCircle2 className="h-4 w-4 text-emerald-400 flex-shrink-0" /> Strict opt-in consent &amp; Do-Not-Call guard</span>
            </div>

            {/* Platform Cards: Web Voice Console (Live) + Mobile App (Android / iOS) */}
            <div className="mt-7 grid gap-3 sm:grid-cols-3">
              <article className="flex flex-col rounded-2xl border border-sky-500/40 bg-slate-900/90 p-4">
                <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-sky-500/20 text-sky-300">
                  <Globe className="h-5 w-5" />
                </span>
                <h3 className="mt-3 text-sm font-bold text-white">Web Voice Console</h3>
                <p className="mt-1 flex-1 text-[11px] leading-4 text-slate-400">
                  Run WebRTC internet test calls, campaigns &amp; DNC rules from your browser.
                </p>
                <Link
                  href="/voice-agent"
                  className="mt-3 inline-flex w-full items-center justify-center gap-1 rounded-lg bg-sky-500 px-3 py-2 text-xs font-bold text-slate-950 hover:bg-sky-400 transition"
                >
                  Open Console <ArrowRight className="h-3.5 w-3.5" />
                </Link>
              </article>

              <article className="flex flex-col rounded-2xl border border-slate-800 bg-slate-900/70 p-4">
                <div className="flex items-center justify-between">
                  <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-indigo-500/20 text-indigo-300">
                    <Smartphone className="h-5 w-5" />
                  </span>
                  {!androidVoiceUrl && (
                    <span className="inline-flex items-center gap-1 rounded-full bg-amber-500/15 px-2 py-0.5 text-[10px] font-bold text-amber-300">
                      <Clock className="h-3 w-3" /> Building
                    </span>
                  )}
                </div>
                <h3 className="mt-3 text-sm font-bold text-white">Android Voice App</h3>
                <p className="mt-1 flex-1 text-[11px] leading-4 text-slate-400">
                  Expo + LiveKit + CallKeep mobile dialer for AI voice follow-ups.
                </p>
                {androidVoiceUrl ? (
                  <a
                    href={androidVoiceUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="mt-3 inline-flex w-full items-center justify-center rounded-lg bg-indigo-500 px-3 py-2 text-xs font-bold text-white hover:bg-indigo-400 transition"
                  >
                    Download APK
                  </a>
                ) : (
                  <Link
                    href="/voice-agent"
                    className="mt-3 inline-flex w-full items-center justify-center rounded-lg border border-slate-700 bg-slate-800 px-3 py-2 text-xs font-bold text-slate-200 hover:bg-slate-700 transition"
                  >
                    Use Web Call Now
                  </Link>
                )}
              </article>

              <article className="flex flex-col rounded-2xl border border-slate-800 bg-slate-900/70 p-4">
                <div className="flex items-center justify-between">
                  <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-indigo-500/20 text-indigo-300">
                    <Apple className="h-5 w-5" />
                  </span>
                  {!iosVoiceUrl && (
                    <span className="inline-flex items-center gap-1 rounded-full bg-amber-500/15 px-2 py-0.5 text-[10px] font-bold text-amber-300">
                      <Clock className="h-3 w-3" /> Building
                    </span>
                  )}
                </div>
                <h3 className="mt-3 text-sm font-bold text-white">iOS Voice App</h3>
                <p className="mt-1 flex-1 text-[11px] leading-4 text-slate-400">
                  iPhone WebRTC &amp; CallKit integration for live AI voice agents.
                </p>
                {iosVoiceUrl ? (
                  <a
                    href={iosVoiceUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="mt-3 inline-flex w-full items-center justify-center rounded-lg bg-indigo-500 px-3 py-2 text-xs font-bold text-white hover:bg-indigo-400 transition"
                  >
                    Download iOS
                  </a>
                ) : (
                  <Link
                    href="/voice-agent"
                    className="mt-3 inline-flex w-full items-center justify-center rounded-lg border border-slate-700 bg-slate-800 px-3 py-2 text-xs font-bold text-slate-200 hover:bg-slate-700 transition"
                  >
                    Use Web Call Now
                  </Link>
                )}
              </article>
            </div>

            <div className="mt-5 flex flex-wrap items-center gap-4 text-xs text-slate-400">
              <span className="inline-flex items-center gap-1.5">
                <ShieldCheck className="h-4 w-4 text-emerald-400" />
                Separate app from <a href="#download-app" className="font-bold text-sky-300 hover:underline">OllaiBooks Offline POS</a>
              </span>
              <Link href="/voice-agent" className="inline-flex items-center gap-1 font-bold text-white hover:text-sky-300">
                <PhoneCall className="h-3.5 w-3.5" /> Test Internet Voice Call →
              </Link>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
