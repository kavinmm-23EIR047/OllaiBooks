'use client';

import * as React from 'react';
import { BrandLogo } from '@/components/ui/brand-logo';
import Link from 'next/link';
import { useRouter, useSearchParams } from 'next/navigation';
import { ArrowLeft, CheckCircle2, Eye, EyeOff, Lock, ShieldCheck, Sparkles, WifiOff } from 'lucide-react';
import { forgetOfflineLogins, hasOfflineIdentity, loginOffline, pickDeviceWorkspace, rememberOfflineIdentity, setPosOnlineSession } from '@/lib/offline-auth';
import { clearSavedLogin, loadSavedLogins, saveDeviceLogin, type SavedLoginAccount } from '@/lib/saved-credentials';
import { isNativeApp } from '@/lib/native-app';
import { DownloadAppGate } from '@/components/native/download-app-gate';

const PASSWORD_MIN = 8;

type Workspace = { tenantId: string; tenantName: string; tenantSlug: string; subscriptionEndsAt?: string };

function LoginFormContent() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const initialMode = searchParams.get('mode') === 'register' ? 'register' : 'login';
  
  const [mode, setMode] = React.useState<'login' | 'register'>(initialMode);
  const [error, setError] = React.useState('');
  const [busy, setBusy] = React.useState(false);
  const [emailInput, setEmailInput] = React.useState('');
  const [passwordInput, setPasswordInput] = React.useState('');
  const [showPassword, setShowPassword] = React.useState(false);
  const [termsOpen, setTermsOpen] = React.useState(false);
  const [termsReviewed, setTermsReviewed] = React.useState(false);
  const [termsAccepted, setTermsAccepted] = React.useState(false);
  const [termsCanAccept, setTermsCanAccept] = React.useState(false);
  const termsScrollRef = React.useRef<HTMLDivElement>(null);
  const [savePassword, setSavePassword] = React.useState(true);
  const [savedLogins, setSavedLogins] = React.useState<SavedLoginAccount[]>([]);
  const [nativeApp, setNativeApp] = React.useState(false);
  const [webOffline, setWebOffline] = React.useState(false);
  const [isOnline, setIsOnline] = React.useState(true);
  const lockReason = searchParams.get('reason');
  const canOfflineSignIn = nativeApp && mode === 'login' && hasOfflineIdentity(emailInput);
  // New accounts are created on the website only (online). The app and any
  // offline screen show sign-in only.
  const canRegister = !nativeApp && isOnline;
  const passwordChecks = [
    { label: '8+ characters', ok: passwordInput.length >= PASSWORD_MIN },
    { label: 'A letter', ok: /[A-Za-z]/.test(passwordInput) },
    { label: 'A number', ok: /\d/.test(passwordInput) },
  ];

  React.useEffect(() => {
    const native = isNativeApp();
    setNativeApp(native);
    const update = () => { setWebOffline(!native && !navigator.onLine); setIsOnline(navigator.onLine); };
    update();
    window.addEventListener('online', update);
    window.addEventListener('offline', update);

    let cancelled = false;
    void loadSavedLogins().then((accounts) => {
      if (cancelled) return;
      setSavedLogins(accounts);
      if (accounts.length > 0) {
        setEmailInput((prev) => prev || accounts[0].email);
        setPasswordInput((prev) => prev || accounts[0].password);
        setSavePassword(true);
      } else {
        setSavePassword(native);
      }
    });

    return () => {
      cancelled = true;
      window.removeEventListener('online', update);
      window.removeEventListener('offline', update);
    };
  }, []);

  React.useEffect(() => {
    if (searchParams.get('mode') === 'register') {
      setMode('register');
    }
  }, [searchParams]);

  React.useEffect(() => {
    if (!canRegister && mode === 'register') setMode('login');
  }, [canRegister, mode]);

  async function completeOfflineLogin() {
    await loginOffline(emailInput, passwordInput);
    if (savePassword) await saveDeviceLogin(emailInput, passwordInput);
    else await clearSavedLogin(emailInput);
    router.replace('/offline-pos');
  }

  async function handleDirectOfflineLogin() {
    setError('');
    if (passwordInput.length < PASSWORD_MIN) {
      setError('Password must be at least 8 characters.');
      return;
    }
    setBusy(true);
    try {
      await completeOfflineLogin();
    } catch (reason: any) {
      setError(reason?.message || 'Could not sign in offline.');
    } finally {
      setBusy(false);
    }
  }

  async function submit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError('');
    if (passwordInput.length < PASSWORD_MIN) {
      setError('Password must be at least 8 characters.');
      return;
    }
    if (mode === 'register' && !canRegister) {
      setError('Create your account on the OlaiBooks website while connected to the internet.');
      return;
    }
    if (mode === 'register' && !passwordChecks.every((c) => c.ok)) {
      setError('Use at least 8 characters with a letter and a number.');
      return;
    }
    setBusy(true);
    try {
      if (!navigator.onLine) {
        if (mode !== 'login') throw new Error('Create your account while connected to the internet.');
        // Browser = online only. Offline sign-in is available inside the installed app.
        if (!nativeApp) { setWebOffline(true); return; }
        await completeOfflineLogin();
        return;
      }

      const form = new FormData(event.currentTarget);
      const payload = Object.fromEntries(form.entries()) as Record<string, unknown>;
      if (mode === 'register') payload.termsAccepted = form.get('termsAccepted') === 'true';
      let response: Response;
      try {
        const apiBase = (process.env.NEXT_PUBLIC_API_URL || '/api/v1').replace(/\/+$/, '');
        const controller = typeof AbortController !== 'undefined' ? new AbortController() : null;
        const timeoutId = nativeApp && controller ? window.setTimeout(() => controller.abort(), 8000) : null;
        const doFetch = () => fetch(`${apiBase}/auth/${mode === 'login' ? 'login' : 'register'}`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(payload),
          ...(controller ? { signal: controller.signal } : {}),
        });
        try {
          try {
            response = await doFetch();
          } catch (firstErr) {
            if (!nativeApp) {
              // Retry once automatically in case the Render API is waking up from sleep.
              await new Promise((r) => window.setTimeout(r, 2500));
              response = await doFetch();
            } else {
              throw firstErr;
            }
          }
        } finally {
          if (timeoutId !== null) window.clearTimeout(timeoutId);
        }
      } catch {
        if (mode !== 'login') throw new Error('Could not reach the billing API. Connect to the internet and try again.');
        if (!nativeApp) throw new Error('Can’t reach OlaiBooks right now. The server may be waking up — wait a few seconds and try again.');
        await completeOfflineLogin();
        return;
      }

      // If the API / local proxy returns 5xx (e.g. API unreachable while Windows Wi-Fi is on), fall back seamlessly to offline login inside the installed app.
      if (mode === 'login' && nativeApp && response.status >= 500) {
        try {
          await completeOfflineLogin();
          return;
        } catch (offlineErr: any) {
          throw new Error(offlineErr?.message || `The login service returned an error (${response.status}).`);
        }
      }

      const responseText = await response.text();
      let data: any;
      try {
        data = responseText ? JSON.parse(responseText) : {};
      } catch {
        if (!response.ok) {
          throw new Error(`The login service returned an error (${response.status}). Check that the API and database are running, then try again.`);
        }
        throw new Error('The login service returned an unreadable response. Please try again.');
      }
      if (!response.ok) {
        // Server refused this account (no active subscription / disabled):
        // offline sign-in on this device must stop working too.
        if (mode === 'login' && response.status === 403) forgetOfflineLogins(emailInput);
        throw new Error(data.message || 'Could not authenticate.');
      }

      const token = data.token as string;
      const workspaces: Workspace[] =
        mode === 'register'
          ? [{ tenantId: data.tenant.id, tenantName: data.tenant.name, tenantSlug: data.tenant.slug, subscriptionEndsAt: data.tenant.subscriptionEndsAt }]
          : data.workspaces;

      if (!token || !Array.isArray(workspaces) || workspaces.length === 0) {
        throw new Error('This account has no business workspace yet. Contact your administrator.');
      }

      // Open the same workspace this device used before (offline or online),
      // so both logins show the same bills.
      const activeWorkspace = pickDeviceWorkspace(emailInput, workspaces) || workspaces[0];

      sessionStorage.setItem('billpilot_jwt_token', token);
      sessionStorage.setItem('billpilot_workspaces', JSON.stringify(workspaces));
      sessionStorage.setItem('billpilot_active_tenant_id', activeWorkspace.tenantId);
      setPosOnlineSession();
      sessionStorage.setItem('olaibooks_account', JSON.stringify({ email: data.user?.email, name: [data.user?.firstName, data.user?.lastName].filter(Boolean).join(' '), mode: 'online' }));
      if (activeWorkspace?.tenantId) {
        await rememberOfflineIdentity({
          email: emailInput,
          password: passwordInput,
          user: data.user,
          workspace: activeWorkspace,
        });
      }
      if (savePassword) {
        await saveDeviceLogin(emailInput, passwordInput);
      } else if (mode === 'login') {
        await clearSavedLogin(emailInput);
      }
      
      // Respect safe internal ?next= route (e.g. /web-offline), otherwise open counter POS.
      const nextParam = searchParams.get('next');
      const safeNext = nextParam && nextParam.startsWith('/') && !nextParam.startsWith('//') ? nextParam : null;
      router.replace(safeNext || (nativeApp ? '/offline-pos' : '/web-offline'));
    } catch (reason: any) {
      setError(reason.message || 'Could not reach the billing API.');
    } finally {
      setBusy(false);
    }
  }

  if (webOffline) return <DownloadAppGate reason="offline-login" />;

  return (
    <div className="grid min-h-screen w-full lg:grid-cols-2">
      {/* Right (on desktop): Clean Auth Form Panel */}
      <section className="flex flex-col justify-between bg-slate-50/80 px-5 py-6 sm:px-10 sm:py-8 lg:order-2 dark:bg-slate-950">
        {/* Top Bar */}
        <div className="mx-auto flex w-full max-w-[460px] items-center justify-between">
          {nativeApp ? (
            <div className="flex items-center gap-2.5">
              <BrandLogo className="h-8 w-8" />
              <span className="text-base font-bold tracking-tight text-slate-900 dark:text-white">OlaiBooks</span>
            </div>
          ) : (
            <Link
              href="/"
              className="inline-flex items-center gap-2 rounded-lg border border-slate-200/80 bg-white px-3 py-1.5 text-xs font-semibold text-slate-600 shadow-2xs transition-colors hover:border-slate-300 hover:text-slate-900 dark:border-slate-800 dark:bg-slate-900 dark:text-slate-300 dark:hover:text-white"
            >
              <ArrowLeft className="h-3.5 w-3.5" />
              <span>Back to Homepage</span>
            </Link>
          )}
          {isOnline ? (
            <span className="inline-flex items-center gap-1.5 rounded-full border border-emerald-200 bg-emerald-50 px-3 py-1 text-[11px] font-semibold text-emerald-700 dark:border-emerald-900/50 dark:bg-emerald-950/60 dark:text-emerald-400">
              <span className="h-1.5 w-1.5 rounded-full bg-emerald-500 animate-pulse" />
              Online
            </span>
          ) : (
            <span className="inline-flex items-center gap-1.5 rounded-full border border-amber-200 bg-amber-50 px-3 py-1 text-[11px] font-semibold text-amber-700 dark:border-amber-900/50 dark:bg-amber-950/60 dark:text-amber-400">
              <span className="h-1.5 w-1.5 rounded-full bg-amber-500" />
              Offline · saved login
            </span>
          )}
        </div>

        {/* Form Card Container */}
        <div className="mx-auto my-auto w-full max-w-[460px] py-6">
          <div className="rounded-2xl border border-slate-200/90 bg-white p-6 shadow-[0_1px_3px_rgba(15,23,42,0.04),0_12px_32px_-16px_rgba(15,23,42,0.08)] sm:p-8 dark:border-slate-800 dark:bg-slate-900">
            {lockReason && LOCK_MESSAGES[lockReason] && (
              <div className="mb-6 rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-xs font-medium leading-relaxed text-amber-800 dark:border-amber-900/50 dark:bg-amber-950/50 dark:text-amber-300">
                {LOCK_MESSAGES[lockReason]}
              </div>
            )}

            {/* Brand Header */}
            <div className="mb-6">
              {!nativeApp && (
                <div className="flex items-center gap-2.5">
                  <BrandLogo className="h-9 w-9" />
                  <span className="text-lg font-bold tracking-tight text-slate-900 dark:text-white">
                    OlaiBooks
                  </span>
                </div>
              )}
              <h1 className="mt-4 text-2xl font-bold tracking-tight text-slate-900 sm:text-[26px] dark:text-white">
                {mode === 'login' ? 'Welcome back' : 'Start your 15-day free trial'}
              </h1>
              <p className="mt-1.5 text-[13.5px] leading-relaxed text-slate-500 dark:text-slate-400">
                {mode === 'login'
                  ? 'Sign in to your workspace. Billing works with or without internet.'
                  : 'Create your business account for OlaiBooks Offline POS. No card needed.'}
              </p>
            </div>

            {/* Mode Segmented Control */}
            {canRegister && (
              <div className="mb-6 grid grid-cols-2 gap-1 rounded-xl border border-slate-200/90 bg-slate-100/80 p-1 dark:border-slate-800 dark:bg-slate-950" role="tablist" aria-label="Authentication mode">
                <button
                  type="button"
                  role="tab"
                  aria-selected={mode === 'login'}
                  onClick={() => { setMode('login'); setError(''); }}
                  className={`h-9 rounded-lg px-3 text-xs font-semibold transition ${
                    mode === 'login'
                      ? 'border border-slate-200/80 bg-white text-slate-900 shadow-xs dark:border-slate-700 dark:bg-slate-800 dark:text-white'
                      : 'text-slate-500 hover:text-slate-900 dark:text-slate-400 dark:hover:text-white'
                  }`}
                >
                  Sign in
                </button>
                <button
                  type="button"
                  role="tab"
                  aria-selected={mode === 'register'}
                  onClick={() => { setMode('register'); setError(''); }}
                  className={`h-9 rounded-lg px-3 text-xs font-semibold transition ${
                    mode === 'register'
                      ? 'border border-slate-200/80 bg-white text-slate-900 shadow-xs dark:border-slate-700 dark:bg-slate-800 dark:text-white'
                      : 'text-slate-500 hover:text-slate-900 dark:text-slate-400 dark:hover:text-white'
                  }`}
                >
                  Create account
                </button>
              </div>
            )}

            {/* Auth Form */}
            <form onSubmit={submit} autoComplete="on" className="space-y-4">
              {mode === 'login' && savedLogins.length > 1 && (
                <div className="space-y-2 pb-1">
                  <span className="block text-[11px] font-semibold text-slate-500 dark:text-slate-400">Saved logins on this device</span>
                  <div className="flex flex-wrap gap-2">
                    {savedLogins.map((item) => {
                      const selected = item.email === emailInput.trim().toLowerCase();
                      return (
                        <button
                          key={item.email}
                          type="button"
                          onClick={() => { setEmailInput(item.email); setPasswordInput(item.password); setSavePassword(true); setError(''); }}
                          className={`rounded-full border px-3 py-1 text-[11px] font-semibold transition ${
                            selected
                              ? 'border-blue-600 bg-blue-50 text-blue-700 dark:bg-blue-950/60 dark:text-blue-300'
                              : 'border-slate-200 bg-slate-50 text-slate-600 hover:border-blue-300 dark:border-slate-800 dark:bg-slate-900 dark:text-slate-300'
                          }`}
                        >
                          {item.email}
                        </button>
                      );
                    })}
                  </div>
                </div>
              )}

              {mode === 'register' && (
                <>
                  <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300">
                    Business Legal Name
                    <input
                      name="businessName"
                      required
                      minLength={2}
                      maxLength={160}
                      placeholder="Enter your business legal name"
                      className="mt-1.5 h-11 w-full rounded-xl border border-slate-300/90 bg-white px-3.5 text-sm text-slate-900 placeholder:text-slate-400 transition focus:border-blue-600 focus:outline-none focus:ring-3 focus:ring-blue-600/15 dark:border-slate-700 dark:bg-slate-950 dark:text-white"
                    />
                  </label>
                  <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300">
                    Mobile Number
                    <input
                      name="phone"
                      type="tel"
                      required
                      minLength={7}
                      maxLength={20}
                      pattern="[0-9+()\-\s]{7,20}"
                      inputMode="tel"
                      autoComplete="tel"
                      placeholder="Enter your mobile number"
                      title="Enter a valid mobile number"
                      className="mt-1.5 h-11 w-full rounded-xl border border-slate-300/90 bg-white px-3.5 text-sm text-slate-900 placeholder:text-slate-400 transition focus:border-blue-600 focus:outline-none focus:ring-3 focus:ring-blue-600/15 dark:border-slate-700 dark:bg-slate-950 dark:text-white"
                    />
                  </label>
                </>
              )}

              <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300">
                Email Address
                <input
                  name="email"
                  type="email"
                  required
                  value={emailInput}
                  onChange={(e) => {
                    const nextEmail = e.target.value;
                    setEmailInput(nextEmail);
                    const matched = savedLogins.find((s) => s.email === nextEmail.trim().toLowerCase());
                    if (matched && !passwordInput) {
                      setPasswordInput(matched.password);
                      setSavePassword(true);
                    }
                  }}
                  autoComplete="email"
                  placeholder="you@company.com"
                  className="mt-1.5 h-11 w-full rounded-xl border border-slate-300/90 bg-white px-3.5 text-sm text-slate-900 placeholder:text-slate-400 transition focus:border-blue-600 focus:outline-none focus:ring-3 focus:ring-blue-600/15 dark:border-slate-700 dark:bg-slate-950 dark:text-white"
                />
              </label>

              <div className="block text-xs font-semibold text-slate-700 dark:text-slate-300">
                <label htmlFor="ob-password">Password</label>
                <div className="relative mt-1.5">
                  <input
                    id="ob-password"
                    name="password"
                    type={showPassword ? 'text' : 'password'}
                    required
                    value={passwordInput}
                    onChange={(e) => setPasswordInput(e.target.value)}
                    minLength={PASSWORD_MIN}
                    autoComplete={mode === 'login' ? 'current-password' : 'new-password'}
                    placeholder="Enter your password"
                    aria-describedby="ob-password-help"
                    className="h-11 w-full rounded-xl border border-slate-300/90 bg-white pl-3.5 pr-11 text-sm text-slate-900 placeholder:text-slate-400 transition focus:border-blue-600 focus:outline-none focus:ring-3 focus:ring-blue-600/15 dark:border-slate-700 dark:bg-slate-950 dark:text-white"
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword((v) => !v)}
                    className="absolute inset-y-0 right-0 grid w-11 place-items-center rounded-r-xl text-slate-400 hover:text-blue-600 focus:outline-none focus-visible:ring-2 focus-visible:ring-blue-500"
                    aria-label={showPassword ? 'Hide password' : 'Show password'}
                    aria-pressed={showPassword}
                    title={showPassword ? 'Hide password' : 'Show password'}
                  >
                    {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                  </button>
                </div>
                <div id="ob-password-help" className="mt-2">
                  {mode === 'register' || passwordInput.length > 0 ? (
                    <ul className="flex flex-wrap gap-x-3.5 gap-y-1 text-[11px] font-medium">
                      {passwordChecks.map((c) => (
                        <li key={c.label} className={`inline-flex items-center gap-1 ${c.ok ? 'text-emerald-600 dark:text-emerald-400' : 'text-slate-400'}`}>
                          <CheckCircle2 className="h-3 w-3" /> {c.label}
                        </li>
                      ))}
                    </ul>
                  ) : (
                    <span className="text-[11px] font-normal text-slate-500">Minimum 8 characters required.</span>
                  )}
                </div>
              </div>

              {mode === 'register' && (
                <div className="rounded-xl border border-slate-200 bg-slate-50/80 p-3.5 text-xs text-slate-600 dark:border-slate-800 dark:bg-slate-950/60 dark:text-slate-300">
                  <div className="flex items-start gap-2.5">
                    <input
                      id="ob-terms"
                      name="termsAccepted"
                      value="true"
                      type="checkbox"
                      required
                      checked={termsAccepted}
                      disabled={!termsReviewed}
                      onChange={(event) => setTermsAccepted(event.target.checked)}
                      aria-describedby="terms-help"
                      className="mt-0.5 h-4 w-4 flex-shrink-0 rounded border-slate-300 accent-blue-600"
                    />
                    <div className="min-w-0 flex-1">
                      <label htmlFor="ob-terms" className="font-medium text-slate-700 dark:text-slate-200">I agree to the OlaiBooks Terms &amp; Conditions.</label>
                      <p id="terms-help" className="mt-0.5 text-[11px] text-slate-500 dark:text-slate-400">
                        {termsReviewed ? 'Terms reviewed. You can submit your signup.' : 'Please read the full terms before accepting.'}
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() => { setTermsCanAccept(false); setTermsOpen(true); }}
                      className="flex-shrink-0 font-semibold text-blue-600 underline underline-offset-2 hover:text-blue-700 dark:text-blue-400"
                    >
                      View terms
                    </button>
                  </div>

                  {termsOpen && (
                    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 p-4 backdrop-blur-xs" role="presentation">
                      <div className="flex max-h-[min(720px,90vh)] w-full max-w-lg flex-col overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-2xl dark:border-slate-800 dark:bg-slate-900" role="dialog" aria-modal="true" aria-labelledby="terms-title">
                        <div className="flex items-start justify-between gap-4 border-b border-slate-200 px-5 py-4 dark:border-slate-800">
                          <div>
                            <h2 id="terms-title" className="text-base font-bold text-slate-900 dark:text-white">OlaiBooks Terms &amp; Conditions</h2>
                            <p className="mt-0.5 text-[11px] text-slate-500 dark:text-slate-400">Please scroll to the end to continue.</p>
                          </div>
                          <button type="button" onClick={() => setTermsOpen(false)} className="rounded-lg px-2 py-1 text-lg leading-none text-slate-400 hover:bg-slate-100 hover:text-slate-700 dark:hover:bg-slate-800" aria-label="Close terms">×</button>
                        </div>
                        <div
                          ref={termsScrollRef}
                          onScroll={(event) => {
                            const element = event.currentTarget;
                            if (element.scrollTop + element.clientHeight >= element.scrollHeight - 8) setTermsCanAccept(true);
                          }}
                          className="min-h-0 flex-1 space-y-4 overflow-y-auto px-5 py-4 text-[13px] leading-relaxed text-slate-600 dark:text-slate-300"
                        >
                          <section>
                            <h3 className="font-bold text-slate-900 dark:text-white">1. Free trial and access</h3>
                            <p className="mt-1">OlaiBooks provides a full-featured 15-day free trial for your business account. At the end of the trial, access will be blocked unless a paid subscription is active. Your saved billing data remains yours, subject to the applicable backup and retention policies.</p>
                          </section>
                          <section>
                            <h3 className="font-bold text-slate-900 dark:text-white">2. Pricing and maintenance</h3>
                            <p className="mt-1">After the trial, pricing is ₹8,000 as a one-time Offline POS setup/license fee, plus ₹1,200 per month for maintenance. The maintenance period keeps your billing access, software updates, cloud backup, and support active.</p>
                          </section>
                          <section>
                            <h3 className="font-bold text-slate-900 dark:text-white">3. Billing and support</h3>
                            <p className="mt-1">A paid and active subscription is required for continued access to OlaiBooks billing features. Support is provided for account access, billing use, updates, and the included cloud backup service while maintenance is active.</p>
                          </section>
                          <section>
                            <h3 className="font-bold text-slate-900 dark:text-white">4. Account responsibility</h3>
                            <p className="mt-1">You are responsible for providing accurate business information, protecting your sign-in details, and ensuring that people using your workspace follow these terms.</p>
                          </section>
                          <section>
                            <h3 className="font-bold text-slate-900 dark:text-white">5. Acceptance</h3>
                            <p className="mt-1">By selecting “I have read and agree”, you confirm that you understand the trial period, pricing, payment requirement, billing access, maintenance, and support terms.</p>
                          </section>
                          <p className="border-t border-slate-200 pt-3 text-[11px] text-slate-500 dark:border-slate-800 dark:text-slate-400">Terms version: v1</p>
                        </div>
                        <div className="flex flex-col-reverse gap-2 border-t border-slate-200 px-5 py-4 sm:flex-row sm:justify-end dark:border-slate-800">
                          <button type="button" onClick={() => setTermsOpen(false)} className="rounded-lg border border-slate-300 px-4 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:text-slate-200 dark:hover:bg-slate-800">Cancel</button>
                          <button
                            type="button"
                            disabled={!termsCanAccept}
                            onClick={() => { setTermsReviewed(true); setTermsAccepted(true); setTermsOpen(false); }}
                            className="rounded-lg bg-blue-600 px-4 py-2 text-xs font-bold text-white hover:bg-blue-700 disabled:cursor-not-allowed disabled:opacity-50"
                          >
                            {termsCanAccept ? 'I have read and agree' : 'Scroll to read all terms'}
                          </button>
                        </div>
                      </div>
                    </div>
                  )}
                </div>
              )}

              {mode === 'login' && (
                <div className="flex items-center justify-between gap-2 pt-1">
                  <label className="inline-flex cursor-pointer items-center gap-2 text-xs font-medium text-slate-600 select-none dark:text-slate-300">
                    <input
                      type="checkbox"
                      checked={savePassword}
                      onChange={(e) => setSavePassword(e.target.checked)}
                      className="h-4 w-4 rounded border-slate-300 accent-blue-600"
                    />
                    <span>Save password on this device</span>
                  </label>
                  {savedLogins.some((s) => s.email === emailInput.trim().toLowerCase()) && (
                    <button
                      type="button"
                      onClick={() => {
                        const target = emailInput.trim().toLowerCase();
                        void clearSavedLogin(target).then(() => {
                          setSavedLogins((prev) => prev.filter((s) => s.email !== target));
                          setPasswordInput('');
                          setSavePassword(false);
                        });
                      }}
                      className="cursor-pointer text-[11px] font-semibold text-rose-600 hover:text-rose-700"
                    >
                      Forget saved
                    </button>
                  )}
                </div>
              )}

              {error && (
                <p role="alert" className="rounded-xl border border-rose-200 bg-rose-50 px-3.5 py-3 text-xs font-medium text-rose-700 dark:border-rose-900/50 dark:bg-rose-950/50 dark:text-rose-300">
                  {error}
                </p>
              )}

              <div className="space-y-2.5 pt-2">
                <button
                  disabled={busy}
                  className="h-11 w-full cursor-pointer rounded-xl bg-[#0066ff] px-5 text-sm font-semibold text-white shadow-sm transition-all hover:bg-[#0047c2] active:scale-[0.99] disabled:opacity-50"
                >
                  {busy
                    ? 'Authenticating Workspace…'
                    : mode === 'login'
                    ? (nativeApp ? 'Sign in' : 'Sign in to Offline POS')
                    : 'Start 15-Day Free Trial'}
                </button>

                {canOfflineSignIn && (
                  <button
                    type="button"
                    disabled={busy}
                    onClick={() => void handleDirectOfflineLogin()}
                    className="inline-flex h-11 w-full cursor-pointer items-center justify-center gap-2 rounded-xl border border-slate-200 bg-slate-50 px-5 text-xs font-semibold text-slate-700 transition hover:bg-slate-100 disabled:opacity-50 dark:border-slate-800 dark:bg-slate-950 dark:text-slate-200 dark:hover:bg-slate-800"
                  >
                    <WifiOff className="h-3.5 w-3.5 text-emerald-600" />
                    <span>Sign in offline (use saved device login)</span>
                  </button>
                )}
              </div>
            </form>

            {!canRegister && (
              <p className="mt-6 border-t border-slate-100 pt-5 text-center text-xs text-slate-500 dark:border-slate-800 dark:text-slate-400">
                New to OlaiBooks? Create your account on the OlaiBooks website, then sign in here.
              </p>
            )}
          </div>
        </div>

        {/* Subtle Footer */}
        <div className="mx-auto flex w-full max-w-[460px] items-center justify-between pt-2 text-[11px] text-slate-400 dark:text-slate-500">
          <span className="inline-flex items-center gap-1.5"><Lock className="h-3 w-3" /> AES-256 encrypted local vault</span>
          <span>OlaiBooks POS</span>
        </div>
      </section>

      {/* Left (on desktop): SaaS Brand Showcase Panel */}
      <aside
        className="relative hidden flex-col justify-between overflow-hidden border-r border-slate-800/60 p-10 text-white lg:order-1 lg:flex xl:p-14"
        style={{
          background:
            'radial-gradient(70% 55% at 85% 0%, rgba(0, 102, 255, 0.28), transparent 70%), linear-gradient(180deg, #0b1530 0%, #070d1f 100%)',
        }}
      >
        <div className="relative z-10 max-w-lg">
          <span className="inline-flex items-center gap-2 rounded-full border border-white/15 bg-white/5 px-3 py-1 text-[11px] font-medium tracking-wide text-blue-200">
            <Sparkles className="h-3 w-3 text-blue-400" /> OFFLINE-FIRST GST BILLING
          </span>
          <h2 className="mt-5 text-3xl font-semibold leading-tight tracking-tight text-white xl:text-[36px]">
            Billing that never stops — even when the internet does.
          </h2>
          <p className="mt-3 text-sm leading-relaxed text-slate-300">
            From palm leaves to digital accounting. Ring up GST bills in seconds on Windows, Android, Mac, or web.
          </p>

          <ul className="mt-8 space-y-4">
            <li className="flex items-start gap-3">
              <span className="mt-0.5 flex h-7 w-7 shrink-0 items-center justify-center rounded-lg border border-white/10 bg-white/5 text-blue-300">
                <WifiOff className="h-3.5 w-3.5" />
              </span>
              <div>
                <b className="block text-sm font-medium text-white">Works 100% offline</b>
                <span className="text-xs text-slate-400">Keep billing during power cuts or slow networks; syncs automatically later.</span>
              </div>
            </li>
            <li className="flex items-start gap-3">
              <span className="mt-0.5 flex h-7 w-7 shrink-0 items-center justify-center rounded-lg border border-white/10 bg-white/5 text-emerald-300">
                <ShieldCheck className="h-3.5 w-3.5" />
              </span>
              <div>
                <b className="block text-sm font-medium text-white">Encrypted on your device</b>
                <span className="text-xs text-slate-400">AES-256 local vault with counter lock, backups, and optional cloud sync.</span>
              </div>
            </li>
          </ul>
        </div>

        {/* Framed Product Preview */}
        <div className="relative z-10 mt-10 overflow-hidden rounded-xl border border-white/15 bg-slate-900/60 shadow-2xl">
          <div className="flex items-center gap-1.5 border-b border-white/10 bg-white/5 px-3.5 py-2">
            <span className="h-2 w-2 rounded-full bg-white/25" />
            <span className="h-2 w-2 rounded-full bg-white/25" />
            <span className="h-2 w-2 rounded-full bg-white/25" />
            <span className="ml-2 text-[11px] font-medium text-slate-400">olaibooks · New Bill · Offline</span>
          </div>
          <img
            src="/landing/pos-billing-900.webp"
            alt="OlaiBooks Offline POS billing workspace"
            className="block h-auto w-full object-cover"
          />
        </div>
      </aside>
    </div>
  );
}

const LOCK_MESSAGES: Record<string, string> = {
  expired: 'Your subscription has ended. Connect to the internet and renew to keep billing. Your saved bills are safe on this device.',
  revoked: 'This workspace’s access was stopped (subscription ended, suspended or account disabled). Contact your administrator. Your saved bills are safe on this device.',
  session: 'Your session ended. Please sign in again.',
  clock: 'Your device date/time looks wrong. Fix the date and time, then sign in with internet once.',
};

export default function LoginPage() {
  return (
    <main className="min-h-screen bg-white dark:bg-slate-950">
      <React.Suspense fallback={<div className="flex min-h-screen items-center justify-center text-sm text-slate-500">Loading OlaiBooks Portal…</div>}>
        <LoginFormContent />
      </React.Suspense>
    </main>
  );
}
