'use client';

import * as React from 'react';
import { BrandLogo } from '@/components/ui/brand-logo';
import {
  Activity, AlertCircle, ArrowDownToLine, Building2, CheckCircle2, Clock, CloudOff, Database, Eye, EyeOff, KeyRound,
  LayoutGrid, Lock, LogOut, Menu, Package, Plus, RefreshCw, Rocket, Search, ShieldCheck, SlidersHorizontal, Trash2, UserCog, Users, Wifi, X,
} from 'lucide-react';
import {
  BUSINESS_CATEGORY_PRESETS,
  FEATURE_TOGGLE_DEFS,
  WEBHOOK_FIELD_PRESETS,
  defaultConfigForCategory,
  resolveTenantAppConfig,
  type BusinessCategoryPreset,
  type TenantAppConfig,
  type TenantFeatureToggles,
  type TenantWebhookConfig,
  type TenantWebhookFieldMapping,
} from '@/lib/tenant-config';
import { BUSINESS_DOMAINS } from '@/lib/business-domains';
import { cn } from '@/lib/utils';
import { clearSavedLogin, loadSavedLogins, saveDeviceLogin } from '@/lib/saved-credentials';
import { ToastProvider, useNotify } from '@/components/ui/toast-provider';
import { Avatar, Btn, EmptyState, Field, inputCls, Pill, relativeTime, SidePanel, StatStrip } from '@/components/crm/crm-ui';
import { ask } from '@/components/ui/ask';

/* ------------------------------------------------------------------ */
/* Admin session + API                                                 */
/* ------------------------------------------------------------------ */

const SESSION_KEY = 'olaibooks_admin_session';
const ADMIN_API_BASE = `${(process.env.NEXT_PUBLIC_API_URL || '/api/v1').replace(/\/+$/, '')}/admin-bridge`;
type AdminSession = { token: string; adminId: string; expiresAt: string };

function readSession(): AdminSession | null {
  try {
    const s = JSON.parse(sessionStorage.getItem(SESSION_KEY) || 'null') as AdminSession | null;
    return s && new Date(s.expiresAt).getTime() > Date.now() ? s : null;
  } catch { return null; }
}

class AdminAuthError extends Error {}

