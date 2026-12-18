import { Lock } from 'lucide-react';
import { signOutPosSession } from '@/lib/offline-auth';
import { verifyOfflineCounterPin } from '@/lib/offline-pos-storage';
import type { Pos } from '../use-offline-pos';

/** Counter PIN lock overlay. */
export function CounterLockScreen({ pos }: { pos: Pos }) {
  const {
    router, activeTenantId, shop, counterLocked, setCounterLocked, pinInput, setPinInput, pinError,
    setPinError,
  } = pos;
  if (!counterLocked) return null;
  return (
    <div className="fixed inset-0 z-[70] flex items-center justify-center bg-slate-950/90 p-4">
      <form
        onSubmit={async e => {
          e.preventDefault();
          const ok = await verifyOfflineCounterPin(activeTenantId, pinInput);
          if (ok) {
            setCounterLocked(false);
            setPinInput('');
            setPinError('');
          } else {
            setPinError('Incorrect PIN. Please try again.');
          }
        }}
        className="w-full max-w-sm rounded-2xl border border-slate-800 bg-slate-900 p-6 text-white shadow-2xl"
      >
        <div className="mx-auto mb-4 flex h-12 w-12 items-center justify-center rounded-xl bg-[var(--brand-blue-soft)] text-[var(--brand-blue)] border border-[var(--brand-blue-border)]">
          <Lock size={22} />
        </div>
        <h2 className="text-center text-lg font-extrabold">Counter Terminal Locked</h2>
        <p className="mt-1 text-center text-xs text-slate-400">
          Enter your 4–6 digit PIN to unlock <strong>{shop.name}</strong>
        </p>
        <input
          type="password"
          inputMode="numeric"
          autoFocus
          maxLength={6}
          value={pinInput}
          onChange={e => { setPinInput(e.target.value.replace(/\D/g, '')); setPinError(''); }}
          placeholder="••••"
          className="mt-5 w-full rounded-xl border border-slate-700 bg-slate-950 px-4 py-3 text-center text-2xl font-bold tracking-[0.5em] text-white focus:border-[var(--brand-blue)] focus:outline-none"
        />
        {pinError && <p className="mt-2 text-center text-xs font-semibold text-rose-400">{pinError}</p>}
        <button
          type="submit"
          className="mt-4 w-full rounded-xl bg-[var(--brand-blue)] py-3 text-sm font-bold text-white hover:bg-[var(--brand-blue-hover)] transition"
        >
          Unlock Workspace
        </button>
        <button
          type="button"
          onClick={() => { signOutPosSession(); router.replace('/login'); }}
          className="mt-3 w-full py-1.5 text-center text-xs text-slate-400 hover:text-white"
        >
          Sign out workspace
        </button>
      </form>
    </div>
  );
}