async function adminApi<T = any>(session: AdminSession, path: string, init?: RequestInit): Promise<T> {
  const res = await fetch(`${ADMIN_API_BASE}${path}`, {
    ...init,
    headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${session.token}`, ...(init?.headers || {}) },
  });
  if (res.status === 401) throw new AdminAuthError('Your admin session ended. Please sign in again.');
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(Array.isArray(data.message) ? data.message.join(', ') : data.message || `Request failed (${res.status})`);
  return data as T;
}

const PASSWORD_RULES = (p: string) => [
  { label: '8+ characters', ok: p.length >= 8 },
  { label: 'A letter', ok: /[A-Za-z]/.test(p) },
  { label: 'A number', ok: /\d/.test(p) },
];

function PasswordInput({ value, onChange, placeholder, autoComplete, id }: { value: string; onChange: (v: string) => void; placeholder?: string; autoComplete?: string; id?: string }) {
  const [show, setShow] = React.useState(false);
  return (
    <div className="relative">
      <input id={id} type={show ? 'text' : 'password'} value={value} onChange={(e) => onChange(e.target.value)} placeholder={placeholder} autoComplete={autoComplete} className={cn(inputCls, 'pr-10')} />
      <button type="button" onClick={() => setShow((v) => !v)} aria-label={show ? 'Hide password' : 'Show password'} aria-pressed={show} className="absolute inset-y-0 right-0 grid w-9 place-items-center text-silver-500 hover:text-blue-600">
        {show ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
      </button>
    </div>
  );
}

function generatePassword() {
  const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnopqrstuvwxyz23456789';
  const bytes = crypto.getRandomValues(new Uint8Array(10));
  return `${Array.from(bytes, (b) => chars[b % chars.length]).join('')}7k`;
}

function downloadJson(name: string, data: unknown) {
  const blob = new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url; a.download = name; a.click();
  setTimeout(() => URL.revokeObjectURL(url), 2000);
}

/* ------------------------------------------------------------------ */
/* Login                                                               */
/* ------------------------------------------------------------------ */

function AdminLogin({ onLogin }: { onLogin: (s: AdminSession) => void }) {
  const [adminId, setAdminId] = React.useState('');
  const [password, setPassword] = React.useState('');
  const [saveLogin, setSaveLogin] = React.useState(false);
  const [hasSaved, setHasSaved] = React.useState(false);
  const [error, setError] = React.useState('');
  const [busy, setBusy] = React.useState(false);

  React.useEffect(() => {
    let cancelled = false;
    void loadSavedLogins('admin').then((accounts) => {
      if (cancelled || !accounts.length) return;
      setAdminId((prev) => prev || accounts[0].email);
      setPassword((prev) => prev || accounts[0].password);
      setSaveLogin(true);
      setHasSaved(true);
    });
    return () => { cancelled = true; };
  }, []);

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    if (password.length < 8) { setError('Admin password has at least 8 characters.'); return; }
    setBusy(true);
    try {
      const res = await fetch(`${ADMIN_API_BASE}/login`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ adminId: adminId.trim(), password }) });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data.message || 'Could not sign in.');
      if (saveLogin) await saveDeviceLogin(adminId.trim(), password, 'admin');
      else await clearSavedLogin(undefined, 'admin');
      const session: AdminSession = { token: data.token, adminId: data.adminId, expiresAt: data.expiresAt };
      sessionStorage.setItem(SESSION_KEY, JSON.stringify(session));
      onLogin(session);
    } catch (err) {
      setError(err instanceof TypeError ? 'Can’t reach the OlaiBooks API. Check that the server is running.' : (err as Error).message);
    } finally {
      setBusy(false);
    }
  };

  return (
    <main className="grid min-h-screen place-items-center bg-gradient-to-br from-navy-900 via-navy-800 to-blue-700 px-4 py-10">
      <form onSubmit={submit} autoComplete="on" className="w-full max-w-sm rounded-2xl bg-white p-7 shadow-2xl">
        <div className="mb-6 flex items-center gap-3">
          <span className="grid h-11 w-11 place-items-center rounded-xl bg-gradient-to-br from-blue-600 to-navy-800 text-white shadow-lg"><ShieldCheck className="h-5 w-5" /></span>
          <div>
            <h1 className="text-[19px] font-extrabold text-slate-900">OlaiBooks Admin</h1>
            <p className="text-[12px] text-silver-600">Platform control — authorised staff only</p>
          </div>
        </div>
        <div className="space-y-3">
          <Field label="Admin ID"><input name="username" className={inputCls} value={adminId} onChange={(e) => setAdminId(e.target.value)} autoComplete="username" autoFocus required /></Field>
          <Field label="Password"><PasswordInput value={password} onChange={setPassword} autoComplete="current-password" placeholder="At least 8 characters" /></Field>
          <div className="flex items-center justify-between pt-0.5 text-[12px]">
            <label className="inline-flex cursor-pointer items-center gap-2 font-medium text-slate-700 select-none">
              <input type="checkbox" checked={saveLogin} onChange={(e) => setSaveLogin(e.target.checked)} className="h-4 w-4 accent-blue-600" />
              <span>Save login on this browser</span>
            </label>
            {hasSaved && (
              <button
                type="button"
                onClick={() => {
                  void clearSavedLogin(undefined, 'admin').then(() => {
                    setHasSaved(false);
                    setSaveLogin(false);
                    setPassword('');
                  });
                }}
                className="font-semibold text-rose-600 hover:underline"
              >
                Forget saved
              </button>
            )}
          </div>
        </div>
        {error && <p role="alert" className="mt-3 flex items-start gap-2 rounded-md border border-rose-200 bg-rose-50 px-3 py-2 text-[12px] font-medium text-rose-700"><AlertCircle className="mt-0.5 h-3.5 w-3.5 flex-shrink-0" />{error}</p>}
        <Btn type="submit" variant="primary" disabled={busy || !adminId || !password} className="mt-5 h-10 w-full">{busy ? <RefreshCw className="h-4 w-4 animate-spin" /> : <Lock className="h-4 w-4" />} Sign in securely</Btn>
        <p className="mt-4 text-center text-[11px] leading-relaxed text-silver-500">Credentials are set in <code className="rounded bg-silver-100 px-1">apps/api/.env</code> (ADMIN_ID, ADMIN_PASSWORD). 5 wrong attempts lock sign-in for 15 minutes.</p>
      </form>
    </main>
  );
}

/* ------------------------------------------------------------------ */
/* Sections                                                            */
/* ------------------------------------------------------------------ */

type Section = 'overview' | 'members' | 'subscriptions' | 'client-setup' | 'versions' | 'backups' | 'security';
const NAV: Array<{ id: Section; label: string; icon: React.ComponentType<{ className?: string }> }> = [
  { id: 'overview', label: 'Overview', icon: LayoutGrid },
  { id: 'members', label: 'Members & sign-ins', icon: Users },
  { id: 'subscriptions', label: 'Subscriptions', icon: Building2 },
  { id: 'client-setup', label: 'Client setup & toggles', icon: SlidersHorizontal },
  { id: 'versions', label: 'App versions', icon: Rocket },
  { id: 'backups', label: 'Backups & data', icon: Database },
  { id: 'security', label: 'Security', icon: ShieldCheck },
];

const DAY = 864e5;

function SectionCard({ title, subtitle, actions, children, className }: { title: string; subtitle?: string; actions?: React.ReactNode; children: React.ReactNode; className?: string }) {
  return (
    <section className={cn('overflow-hidden rounded-xl border border-silver-200 bg-white shadow-sm', className)}>
      <header className="flex flex-wrap items-center justify-between gap-2 border-b border-silver-200 bg-gradient-to-b from-white to-silver-50 px-4 py-3">
        <div><h2 className="text-[14px] font-extrabold text-slate-900">{title}</h2>{subtitle && <p className="text-[12px] text-silver-600">{subtitle}</p>}</div>
        {actions && <div className="flex flex-wrap gap-2">{actions}</div>}
      </header>
      {children}
    </section>
  );
}

function Table({ head, children }: { head: string[]; children: React.ReactNode }) {
  return (
    <div className="overflow-x-auto">
      <table className="w-full min-w-[760px] border-collapse text-left text-[13px]">
        <thead><tr className="border-b border-silver-200 bg-silver-50">{head.map((h) => <th key={h} className="px-4 py-2.5 text-[11px] font-bold uppercase tracking-wider text-silver-600">{h}</th>)}</tr></thead>
        <tbody>{children}</tbody>
      </table>
    </div>
  );
}

function AdminApp({ session, onLogout }: { session: AdminSession; onLogout: () => void }) {
  const notify = useNotify();
  const [section, setSection] = React.useState<Section>('overview');
  const [navOpen, setNavOpen] = React.useState(false);
  const [overview, setOverview] = React.useState<any>(null);
  const [members, setMembers] = React.useState<any[]>([]);
  const [releases, setReleases] = React.useState<any[]>([]);
  const [backups, setBackups] = React.useState<any[]>([]);
  const [loading, setLoading] = React.useState(true);

  const call = React.useCallback(async <T,>(path: string, init?: RequestInit) => {
    try {
      return await adminApi<T>(session, path, init);
    } catch (e) {
      if (e instanceof AdminAuthError) { notify('warning', 'Signed out', e.message); onLogout(); }
      throw e;
    }
  }, [session, notify, onLogout]);

  const load = React.useCallback(async () => {
    setLoading(true);
    try {
      const [o, m, r, b] = await Promise.all([
        call<any>('/overview'), call<any>('/members'), call<any>('/releases'), call<any>('/backups/summary'),
      ]);
      setOverview(o); setMembers(m.members || []); setReleases(r.releases || []); setBackups(b.tenants || []);
    } catch (e) {
      if (!(e instanceof AdminAuthError)) notify('error', 'Couldn’t load admin data', (e as Error).message);
    } finally {
      setLoading(false);
    }
  }, [call, notify]);

  React.useEffect(() => { void load(); }, [load]);

  // Auto sign-out when the 8-hour session ends
  React.useEffect(() => {
    const ms = new Date(session.expiresAt).getTime() - Date.now();
    const t = window.setTimeout(() => { notify('info', 'Admin session ended', 'Please sign in again.'); onLogout(); }, Math.max(0, ms));
    return () => window.clearTimeout(t);
  }, [session.expiresAt, notify, onLogout]);

  const onlineToday = members.filter((m) => m.lastLoginAt && Date.now() - new Date(m.lastLoginAt).getTime() < DAY).length;
  const offlineUsers = members.filter((m) => m.usesOfflineApp).length;

  return (
    <div className="flex min-h-screen bg-silver-50 text-slate-900">
      {/* Sidebar */}
      <aside className={cn('fixed inset-y-0 left-0 z-40 flex w-60 flex-col bg-gradient-to-b from-navy-900 to-navy-800 text-white transition-transform lg:static lg:translate-x-0', navOpen ? 'translate-x-0' : '-translate-x-full')}>
        <div className="flex h-14 items-center gap-2.5 border-b border-white/10 px-4">
          <BrandLogo className="h-8 w-8" />
          <div className="leading-tight"><b className="block text-[14px]">OlaiBooks</b><span className="text-[10px] font-bold uppercase tracking-[0.14em] text-silver-300">Admin console</span></div>
          <button type="button" className="ml-auto grid h-8 w-8 place-items-center rounded hover:bg-white/10 lg:hidden" onClick={() => setNavOpen(false)} aria-label="Close menu"><X className="h-4 w-4" /></button>
        </div>
        <nav className="flex-1 space-y-0.5 p-2.5">
          {NAV.map((n) => (
            <button key={n.id} type="button" onClick={() => { setSection(n.id); setNavOpen(false); }} className={cn('flex w-full items-center gap-2.5 rounded-md px-3 py-2 text-left text-[13px] font-semibold transition-colors', section === n.id ? 'bg-white text-navy-800 shadow' : 'text-silver-200 hover:bg-white/10 hover:text-white')}>
              <n.icon className="h-4 w-4" /> {n.label}
            </button>
          ))}
        </nav>
        <div className="border-t border-white/10 p-3 text-[11px] text-silver-300">
          <div className="flex items-center gap-1.5"><Clock className="h-3.5 w-3.5" /> Session ends {relativeTime(session.expiresAt)}</div>
        </div>
      </aside>
      {navOpen && <button type="button" aria-label="Close menu" className="fixed inset-0 z-30 bg-navy-900/40 lg:hidden" onClick={() => setNavOpen(false)} />}

      {/* Main */}
      <div className="flex min-w-0 flex-1 flex-col">
        <header className="sticky top-0 z-20 flex h-14 items-center gap-3 border-b border-silver-200 bg-white/95 px-4 backdrop-blur">
          <button type="button" className="grid h-9 w-9 place-items-center rounded-md border border-silver-300 lg:hidden" onClick={() => setNavOpen(true)} aria-label="Open menu"><Menu className="h-4 w-4" /></button>
          <h1 className="text-[16px] font-extrabold">{NAV.find((n) => n.id === section)?.label}</h1>
          <div className="ml-auto flex items-center gap-2">
            <Btn variant="ghost" onClick={() => void load()} disabled={loading}><RefreshCw className={cn('h-4 w-4', loading && 'animate-spin')} /> <span className="hidden sm:inline">Refresh</span></Btn>
            <span className="hidden items-center gap-2 rounded-full bg-silver-100 py-1 pl-1 pr-3 text-[12px] font-semibold sm:flex"><Avatar name={session.adminId} size={24} /> {session.adminId}</span>
            <Btn variant="secondary" onClick={onLogout}><LogOut className="h-4 w-4" /> <span className="hidden sm:inline">Sign out</span></Btn>
          </div>
        </header>

        <main className="mx-auto w-full max-w-[1500px] flex-1 p-4 sm:p-6">
          {section === 'overview' && <OverviewSection overview={overview} members={members} onlineToday={onlineToday} offlineUsers={offlineUsers} go={setSection} />}
          {section === 'members' && <MembersSection members={members} call={call} reload={load} />}
          {section === 'subscriptions' && <SubscriptionsSection overview={overview} call={call} reload={load} />}
          {section === 'client-setup' && <ClientSetupSection overview={overview} call={call} reload={load} />}
          {section === 'versions' && <VersionsSection releases={releases} call={call} reload={load} />}
          {section === 'backups' && <BackupsSection tenants={backups} call={call} />}
          {section === 'security' && <SecuritySection session={session} />}
        </main>
      </div>
    </div>
  );
}

type Call = <T>(path: string, init?: RequestInit) => Promise<T>;

function OverviewSection({ overview, members, onlineToday, offlineUsers, go }: { overview: any; members: any[]; onlineToday: number; offlineUsers: number; go: (s: Section) => void }) {
  const t = overview?.totals || {};
  const expiring = (overview?.tenants || []).filter((tn: any) => {
    const end = tn.subscriptions?.[0]?.currentPeriodEnd;
    return end && new Date(end).getTime() - Date.now() < 7 * DAY;
  });
  return (
    <div className="space-y-5">
      <StatStrip items={[
        { label: 'Businesses', value: t.tenants ?? '—', hint: `${t.activeTenants ?? 0} active · ${t.suspendedTenants ?? 0} suspended` },
        { label: 'Members', value: members.length, hint: `${onlineToday} signed in online today`, tone: 'silver' },
        { label: 'Offline app users', value: offlineUsers, hint: 'Members billing from the installed app', tone: 'amber' },
        { label: 'Websites connected', value: t.connectedWebsites ?? '—', hint: `${t.pendingOrders ?? 0} pending orders in delivery inbox`, tone: 'green' },
      ]} />
      <div className="grid gap-5 xl:grid-cols-2">
        <SectionCard title="Subscriptions needing attention" subtitle="Ending within 7 days or already expired" actions={<Btn onClick={() => go('subscriptions')}>Manage</Btn>}>
          {expiring.length ? (
            <ul>{expiring.slice(0, 8).map((tn: any) => { const end = tn.subscriptions[0].currentPeriodEnd; const expired = new Date(end).getTime() < Date.now(); return (
              <li key={tn.id} className="flex items-center justify-between gap-3 border-b border-silver-100 px-4 py-2.5 last:border-0">
                <span className="font-semibold">{tn.name}</span>
                <Pill tone={expired ? 'red' : 'amber'}>{expired ? 'Expired' : 'Ends'} {relativeTime(end)}</Pill>
              </li>
            ); })}</ul>
          ) : <p className="px-4 py-6 text-center text-[13px] text-silver-600">All subscriptions are healthy.</p>}
        </SectionCard>
        <SectionCard title="Recent sign-ins" subtitle="Online sign-ins and offline app syncs" actions={<Btn onClick={() => go('members')}>All members</Btn>}>
          <ul>{[...members].filter((m) => m.lastLoginAt || m.lastOfflineSyncAt).sort((a, b) => String(b.lastLoginAt || b.lastOfflineSyncAt).localeCompare(String(a.lastLoginAt || a.lastOfflineSyncAt))).slice(0, 8).map((m) => (
            <li key={m.id} className="flex items-center gap-3 border-b border-silver-100 px-4 py-2.5 last:border-0">
              <Avatar name={`${m.firstName} ${m.lastName}`} size={28} />
              <div className="min-w-0 flex-1"><div className="truncate font-semibold">{m.firstName} {m.lastName}</div><div className="truncate text-[12px] text-silver-600">{m.tenants?.[0]?.name || m.email}</div></div>
              <div className="text-right text-[11px] text-silver-600">
                {m.lastLoginAt && <div className="flex items-center justify-end gap-1"><Wifi className="h-3 w-3 text-emerald-600" /> {relativeTime(m.lastLoginAt)}</div>}
                {m.lastOfflineSyncAt && <div className="flex items-center justify-end gap-1"><CloudOff className="h-3 w-3 text-amber-600" /> synced {relativeTime(m.lastOfflineSyncAt)}</div>}
              </div>
            </li>
          ))}</ul>
          {!members.some((m) => m.lastLoginAt || m.lastOfflineSyncAt) && <p className="px-4 py-6 text-center text-[13px] text-silver-600">No sign-ins recorded yet.</p>}
        </SectionCard>
      </div>
    </div>
  );
}

function MembersSection({ members, call, reload }: { members: any[]; call: Call; reload: () => Promise<void> }) {
  const notify = useNotify();
  const [filter, setFilter] = React.useState<'all' | 'online' | 'offline' | 'disabled'>('all');
  const [q, setQ] = React.useState('');
  const [editing, setEditing] = React.useState<any>(null);
  const [form, setForm] = React.useState({ email: '', firstName: '', lastName: '', phone: '', password: '', isActive: true });
  const [saving, setSaving] = React.useState(false);
  const [deletingId, setDeletingId] = React.useState<string | null>(null);

  const list = members.filter((m) => {
    const text = `${m.firstName} ${m.lastName} ${m.email} ${m.tenants?.map((t: any) => t.name).join(' ')}`.toLowerCase();
    if (q && !text.includes(q.toLowerCase())) return false;
    if (filter === 'online') return m.lastLoginAt && Date.now() - new Date(m.lastLoginAt).getTime() < DAY;
    if (filter === 'offline') return m.usesOfflineApp;
    if (filter === 'disabled') return !m.isActive;
    return true;
  });

  const open = (m: any) => { setEditing(m); setForm({ email: m.email, firstName: m.firstName, lastName: m.lastName, phone: m.phone || '', password: '', isActive: m.isActive }); };

  const save = async () => {
    if (form.password && !PASSWORD_RULES(form.password).every((r) => r.ok)) { notify('warning', 'Password too weak', 'Use 8+ characters with a letter and a number.'); return; }
    setSaving(true);
    try {
      const body: Record<string, unknown> = {};
      if (form.email !== editing.email) body.email = form.email;
      if (form.firstName !== editing.firstName) body.firstName = form.firstName;
      if (form.lastName !== editing.lastName) body.lastName = form.lastName;
      if (form.phone !== (editing.phone || '')) body.phone = form.phone;
      if (form.isActive !== editing.isActive) body.isActive = form.isActive;
      if (form.password) body.password = form.password;
      if (!Object.keys(body).length) { notify('info', 'Nothing changed'); return; }
      const res = await call<any>(`/users/${editing.id}`, { method: 'PATCH', body: JSON.stringify(body) });
      notify('success', 'Member updated', res.message);
      setEditing(null);
      await reload();
    } catch (e) {
      notify('error', 'Update failed', (e as Error).message);
    } finally {
      setSaving(false);
    }
  };

  const removeMember = async (m: any) => {
    const warn = m.isPlatformAdmin ? '\n\nWarning: this user is marked Platform admin.' : '';
    if (!await ask(`Delete member ${m.firstName} ${m.lastName}?`, { text: `${m.email}\n\nThis permanently removes their sign-in account.${warn}`, yes: 'Delete member', danger: true })) return;
    setDeletingId(m.id);
    try {
      const res = await call<any>(`/users/${m.id}`, { method: 'DELETE' });
      notify('success', 'Member deleted', res.message || `${m.email} deleted.`);
      if (editing?.id === m.id) setEditing(null);
      await reload();
    } catch (e) {
      notify('error', 'Delete failed', (e as Error).message);
    } finally {
      setDeletingId(null);
    }
  };

  return (
    <SectionCard
      title={`${list.length} member${list.length === 1 ? '' : 's'}`}
      subtitle="Online sign-ins come from the API; offline activity comes from bills synced by the installed app"
      actions={(
        <>
          <div className="relative"><Search className="pointer-events-none absolute left-2.5 top-1/2 h-4 w-4 -translate-y-1/2 text-silver-400" /><input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search name, email, business" className={cn(inputCls, 'w-60 pl-8')} /></div>
          <div className="inline-flex rounded-md border border-silver-300 bg-white p-0.5">
            {([['all', 'All'], ['online', 'Online today'], ['offline', 'Offline app'], ['disabled', 'Disabled']] as const).map(([id, label]) => (
              <button key={id} type="button" onClick={() => setFilter(id)} className={cn('rounded px-2.5 py-1 text-[12px] font-semibold', filter === id ? 'bg-blue-600 text-white' : 'text-silver-700 hover:bg-silver-100')}>{label}</button>
            ))}
          </div>
        </>
      )}
    >
      {list.length ? (
        <Table head={['Member', 'Business & role', 'Status', 'Terms', 'Last online sign-in', 'Offline app', 'Subscription', '']}>
          {list.map((m) => {
            const t = m.tenants?.[0];
            const sub = t?.subscription;
            return (
              <tr key={m.id} className="border-b border-silver-100 last:border-0 hover:bg-blue-50/40">
                <td className="px-4 py-2.5"><div className="flex items-center gap-2.5"><Avatar name={`${m.firstName} ${m.lastName}`} /><div className="min-w-0"><div className="font-semibold">{m.firstName} {m.lastName} {m.isPlatformAdmin && <Pill tone="indigo">Platform admin</Pill>}</div><div className="text-[12px] text-silver-600">{m.email}</div></div></div></td>
                <td className="px-4 py-2.5">{t ? <><div className="font-medium">{t.name}</div><div className="text-[12px] text-silver-600">{t.role}{m.tenants.length > 1 ? ` · +${m.tenants.length - 1} more` : ''}</div></> : <span className="text-silver-400">—</span>}</td>
                <td className="px-4 py-2.5">{m.isActive ? <Pill tone="green">Active</Pill> : <Pill tone="red">Disabled</Pill>}</td>
                <td className="px-4 py-2.5 text-[12px]">{m.termsAcceptedAt ? <span className="inline-flex flex-col"><Pill tone="green">Accepted</Pill><span className="mt-0.5 text-silver-500">{m.termsVersion || 'v1'} · {new Date(m.termsAcceptedAt).toLocaleDateString('en-IN')}</span></span> : <Pill tone="amber">Not recorded</Pill>}</td>
                <td className="px-4 py-2.5 text-[12px]">{m.lastLoginAt ? <span className="inline-flex items-center gap-1"><Wifi className="h-3.5 w-3.5 text-emerald-600" />{relativeTime(m.lastLoginAt)}</span> : <span className="text-silver-400">Never</span>}</td>
                <td className="px-4 py-2.5 text-[12px]">{m.usesOfflineApp ? <span className="inline-flex flex-col"><span className="inline-flex items-center gap-1 font-semibold text-amber-700"><CloudOff className="h-3.5 w-3.5" />{t?.offline?.bills || 0} bills synced</span><span className="text-silver-500">last {relativeTime(m.lastOfflineSyncAt)}</span></span> : <span className="text-silver-400">Not used</span>}</td>
                <td className="px-4 py-2.5 text-[12px]">{sub ? <><Pill tone={sub.status === 'ACTIVE' ? 'blue' : 'amber'}>{sub.plan?.name} · {sub.status}</Pill><div className="mt-0.5 text-silver-500">till {new Date(sub.currentPeriodEnd).toLocaleDateString('en-IN')}</div></> : '—'}</td>
                <td className="px-4 py-2.5 text-right">
                  <div className="flex justify-end gap-1.5">
                    <Btn className="h-8" onClick={() => open(m)}><UserCog className="h-3.5 w-3.5" /> Edit sign-in</Btn>
                    <Btn className="h-8" variant="danger" disabled={deletingId === m.id} onClick={() => void removeMember(m)}><Trash2 className="h-3.5 w-3.5" /> Delete</Btn>
                  </div>
                </td>
              </tr>
            );
          })}
        </Table>
      ) : <EmptyState title="No members match" body="Try another filter or search." />}

      <SidePanel open={Boolean(editing)} onClose={() => setEditing(null)} title={editing ? `${editing.firstName} ${editing.lastName}` : ''} subtitle="Edit sign-in details and access" footer={<><Btn onClick={() => setEditing(null)}>Cancel</Btn><Btn variant="primary" onClick={() => void save()} disabled={saving}>{saving ? 'Saving…' : 'Save changes'}</Btn></>}>
        <div className="space-y-3 rounded-xl border border-silver-200 bg-white p-4 shadow-sm">
          <div className="grid gap-3 sm:grid-cols-2">
            <Field label="First name"><input className={inputCls} value={form.firstName} onChange={(e) => setForm({ ...form, firstName: e.target.value })} /></Field>
            <Field label="Last name"><input className={inputCls} value={form.lastName} onChange={(e) => setForm({ ...form, lastName: e.target.value })} /></Field>
          </div>
          <Field label="Sign-in email"><input className={inputCls} type="email" value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })} /></Field>
          <Field label="Mobile"><input className={inputCls} value={form.phone} onChange={(e) => setForm({ ...form, phone: e.target.value })} /></Field>
          <Field label="Reset password (leave empty to keep)">
            <div className="flex gap-2"><div className="flex-1"><PasswordInput value={form.password} onChange={(v) => setForm({ ...form, password: v })} placeholder="New password" autoComplete="new-password" /></div><Btn onClick={() => setForm({ ...form, password: generatePassword() })}><KeyRound className="h-4 w-4" /> Generate</Btn></div>
            {form.password && <div className="mt-1 flex gap-3 text-[11px] font-semibold">{PASSWORD_RULES(form.password).map((r) => <span key={r.label} className={r.ok ? 'text-emerald-600' : 'text-silver-400'}>✓ {r.label}</span>)}</div>}
          </Field>
          <label className="flex items-center justify-between rounded-lg border border-silver-200 bg-silver-50 px-3 py-2.5">
            <span><b className="block text-[13px]">Allow sign-in</b><span className="text-[12px] text-silver-600">Turn off to block this member online. Their offline app stops working when its 7-day pass ends.</span></span>
            <input type="checkbox" checked={form.isActive} onChange={(e) => setForm({ ...form, isActive: e.target.checked })} className="h-5 w-5 accent-blue-600" />
          </label>
          <div className="rounded-lg border border-silver-200 bg-silver-50 px-3 py-2.5 text-[12px]">
            <b className="block text-[13px]">Terms &amp; Conditions</b>
            <span className="text-silver-600">{editing?.termsAcceptedAt ? `Accepted ${editing.termsVersion || 'v1'} on ${new Date(editing.termsAcceptedAt).toLocaleString('en-IN')}` : 'Not recorded for this member.'}</span>
          </div>
        </div>
      </SidePanel>
    </SectionCard>
  );
}

function TenantConfigEditor({
  config,
  onChange,
}: {
  config: TenantAppConfig;
  onChange: (next: TenantAppConfig) => void;
}) {
  const [newCategory, setNewCategory] = React.useState('');
  const [newHiddenCategory, setNewHiddenCategory] = React.useState('');
  const [newOrderType, setNewOrderType] = React.useState('');
  const [sampleJson, setSampleJson] = React.useState('');
  const [previewResult, setPreviewResult] = React.useState<string>('');

  const webhook: TenantWebhookConfig = config.webhook || {};
  const fieldMap: TenantWebhookFieldMapping = webhook.fieldMap || {};
  const billingRules = webhook.billingRules || {};

  const updateWebhook = (patch: Partial<TenantWebhookConfig>) => {
    onChange({
      ...config,
      webhook: {
        ...webhook,
        ...patch,
      },
    });
  };
  const updateFieldMap = (key: keyof TenantWebhookFieldMapping, value: string) => {
    updateWebhook({
      preset: 'custom',
      fieldMap: { ...fieldMap, [key]: value },
    });
  };
  const updateBillingRule = (key: string, value: unknown) => {
    updateWebhook({
      billingRules: { ...billingRules, [key]: value },
    });
  };
  const applyWebhookPreset = (presetKey: 'standard' | 'mongodb-ecommerce') => {
    const preset = WEBHOOK_FIELD_PRESETS[presetKey];
    onChange({
      ...config,
      webhook: {
        preset: preset.preset,
        fieldMap: { ...(preset.fieldMap || {}) },
        billingRules: { ...(preset.billingRules || {}) },
      },
    });
  };
  const runMappingPreview = () => {
    try {
      const parsed = JSON.parse(sampleJson || '{}');
      const pick = (pathSpec?: string): unknown => {
        if (!pathSpec?.trim()) return undefined;
        const spec = pathSpec.trim();
        if (spec.includes('+')) {
          return spec.split('+').map(p => pick(p.trim())).filter(Boolean).join(', ');
        }
        for (const alt of spec.split('|').map(s => s.trim()).filter(Boolean)) {
          let cur: any = parsed;
          for (const seg of alt.split('.')) {
            cur = cur && typeof cur === 'object' ? cur[seg] : undefined;
          }
          if (cur !== undefined && cur !== null && cur !== '') return cur;
        }
        return undefined;
      };
      const extId = pick(fieldMap.externalOrderId) ?? parsed.externalOrderId ?? parsed._id ?? parsed.orderNumber;
      const ordNo = pick(fieldMap.orderNumber) ?? parsed.orderNumber ?? extId;
      const custName = pick(fieldMap.customerName) ?? parsed.customer?.name ?? parsed.address?.fullName ?? 'Website customer';
      const custPhone = pick(fieldMap.customerPhone) ?? parsed.customer?.phone ?? parsed.address?.phone ?? '';
      const custAddr = pick(fieldMap.customerAddress) ?? parsed.customer?.address ?? [parsed.address?.houseNo, parsed.address?.street, parsed.address?.landmark].filter(Boolean).join(', ');
      const rawItems = pick(fieldMap.itemsPath) ?? parsed.items ?? [];
      const itemsList = Array.isArray(rawItems) ? rawItems : [];
      const subtotalVal = Number(pick(fieldMap.subtotal) ?? parsed.subtotal ?? 0) || 0;
      const deliveryVal = Number(pick(fieldMap.deliveryCharge) ?? parsed.deliveryCharge ?? parsed.shipping ?? 0) || 0;
      const convRaw = pick(fieldMap.convenienceFee) ?? parsed.convenienceFee ?? parsed.convenience_fee;
      let convVal = convRaw !== undefined ? Number(convRaw) || 0 : 0;
      if (convRaw === undefined && subtotalVal > 0 && Number(billingRules.convenienceFeePercent || 0) > 0) {
        const rawFee = subtotalVal * (Number(billingRules.convenienceFeePercent) / 100);
        convVal = billingRules.roundConvenienceFee === false ? rawFee : Math.round(rawFee);
      }
      if (convRaw === undefined && Number(billingRules.flatConvenienceFee || 0) > 0) convVal += Number(billingRules.flatConvenienceFee);
      const totalVal = Number(pick(fieldMap.total) ?? parsed.total ?? 0) || Math.round((subtotalVal + deliveryVal + convVal) * 100) / 100;
      const payStatus = String(pick(fieldMap.paymentStatus) ?? parsed.paymentStatus ?? billingRules.defaultPaymentStatus ?? 'PENDING').toUpperCase();
      const payMethod = String(pick(fieldMap.paymentMethod) ?? parsed.paymentMethod ?? billingRules.defaultPaymentMethod ?? (payStatus === 'PAID' ? 'ONLINE' : ''));
      const slot = pick(fieldMap.deliverySlot) ?? parsed.deliverySlot ?? '';
      setPreviewResult(
        `Order: WEB-${ordNo} | Customer: ${custName}${custPhone ? ` (${custPhone})` : ''}\n`
        + `Address: ${custAddr || '—'}\n`
        + `Items: ${itemsList.length} | Subtotal: ₹${subtotalVal} | Delivery: ₹${deliveryVal} | Convenience Fee: ₹${convVal} | Total: ₹${totalVal}\n`
        + `Payment: ${payStatus}${payMethod ? ` (${payMethod})` : ''}${slot ? ` | Slot: ${slot}` : ''}`,
      );
    } catch (e) {
      setPreviewResult(`Invalid JSON: ${(e as Error).message}`);
    }
  };

  const extraCategories = config.labels?.extraCategories || [];
  const hiddenCategories = config.labels?.hiddenCategories || [];
  const orderTypes = config.labels?.orderTypes || [];

  const selectCategory = (category: BusinessCategoryPreset) => {
    onChange(defaultConfigForCategory(category));
  };

  const toggleFeature = (key: keyof TenantFeatureToggles) => {
    onChange({
      ...config,
      features: { ...config.features, [key]: !config.features[key] },
    });
  };

  const addExtraCategory = () => {
    const val = newCategory.trim();
    if (!val || extraCategories.some((c) => c.toLowerCase() === val.toLowerCase())) return;
    onChange({
      ...config,
      labels: {
        ...config.labels,
        extraCategories: [...extraCategories, val],
        hiddenCategories: hiddenCategories.filter((h) => h.toLowerCase() !== val.toLowerCase()),
      },
    });
    setNewCategory('');
  };

  const removeExtraCategory = (cat: string) => {
    onChange({
      ...config,
      labels: { ...config.labels, extraCategories: extraCategories.filter((c) => c !== cat) },
    });
  };

  const toggleHideCategory = (cat: string) => {
    const isHidden = hiddenCategories.some((h) => h.toLowerCase() === cat.toLowerCase());
    onChange({
      ...config,
      labels: {
        ...config.labels,
        hiddenCategories: isHidden
          ? hiddenCategories.filter((h) => h.toLowerCase() !== cat.toLowerCase())
          : [...hiddenCategories, cat],
      },
    });
  };

  const addHiddenCategory = () => {
    const val = newHiddenCategory.trim();
    if (!val || hiddenCategories.some((h) => h.toLowerCase() === val.toLowerCase())) return;
    onChange({
      ...config,
      labels: { ...config.labels, hiddenCategories: [...hiddenCategories, val] },
    });
    setNewHiddenCategory('');
  };

  const addOrderType = () => {
    const val = newOrderType.trim();
    if (!val || orderTypes.some((o) => o.toLowerCase() === val.toLowerCase())) return;
    onChange({
      ...config,
      labels: { ...config.labels, orderTypes: [...orderTypes, val] },
    });
    setNewOrderType('');
  };

  const removeOrderType = (val: string) => {
    onChange({
      ...config,
      labels: { ...config.labels, orderTypes: orderTypes.filter((o) => o !== val) },
    });
  };

  return (
    <div className="space-y-4">
      <div className="rounded-xl border border-silver-200 bg-white p-4 shadow-sm space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <b className="text-[13px] text-slate-900">1. Business Category Preset</b>
            <p className="text-[12px] text-silver-600">Pick a business category to apply the right billing, catalog, client and reporting defaults.</p>
          </div>
          <Btn onClick={() => selectCategory(config.category)}>Reset to {BUSINESS_CATEGORY_PRESETS[config.category].title} defaults</Btn>
        </div>
        {BUSINESS_DOMAINS.map((domain) => (
        <div key={domain.id} className="space-y-1.5">
          <div>
            <b className="text-[12px] text-slate-900">{domain.title}</b>
            <span className="ml-2 text-[11px] text-silver-600">{domain.hint}</span>
          </div>
        <div className="grid gap-2 sm:grid-cols-2">
          {domain.categories.map((id) => BUSINESS_CATEGORY_PRESETS[id]).map((preset) => {
            const active = config.category === preset.id;
            return (
              <button
                key={preset.id}
                type="button"
                onClick={() => selectCategory(preset.id)}
                className={cn(
                  'rounded-lg border px-3 py-2 text-left transition',
                  active ? 'border-blue-600 bg-blue-50 ring-1 ring-blue-600' : 'border-silver-200 bg-white hover:bg-silver-50',
                )}
              >
                <b className="block text-[13px] text-slate-900">{preset.title}</b>
                <span className="block text-[11px] text-silver-600">{preset.shortHint}</span>
              </button>
            );
          })}
        </div>
        </div>
        ))}
      </div>

      <div className="rounded-xl border border-silver-200 bg-white p-4 shadow-sm space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <b className="text-[13px] text-slate-900">2. Show / Hide Modules &amp; POS Features</b>
            <p className="text-[12px] text-silver-600">Turn options ON or OFF for this client (changes sync automatically to their app).</p>
          </div>
          <div className="flex gap-1.5">
            <Btn className="h-7 text-[11px]" onClick={() => {
              const next = { ...config.features };
              FEATURE_TOGGLE_DEFS.forEach((d) => { next[d.key] = true; });
              onChange({ ...config, features: next });
            }}>Enable all</Btn>
            <Btn className="h-7 text-[11px]" onClick={() => onChange({
              ...config,
              features: { ...config.features, kot: false, tables: false, websiteOrders: false, customDesignNotes: false },
            })}>Minimal POS</Btn>
          </div>
        </div>
        {(['modules', 'billing'] as const).map((group) => (
          <div key={group} className="space-y-1.5">
            <div className="text-[11px] font-bold uppercase tracking-wider text-silver-500">
              {group === 'modules' ? 'App Navigation Modules' : 'Billing & Checkout Options'}
            </div>
            <div className="grid gap-2 sm:grid-cols-2">
              {FEATURE_TOGGLE_DEFS.filter((d) => d.group === group).map((def) => {
                const enabled = Boolean(config.features[def.key]);
                return (
                  <label
                    key={def.key}
                    className={cn(
                      'flex cursor-pointer items-start justify-between gap-3 rounded-lg border px-3 py-2 transition',
                      enabled ? 'border-emerald-200 bg-emerald-50/40' : 'border-silver-200 bg-silver-50/70 opacity-80',
                    )}
                  >
                    <div>
                      <b className="block text-[12px] text-slate-900">{def.label}</b>
                      <span className="block text-[11px] text-silver-600">{def.hint}</span>
                    </div>
                    <input
                      type="checkbox"
                      checked={enabled}
                      onChange={() => toggleFeature(def.key)}
                      className="mt-1 h-4 w-4 accent-blue-600"
                    />
                  </label>
                );
              })}
            </div>
          </div>
        ))}
      </div>

      <div className="rounded-xl border border-silver-200 bg-white p-4 shadow-sm space-y-3">
        <div>
          <b className="text-[13px] text-slate-900">3. Product Categories (Add / Remove / Hide)</b>
          <p className="text-[12px] text-silver-600">Add custom categories for this client or hide unwanted categories from their POS bar.</p>
        </div>
        <div className="flex gap-2">
          <input
            className={inputCls}
            value={newCategory}
            onChange={(e) => setNewCategory(e.target.value)}
            onKeyDown={(e) => { if (e.key === 'Enter') { e.preventDefault(); addExtraCategory(); } }}
            placeholder="Add category (e.g. Sarees, Kurtis, Alteration)"
          />
          <Btn onClick={addExtraCategory}><Plus className="h-4 w-4" /> Add</Btn>
        </div>
        {extraCategories.length > 0 && (
          <div className="flex flex-wrap gap-1.5">
            {extraCategories.map((cat) => {
              const hidden = hiddenCategories.some((h) => h.toLowerCase() === cat.toLowerCase());
              return (
                <span key={cat} className={cn('inline-flex items-center gap-1 rounded-full border px-2.5 py-1 text-[12px] font-semibold', hidden ? 'border-amber-200 bg-amber-50 text-amber-800 line-through' : 'border-blue-200 bg-blue-50 text-blue-800')}>
                  {cat}
                  <button type="button" onClick={() => toggleHideCategory(cat)} className="ml-1 text-[10px] underline hover:no-underline" title={hidden ? 'Unhide category' : 'Hide category'}>
                    {hidden ? 'Show' : 'Hide'}
                  </button>
                  <button type="button" onClick={() => removeExtraCategory(cat)} className="ml-0.5 text-rose-600 hover:text-rose-800" title="Remove category">
                    <X className="h-3 w-3" />
                  </button>
                </span>
              );
            })}
          </div>
        )}
        <div className="pt-1">
          <div className="mb-1 text-[11px] font-bold uppercase tracking-wider text-silver-500">Hide existing / imported categories</div>
          <div className="flex gap-2">
            <input
              className={inputCls}
              value={newHiddenCategory}
              onChange={(e) => setNewHiddenCategory(e.target.value)}
              onKeyDown={(e) => { if (e.key === 'Enter') { e.preventDefault(); addHiddenCategory(); } }}
              placeholder="Exact category name to hide (e.g. Beverages)"
            />
            <Btn onClick={addHiddenCategory}>Hide</Btn>
          </div>
          {hiddenCategories.length > 0 && (
            <div className="mt-2 flex flex-wrap gap-1.5">
              {hiddenCategories.map((cat) => (
                <span key={cat} className="inline-flex items-center gap-1 rounded-full border border-rose-200 bg-rose-50 px-2.5 py-0.5 text-[11px] font-semibold text-rose-700">
                  Hidden: {cat}
                  <button type="button" onClick={() => toggleHideCategory(cat)} className="hover:text-rose-950" title="Unhide">
                    <X className="h-3 w-3" />
                  </button>
                </span>
              ))}
            </div>
          )}
        </div>
      </div>

      <div className="rounded-xl border border-silver-200 bg-white p-4 shadow-sm space-y-3">
        <div>
          <b className="text-[13px] text-slate-900">4. Order Types &amp; Labels</b>
          <p className="text-[12px] text-silver-600">Customize checkout labels (e.g. Boutique fitting notes &amp; trial dates).</p>
        </div>
        <div className="grid gap-3 sm:grid-cols-2">
          <Field label="Catalog title">
            <input
              className={inputCls}
              value={config.labels?.catalogTitle || ''}
              onChange={(e) => onChange({ ...config, labels: { ...config.labels, catalogTitle: e.target.value } })}
            />
          </Field>
          <Field label="Delivery / trial date label">
            <input
              className={inputCls}
              value={config.labels?.dateLabel || ''}
              onChange={(e) => onChange({ ...config, labels: { ...config.labels, dateLabel: e.target.value } })}
            />
          </Field>
          <Field label="Custom notes / measurement label">
            <input
              className={inputCls}
              value={config.labels?.notesLabel || ''}
              onChange={(e) => onChange({ ...config, labels: { ...config.labels, notesLabel: e.target.value } })}
            />
          </Field>
          <Field label="Notes placeholder">
            <input
              className={inputCls}
              value={config.labels?.notesPlaceholder || ''}
              onChange={(e) => onChange({ ...config, labels: { ...config.labels, notesPlaceholder: e.target.value } })}
            />
          </Field>
        </div>
        <div>
          <div className="mb-1 text-[11px] font-bold uppercase tracking-wider text-silver-500">Checkout order types</div>
          <div className="flex gap-2">
            <input
              className={inputCls}
              value={newOrderType}
              onChange={(e) => setNewOrderType(e.target.value)}
              onKeyDown={(e) => { if (e.key === 'Enter') { e.preventDefault(); addOrderType(); } }}
              placeholder="e.g. Custom stitching, Alteration"
            />
            <Btn onClick={addOrderType}><Plus className="h-4 w-4" /> Add</Btn>
          </div>
          <div className="mt-2 flex flex-wrap gap-1.5">
            {orderTypes.map((ot) => (
              <span key={ot} className="inline-flex items-center gap-1 rounded-full border border-silver-300 bg-silver-50 px-2.5 py-0.5 text-[12px] font-semibold text-slate-700">
                {ot}
                <button type="button" onClick={() => removeOrderType(ot)} className="text-rose-600 hover:text-rose-800" title="Remove">
                  <X className="h-3 w-3" />
                </button>
              </span>
            ))}
          </div>
        </div>
      </div>

      <div className="rounded-xl border border-silver-200 bg-white p-4 shadow-sm space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <b className="text-[13px] text-slate-900">5. Website Order Webhook Field Mapping &amp; Billing Rules</b>
            <p className="text-[12px] text-silver-600">Map custom customer website JSON fields (e.g. Chocolate Mine / MongoDB) and set automatic fee &amp; GST defaults.</p>
          </div>
          <div className="flex flex-wrap gap-1.5">
            <Btn onClick={() => applyWebhookPreset('standard')}>Standard JSON</Btn>
            <Btn variant="primary" onClick={() => applyWebhookPreset('mongodb-ecommerce')}>E-Commerce / MongoDB Preset</Btn>
          </div>
        </div>

        <div className="rounded-lg border border-silver-200 bg-silver-50/60 p-3 space-y-3">
          <div className="text-[11px] font-bold uppercase tracking-wider text-silver-600">Billing Fallbacks (used if website omits price / fee / payment)</div>
          <div className="grid gap-3 sm:grid-cols-3">
            <Field label="Convenience Fee (%)">
              <input
                type="number"
                step="0.1"
                min="0"
                className={inputCls}
                value={billingRules.convenienceFeePercent ?? ''}
                placeholder="e.g. 2.5"
                onChange={(e) => updateBillingRule('convenienceFeePercent', e.target.value === '' ? undefined : Number(e.target.value))}
              />
            </Field>
            <Field label="Flat Convenience Fee (₹)">
              <input
                type="number"
                step="1"
                min="0"
                className={inputCls}
                value={billingRules.flatConvenienceFee ?? ''}
                placeholder="e.g. 0"
                onChange={(e) => updateBillingRule('flatConvenienceFee', e.target.value === '' ? undefined : Number(e.target.value))}
              />
            </Field>
            <Field label="Default GST Rate (%)">
              <input
                type="number"
                step="0.5"
                min="0"
                className={inputCls}
                value={billingRules.defaultGstRate ?? ''}
                placeholder="e.g. 5"
                onChange={(e) => updateBillingRule('defaultGstRate', e.target.value === '' ? undefined : Number(e.target.value))}
              />
            </Field>
            <Field label="Default Payment Status">
              <select
                className={inputCls}
                value={billingRules.defaultPaymentStatus || ''}
                onChange={(e) => updateBillingRule('defaultPaymentStatus', e.target.value)}
              >
                <option value="">Use website value</option>
                <option value="PAID">PAID</option>
                <option value="PENDING">PENDING</option>
              </select>
            </Field>
            <Field label="Default Payment Method">
              <select
                className={inputCls}
                value={billingRules.defaultPaymentMethod || ''}
                onChange={(e) => updateBillingRule('defaultPaymentMethod', e.target.value)}
              >
                <option value="">Use website value</option>
                <option value="ONLINE">ONLINE</option>
                <option value="UPI">UPI</option>
                <option value="COD">COD</option>
              </select>
            </Field>
            <label className="flex items-center gap-2 self-end pb-2 text-[12px] font-semibold text-slate-800 cursor-pointer">
              <input
                type="checkbox"
                checked={Boolean(billingRules.taxInclusiveByDefault)}
                onChange={(e) => updateBillingRule('taxInclusiveByDefault', e.target.checked)}
                className="h-4 w-4 accent-blue-600"
              />
              Item prices include GST
            </label>
          </div>
        </div>

        <div className="space-y-2">
          <div className="text-[11px] font-bold uppercase tracking-wider text-silver-600">JSON Field Paths (use <code>|</code> for alternatives, <code>+</code> to join address parts)</div>
          <div className="grid gap-2.5 sm:grid-cols-3">
            {([
              ['externalOrderId', 'Order ID path', '_id | orderNumber'],
              ['orderNumber', 'Invoice / Order No path', 'orderNumber | trackingCode'],
              ['customerName', 'Customer name path', 'address.fullName | customer.name'],
              ['customerPhone', 'Phone path', 'address.phone | customer.phone'],
              ['customerAddress', 'Address path', 'address.houseNo + address.street + address.landmark'],
              ['customerCity', 'City path', 'address.city | customer.city'],
              ['customerPincode', 'Pincode path', 'address.pincode | customer.pincode'],
              ['deliveryCharge', 'Delivery charge path', 'deliveryCharge | shipping'],
              ['convenienceFee', 'Convenience fee path', 'convenienceFee | convenience_fee'],
              ['subtotal', 'Subtotal path', 'subtotal'],
              ['gst', 'GST / tax path', 'gst'],
              ['total', 'Grand total path', 'total'],
              ['paymentStatus', 'Payment status path', 'paymentStatus'],
              ['paymentMethod', 'Payment method path', 'paymentMethod'],
              ['orderStatus', 'Order status path', 'orderStatus'],
              ['deliveryDate', 'Delivery date path', 'deliveryDate'],
              ['deliverySlot', 'Delivery slot path', 'deliverySlot'],
              ['itemsPath', 'Items array path', 'items'],
              ['itemSku', 'Item SKU key', 'sku'],
              ['itemName', 'Item name key', 'name | productName'],
              ['itemPrice', 'Item price key', 'price | unitPrice'],
              ['itemQty', 'Item qty key', 'quantity | qty'],
              ['itemVariant', 'Item variant / weight key', 'weight | variant'],
            ] as Array<[keyof TenantWebhookFieldMapping, string, string]>).map(([k, lbl, ph]) => (
              <Field key={k} label={lbl}>
                <input
                  className={inputCls}
                  value={fieldMap[k] || ''}
                  placeholder={ph}
                  onChange={(e) => updateFieldMap(k, e.target.value)}
                />
              </Field>
            ))}
          </div>
        </div>

        <div className="space-y-2 border-t border-silver-200 pt-3">
          <div className="flex items-center justify-between gap-2">
            <span className="text-[11px] font-bold uppercase tracking-wider text-silver-600">Test sample customer JSON</span>
            <Btn onClick={runMappingPreview}>Test mapping</Btn>
          </div>
          <textarea
            rows={4}
            className={`${inputCls} font-mono text-[11px]`}
            value={sampleJson}
            onChange={(e) => setSampleJson(e.target.value)}
            placeholder='Paste sample JSON order from customer website (e.g. {"orderNumber":"TCM-2026-0047","subtotal":830,"deliveryCharge":50,"convenienceFee":21,"total":901,...})'
          />
          {previewResult && (
            <pre className="whitespace-pre-wrap rounded-lg border border-blue-200 bg-blue-50 p-2.5 text-[11px] font-medium text-blue-950">{previewResult}</pre>
          )}
        </div>
      </div>
    </div>
  );
}

function ClientSetupSection({ overview, call, reload }: { overview: any; call: Call; reload: () => Promise<void> }) {
  const notify = useNotify();
  const tenants: any[] = overview?.tenants || [];
  const [selected, setSelected] = React.useState<any>(null);
  const [draftConfig, setDraftConfig] = React.useState<TenantAppConfig>(() => defaultConfigForCategory('general'));
  const [saving, setSaving] = React.useState(false);

  const openEditor = (tn: any) => {
    setSelected(tn);
    setDraftConfig(resolveTenantAppConfig(tn.appConfig).config);
  };

  const saveConfig = async () => {
    if (!selected) return;
    setSaving(true);
    try {
      const res = await call<any>(`/tenants/${selected.id}/config`, {
        method: 'PATCH',
        body: JSON.stringify(draftConfig),
      });
      notify('success', 'Client setup saved', res.message);
      setSelected(null);
      await reload();
    } catch (e) {
      notify('error', 'Save failed', (e as Error).message);
    } finally {
      setSaving(false);
    }
  };

  return (
    <SectionCard
      title="Client Setup, Category Presets & Feature Toggles"
      subtitle="Control each client's business type (Bakery, Boutique, Restaurant…), show/hide modules, and add/remove/hide categories"
    >
      {tenants.length ? (
        <Table head={['Business', 'Category preset', 'Enabled modules', 'Categories (added / hidden)', '']}>
          {tenants.map((tn) => {
            const resolved = resolveTenantAppConfig(tn.appConfig);
            const activeCount = Object.values(resolved.config.features).filter(Boolean).length;
            const totalCount = Object.keys(resolved.config.features).length;
            const addedCats = resolved.config.labels?.extraCategories || [];
            const hiddenCats = resolved.config.labels?.hiddenCategories || [];
            return (
              <tr key={tn.id} className="border-b border-silver-100 last:border-0 hover:bg-blue-50/40">
                <td className="px-4 py-2.5"><div className="font-semibold">{tn.name}</div><div className="text-[12px] text-silver-600">{tn.slug}</div></td>
                <td className="px-4 py-2.5">
                  <Pill tone={resolved.hasAdminOverride ? 'blue' : 'silver'}>{resolved.config.categoryLabel || resolved.preset.title}</Pill>
                </td>
                <td className="px-4 py-2.5 text-[12px] text-slate-700">
                  <b>{activeCount}/{totalCount}</b> enabled
                  <div className="text-[11px] text-silver-500">
                    {resolved.config.features.kot ? 'KOT on' : 'KOT off'} · {resolved.config.features.tables ? 'Tables on' : 'Tables off'} · {resolved.config.features.preorders ? 'Preorders on' : 'Preorders off'}
                  </div>
                </td>
                <td className="px-4 py-2.5 text-[12px]">
                  <span className="text-blue-700 font-semibold">{addedCats.length} active</span>
                  {hiddenCats.length > 0 && <span className="ml-2 text-rose-600 font-semibold">{hiddenCats.length} hidden</span>}
                </td>
                <td className="px-4 py-2.5 text-right">
                  <Btn className="h-8" variant="primary" onClick={() => openEditor(tn)}>
                    <SlidersHorizontal className="h-3.5 w-3.5" /> Customize
                  </Btn>
                </td>
              </tr>
            );
          })}
        </Table>
      ) : <EmptyState title="No businesses yet" body="Create a business in Subscriptions first." />}

      <SidePanel
        open={Boolean(selected)}
        onClose={() => setSelected(null)}
        title={selected ? `Customize · ${selected.name}` : ''}
        subtitle="Changes apply to this client's app on login and automatic sync"
        footer={<><Btn onClick={() => setSelected(null)}>Cancel</Btn><Btn variant="primary" onClick={() => void saveConfig()} disabled={saving}>{saving ? 'Saving…' : 'Save setup'}</Btn></>}
      >
        <TenantConfigEditor config={draftConfig} onChange={setDraftConfig} />
      </SidePanel>
    </SectionCard>
  );
}

function SubscriptionsSection({ overview, call, reload }: { overview: any; call: Call; reload: () => Promise<void> }) {
  const notify = useNotify();
  const plans: Array<{ code: string; name: string; priceMonthly: any }> = overview?.plans || [];
  const tenants: any[] = overview?.tenants || [];
  const [edit, setEdit] = React.useState<any>(null);
  const [subForm, setSubForm] = React.useState({ planCode: 'STARTER', status: 'ACTIVE', periodDays: 30 });
  const [createOpen, setCreateOpen] = React.useState(false);
  const [deletingTenantId, setDeletingTenantId] = React.useState<string | null>(null);
  const [c, setC] = React.useState({ businessName: '', firstName: '', lastName: '', email: '', phone: '', password: '', planCode: 'STARTER', periodDays: 15, category: 'general' as BusinessCategoryPreset });

  const saveSub = async () => {
    try {
      await call(`/tenants/${edit.id}/subscription`, { method: 'PATCH', body: JSON.stringify(subForm) });
      notify('success', 'Subscription updated', `${edit.name} · ${subForm.planCode} · ${subForm.periodDays} days`);
      setEdit(null); await reload();
    } catch (e) { notify('error', 'Update failed', (e as Error).message); }
  };
  const toggle = async (tn: any) => {
    if (!await ask(`${tn.isSuspended ? 'Reactivate' : 'Suspend'} ${tn.name}?`, { yes: tn.isSuspended ? 'Reactivate' : 'Suspend', danger: !tn.isSuspended })) return;
    try { const r = await call<any>(`/tenants/${tn.id}/toggle-status`, { method: 'POST' }); notify('success', r.message); await reload(); } catch (e) { notify('error', 'Couldn’t change status', (e as Error).message); }
  };
  const removeTenant = async (tn: any) => {
    if (!await ask(`Permanently delete “${tn.name}”?`, { text: 'This removes its subscription, products, customers, invoices, and Main Cloud records. This cannot be undone.', yes: 'Delete business', danger: true })) return;
    setDeletingTenantId(tn.id);
    try {
      const r = await call<any>(`/tenants/${tn.id}`, { method: 'DELETE' });
      notify('success', 'Business deleted', r.message || `${tn.name} deleted.`);
      await reload();
    } catch (e) {
      notify('error', 'Delete failed', (e as Error).message);
    } finally {
      setDeletingTenantId(null);
    }
  };
  const create = async () => {
    if (!PASSWORD_RULES(c.password).every((r) => r.ok)) { notify('warning', 'Password too weak', 'Use 8+ characters with a letter and a number.'); return; }
    try {
      const { category, ...rest } = c;
      await call('/customers', {
        method: 'POST',
        body: JSON.stringify({ ...rest, phone: c.phone || undefined, appConfig: defaultConfigForCategory(category) }),
      });
      notify('success', 'Business created', `${c.businessName} (${BUSINESS_CATEGORY_PRESETS[c.category].title}) can sign in with ${c.email}.`);
      setCreateOpen(false); setC({ businessName: '', firstName: '', lastName: '', email: '', phone: '', password: '', planCode: 'STARTER', periodDays: 15, category: 'general' });
      await reload();
    } catch (e) { notify('error', 'Couldn’t create business', (e as Error).message); }
  };

  return (
    <SectionCard title={`${tenants.length} businesses`} subtitle="Plans, renewal dates and access" actions={<Btn variant="primary" onClick={() => setCreateOpen(true)}><Plus className="h-4 w-4" /> New business</Btn>}>
      <Table head={['Business', 'Owner', 'Plan', 'Status', 'Renews / ends', 'Usage', '']}>
        {tenants.map((tn) => {
          const sub = tn.subscriptions?.[0];
          const owner = tn.members?.find((m: any) => m.role === 'OWNER')?.user || tn.members?.[0]?.user;
          const daysLeft = sub ? Math.ceil((new Date(sub.currentPeriodEnd).getTime() - Date.now()) / DAY) : null;
          return (
            <tr key={tn.id} className="border-b border-silver-100 last:border-0 hover:bg-blue-50/40">
              <td className="px-4 py-2.5"><div className="font-semibold">{tn.name}</div><div className="text-[12px] text-silver-600">{tn.slug}</div></td>
              <td className="px-4 py-2.5 text-[12px]">{owner ? <>{owner.firstName} {owner.lastName}<div className="text-silver-500">{owner.email}</div></> : '—'}</td>
              <td className="px-4 py-2.5">{sub ? <Pill tone="blue">{sub.plan?.name}</Pill> : <Pill>None</Pill>}</td>
              <td className="px-4 py-2.5">{tn.isSuspended ? <Pill tone="red">Suspended</Pill> : sub ? <Pill tone={sub.status === 'ACTIVE' ? 'green' : sub.status === 'TRIALING' ? 'blue' : 'amber'}>{sub.status === 'TRIALING' ? '15-Day Trial' : sub.status}</Pill> : '—'}</td>
              <td className="px-4 py-2.5 text-[12px]">{sub ? <><div>{new Date(sub.currentPeriodEnd).toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: 'numeric' })}</div><div className={daysLeft !== null && daysLeft < 7 ? 'font-semibold text-rose-600' : 'text-silver-500'}>{daysLeft !== null && daysLeft < 0 ? 'Expired' : `${daysLeft} days left`}</div></> : '—'}</td>
              <td className="px-4 py-2.5 text-[12px] text-silver-600">{tn._count?.members ?? 0} members · {tn._count?.connectedWebsites ?? 0} websites</td>
              <td className="px-4 py-2.5 text-right">
                <div className="flex justify-end gap-1.5">
                  <Btn className="h-8" onClick={() => { setEdit(tn); setSubForm({ planCode: plans.some((p) => p.code === sub?.plan?.code) ? sub.plan.code : (plans[0]?.code || 'STARTER'), status: sub?.status || 'ACTIVE', periodDays: 30 }); }}>Edit plan</Btn>
                  <Btn className="h-8" variant={tn.isSuspended ? 'secondary' : 'danger'} onClick={() => void toggle(tn)}>{tn.isSuspended ? 'Reactivate' : 'Suspend'}</Btn>
                  <Btn className="h-8" variant="danger" disabled={deletingTenantId === tn.id} onClick={() => void removeTenant(tn)}><Trash2 className="h-3.5 w-3.5" /> Delete</Btn>
                </div>
              </td>
            </tr>
          );
        })}
      </Table>

      <SidePanel open={Boolean(edit)} onClose={() => setEdit(null)} title={edit?.name} subtitle="Change plan or extend the subscription" footer={<><Btn onClick={() => setEdit(null)}>Cancel</Btn><Btn variant="primary" onClick={() => void saveSub()}>Save</Btn></>}>
        <div className="space-y-3 rounded-xl border border-silver-200 bg-white p-4 shadow-sm">
          <Field label="Plan"><select className={inputCls} value={subForm.planCode} onChange={(e) => setSubForm({ ...subForm, planCode: e.target.value })}>{plans.map((p) => <option key={p.code} value={p.code}>{p.name} · ₹{Number(p.priceMonthly).toLocaleString('en-IN')}/month</option>)}</select></Field>
          <Field label="Status"><select className={inputCls} value={subForm.status} onChange={(e) => setSubForm({ ...subForm, status: e.target.value })}>{['TRIALING', 'ACTIVE', 'PAST_DUE', 'CANCELED', 'UNPAID'].map((s) => <option key={s}>{s}</option>)}</select></Field>
          <Field label="Valid for (days from today)" hint="First 15 days = Free trial · Then ₹8,000 Offline POS setup + ₹1,200/month maintenance."><input className={inputCls} type="number" min={1} max={366} value={subForm.periodDays} onChange={(e) => setSubForm({ ...subForm, periodDays: Number(e.target.value) })} /></Field>
          <div className="flex flex-wrap gap-1.5">{[15, 30, 90, 180, 365].map((d) => <button key={d} type="button" onClick={() => setSubForm({ ...subForm, periodDays: d })} className={cn('rounded-full px-3 py-1 text-[12px] font-semibold ring-1', subForm.periodDays === d ? 'bg-blue-600 text-white ring-blue-600' : 'ring-silver-300 hover:bg-silver-50')}>{d === 15 ? '15-day trial' : d === 365 ? '1 year' : `${d} days`}</button>)}</div>
        </div>
      </SidePanel>

      <SidePanel open={createOpen} onClose={() => setCreateOpen(false)} title="New business" subtitle="Creates the workspace, owner login and subscription" footer={<><Btn onClick={() => setCreateOpen(false)}>Cancel</Btn><Btn variant="primary" onClick={() => void create()}>Create business</Btn></>}>
        <div className="grid gap-3 rounded-xl border border-silver-200 bg-white p-4 shadow-sm sm:grid-cols-2">
          <Field label="Business name" className="sm:col-span-2"><input className={inputCls} value={c.businessName} onChange={(e) => setC({ ...c, businessName: e.target.value })} /></Field>
          <Field label="Owner first name"><input className={inputCls} value={c.firstName} onChange={(e) => setC({ ...c, firstName: e.target.value })} /></Field>
          <Field label="Owner last name"><input className={inputCls} value={c.lastName} onChange={(e) => setC({ ...c, lastName: e.target.value })} /></Field>
          <Field label="Sign-in email"><input className={inputCls} type="email" value={c.email} onChange={(e) => setC({ ...c, email: e.target.value })} /></Field>
          <Field label="Mobile"><input className={inputCls} value={c.phone} onChange={(e) => setC({ ...c, phone: e.target.value })} /></Field>
          <Field label="Password" className="sm:col-span-2"><div className="flex gap-2"><div className="flex-1"><PasswordInput value={c.password} onChange={(v) => setC({ ...c, password: v })} autoComplete="new-password" /></div><Btn onClick={() => setC({ ...c, password: generatePassword() })}><KeyRound className="h-4 w-4" /> Generate</Btn></div></Field>
          <Field label="Business category" className="sm:col-span-2">
            <select className={inputCls} value={c.category} onChange={(e) => setC({ ...c, category: e.target.value as BusinessCategoryPreset })}>
              {BUSINESS_DOMAINS.map((domain) => <optgroup key={domain.id} label={domain.title}>{domain.categories.map((id) => BUSINESS_CATEGORY_PRESETS[id]).map((p) => (
                <option key={p.id} value={p.id}>{p.title} — {p.shortHint}</option>
              ))}</optgroup>)}
            </select>
          </Field>
          <Field label="Plan"><select className={inputCls} value={c.planCode} onChange={(e) => setC({ ...c, planCode: e.target.value })}>{plans.map((p) => <option key={p.code} value={p.code}>{p.name}</option>)}</select></Field>
          <Field label="Days (15 = free trial)"><input className={inputCls} type="number" min={1} max={366} value={c.periodDays} onChange={(e) => setC({ ...c, periodDays: Number(e.target.value) })} /></Field>
        </div>
      </SidePanel>
    </SectionCard>
  );
}

function VersionsSection({ releases, call, reload }: { releases: any[]; call: Call; reload: () => Promise<void> }) {
  const notify = useNotify();
  const [open, setOpen] = React.useState(false);
  const [f, setF] = React.useState({ platform: 'windows', version: '', minSupported: '', downloadUrl: '', sizeMb: '', notes: '', mandatory: false, isPublished: true });
  const platforms = ['windows', 'android', 'mac', 'linux', 'web'];

  const create = async () => {
    try {
      await call('/releases', { method: 'POST', body: JSON.stringify({
        platform: f.platform, version: f.version.trim(), minSupported: f.minSupported.trim() || undefined, downloadUrl: f.downloadUrl.trim() || undefined,
        sizeMb: f.sizeMb ? Number(f.sizeMb) : undefined, notes: f.notes.trim() || undefined, mandatory: f.mandatory, isPublished: f.isPublished,
      }) });
      notify('success', `Version ${f.version} added`, f.isPublished ? 'Installed apps will see the update notice.' : 'Saved as a draft.');
      setOpen(false); await reload();
    } catch (e) { notify('error', 'Couldn’t add version', (e as Error).message); }
  };

  return (
    <div className="space-y-5">
      <div className="rounded-xl border border-blue-200 bg-blue-50 px-4 py-3 text-[13px] text-blue-900">
        <b>How version control works:</b> publish a version here and installed apps ask <code className="rounded bg-white px-1">/api/v1/app-releases/latest</code> for it. Mark it <b>mandatory</b> or set a <b>minimum supported</b> version to require an update.
      </div>
      <div className="grid gap-5 xl:grid-cols-2">
        {platforms.map((p) => {
          const list = releases.filter((r) => r.platform === p);
          return (
            <SectionCard key={p} title={p === 'mac' ? 'macOS' : p.charAt(0).toUpperCase() + p.slice(1)} subtitle={list[0] ? `Latest ${list.find((r) => r.isPublished)?.version || '—'}` : 'No versions yet'} actions={<Btn className="h-8" onClick={() => { setF({ ...f, platform: p, version: '' }); setOpen(true); }}><Plus className="h-3.5 w-3.5" /> Add version</Btn>}>
              {list.length ? (
                <ul>{list.map((r) => (
                  <li key={r.id} className="flex items-start gap-3 border-b border-silver-100 px-4 py-2.5 last:border-0">
                    <Package className="mt-0.5 h-4 w-4 text-silver-500" />
                    <div className="min-w-0 flex-1">
                      <div className="flex flex-wrap items-center gap-1.5"><b>v{r.version}</b>{r.isPublished ? <Pill tone="green">Published</Pill> : <Pill>Draft</Pill>}{r.mandatory && <Pill tone="red">Mandatory</Pill>}{r.minSupported && <Pill tone="amber">Min {r.minSupported}</Pill>}{r.sizeMb ? <span className="text-[11px] text-silver-500">{r.sizeMb} MB</span> : null}</div>
                      {r.notes && <p className="mt-0.5 line-clamp-2 text-[12px] text-silver-600">{r.notes}</p>}
                      <div className="text-[11px] text-silver-500">{relativeTime(r.createdAt)}{r.downloadUrl ? <> · <a href={r.downloadUrl} target="_blank" rel="noreferrer" className="font-semibold text-blue-700 hover:underline">download link</a></> : null}</div>
                    </div>
                    <div className="flex gap-1">
                      <Btn variant="ghost" className="h-8 px-2" onClick={async () => { try { await call(`/releases/${r.id}`, { method: 'PATCH', body: JSON.stringify({ isPublished: !r.isPublished }) }); await reload(); } catch (e) { notify('error', 'Update failed', (e as Error).message); } }}>{r.isPublished ? 'Unpublish' : 'Publish'}</Btn>
                      <Btn variant="ghost" className="h-8 px-2 text-rose-600" aria-label="Delete version" onClick={async () => { if (!await ask(`Delete version ${r.version}?`, { yes: 'Delete version', danger: true })) return; try { await call(`/releases/${r.id}`, { method: 'DELETE' }); await reload(); } catch (e) { notify('error', 'Delete failed', (e as Error).message); } }}><Trash2 className="h-3.5 w-3.5" /></Btn>
                    </div>
                  </li>
                ))}</ul>
              ) : <p className="px-4 py-5 text-center text-[13px] text-silver-500">Nothing published for this platform.</p>}
            </SectionCard>
          );
        })}
      </div>
      <SidePanel open={open} onClose={() => setOpen(false)} title="Add app version" subtitle={f.platform} footer={<><Btn onClick={() => setOpen(false)}>Cancel</Btn><Btn variant="primary" onClick={() => void create()} disabled={!/^\d+\.\d+\.\d+$/.test(f.version)}>Save version</Btn></>}>
        <div className="grid gap-3 rounded-xl border border-silver-200 bg-white p-4 shadow-sm sm:grid-cols-2">
          <Field label="Platform"><select className={inputCls} value={f.platform} onChange={(e) => setF({ ...f, platform: e.target.value })}>{platforms.map((p) => <option key={p}>{p}</option>)}</select></Field>
          <Field label="Version" hint="Like 1.0.0"><input className={inputCls} value={f.version} onChange={(e) => setF({ ...f, version: e.target.value })} placeholder="1.0.0" /></Field>
          <Field label="Minimum supported" hint="Older apps must update"><input className={inputCls} value={f.minSupported} onChange={(e) => setF({ ...f, minSupported: e.target.value })} placeholder="1.0.0" /></Field>
          <Field label="Installer size (MB)"><input className={inputCls} type="number" min={0} value={f.sizeMb} onChange={(e) => setF({ ...f, sizeMb: e.target.value })} /></Field>
          <Field label="Download URL" className="sm:col-span-2"><input className={inputCls} value={f.downloadUrl} onChange={(e) => setF({ ...f, downloadUrl: e.target.value })} placeholder="https://…/OlaiBooks-Setup-1.0.0.exe" /></Field>
          <Field label="What’s new" className="sm:col-span-2"><textarea className={`${inputCls} h-24 py-2`} value={f.notes} onChange={(e) => setF({ ...f, notes: e.target.value })} /></Field>
          <label className="flex items-center gap-2 text-[13px]"><input type="checkbox" checked={f.mandatory} onChange={(e) => setF({ ...f, mandatory: e.target.checked })} className="accent-blue-600" /> Mandatory update</label>
          <label className="flex items-center gap-2 text-[13px]"><input type="checkbox" checked={f.isPublished} onChange={(e) => setF({ ...f, isPublished: e.target.checked })} className="accent-blue-600" /> Publish now</label>
        </div>
      </SidePanel>
    </div>
  );
}

function BackupsSection({ tenants, call }: { tenants: any[]; call: Call }) {
  const notify = useNotify();
  const [busy, setBusy] = React.useState<string | null>(null);
  const download = async (tn: { id: string; name: string }) => {
    setBusy(tn.id);
    try {
      const data = await call<any>(`/tenants/${tn.id}/backup`);
      downloadJson(`olaibooks-${tn.name.replace(/[^a-z0-9]+/gi, '-').toLowerCase()}-${new Date().toISOString().slice(0, 10)}.json`, data);
      notify('success', `Backup downloaded — ${tn.name}`, `${data.counts?.members ?? 0} members, ${data.counts?.connectedWebsites ?? 0} websites, ${data.counts?.orders ?? 0} pending orders.`);
    } catch (e) { notify('error', 'Backup failed', (e as Error).message); } finally { setBusy(null); }
  };
  const downloadAll = async () => { for (const tn of tenants) await download(tn); };

  return (
    <div className="space-y-5">
      <div className="grid gap-3 md:grid-cols-3">
        {[
          { icon: Database, t: 'Lean Main DB', d: 'Main PostgreSQL stores only tenants, logins, subscriptions, client profiles, and the temporary website order inbox. Sales & invoices live on customer devices / Setting Cloud.' },
          { icon: ArrowDownToLine, t: 'Per-business export', d: 'Download one JSON file per business below — includes client profile, subscription, members, and connected website details.' },
          { icon: CloudOff, t: 'Offline app copies', d: 'Each desktop app saves sales, website orders, invoice PDFs, and daily backups locally + in customer Setting Cloud Postgres.' },
        ].map((c) => (
          <div key={c.t} className="rounded-xl border border-silver-200 bg-white p-4 shadow-sm">
            <c.icon className="h-5 w-5 text-blue-600" />
            <b className="mt-2 block text-[14px]">{c.t}</b>
            <p className="mt-1 text-[12px] leading-relaxed text-silver-600">{c.d}</p>
          </div>
        ))}
      </div>
      <SectionCard title="Business metadata" subtitle="Lean Main DB record counts (sales & invoices live in Client DB)" actions={<Btn onClick={() => void downloadAll()} disabled={!tenants.length || Boolean(busy)}><ArrowDownToLine className="h-4 w-4" /> Download all</Btn>}>
        <Table head={['Business', 'Members', 'Websites', 'Pending web orders', 'Subscriptions', '']}>
          {tenants.map((tn) => (
            <tr key={tn.id} className="border-b border-silver-100 last:border-0 hover:bg-blue-50/40">
              <td className="px-4 py-2.5 font-semibold">{tn.name}</td>
              {['members', 'connectedWebsites', 'orders', 'subscriptions'].map((k) => <td key={k} className="px-4 py-2.5 tabular-nums">{tn._count?.[k] ?? 0}</td>)}
              <td className="px-4 py-2.5 text-right"><Btn className="h-8" onClick={() => void download(tn)} disabled={busy === tn.id}>{busy === tn.id ? <RefreshCw className="h-3.5 w-3.5 animate-spin" /> : <ArrowDownToLine className="h-3.5 w-3.5" />} Backup</Btn></td>
            </tr>
          ))}
        </Table>
      </SectionCard>
    </div>
  );
}

function SecuritySection({ session }: { session: AdminSession }) {
  const items = [
    { ok: true, t: 'Admin sign-in from .env', d: 'ADMIN_ID and ADMIN_PASSWORD live only in apps/api/.env on the server (never in the browser bundle). Change them there and restart the API.' },
    { ok: true, t: '8-hour admin sessions', d: `This session ends ${relativeTime(session.expiresAt)}. Admin tokens use a separate signing key from member logins.` },
    { ok: true, t: 'Brute-force lockout', d: 'After 5 wrong attempts from the same network, admin sign-in is locked for 15 minutes.' },
    { ok: true, t: 'Member password policy', d: 'At least 8 characters with a letter and a number, hashed with bcrypt. Offline app passwords are checked with PBKDF2 (310,000 rounds).' },
    { ok: true, t: 'Online-only website', d: 'The browser only works online after sign-in. Offline billing requires the installed app, with a 7-day offline pass tied to the subscription.' },
    { ok: false, t: 'Your checklist', d: 'Use a long unique ADMIN_PASSWORD, serve the API over HTTPS, back up PostgreSQL nightly, and never share admin credentials over chat.' },
  ];
  return (
    <SectionCard title="Security & authentication" subtitle="How access to OlaiBooks is protected">
      <ul className="divide-y divide-silver-100">
        {items.map((i) => (
          <li key={i.t} className="flex gap-3 px-4 py-3">
            {i.ok ? <CheckCircle2 className="mt-0.5 h-5 w-5 flex-shrink-0 text-emerald-600" /> : <Activity className="mt-0.5 h-5 w-5 flex-shrink-0 text-amber-600" />}
            <div><b className="text-[13px]">{i.t}</b><p className="text-[12px] leading-relaxed text-silver-600">{i.d}</p></div>
          </li>
        ))}
      </ul>
    </SectionCard>
  );
}

/* ------------------------------------------------------------------ */

export function AdminConsole() {
  const [session, setSession] = React.useState<AdminSession | null | undefined>(undefined);
  React.useEffect(() => { setSession(readSession()); }, []);
  const logout = React.useCallback(() => { sessionStorage.removeItem(SESSION_KEY); setSession(null); }, []);
  if (session === undefined) return null;
  return (
    <ToastProvider>
      {session ? <AdminApp session={session} onLogout={logout} /> : <AdminLogin onLogin={setSession} />}
    </ToastProvider>
  );
}
