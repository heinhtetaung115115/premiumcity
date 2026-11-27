'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';

/** Which out-of-stock plans this customer already asked to hear about. */
export function useStockAlerts(productId: string | null | undefined, enabled: boolean) {
  const [waiting, setWaiting] = useState<Set<string>>(new Set());
  const [loggedIn, setLoggedIn] = useState<boolean | null>(null);
  const [email, setEmail] = useState<string | null>(null);

  useEffect(() => {
    if (!enabled || !productId) return;
    let alive = true;
    fetch(`/api/stock-alerts?productId=${encodeURIComponent(productId)}`, { cache: 'no-store' })
      .then((r) => r.json())
      .then((d) => {
        if (!alive) return;
        setLoggedIn(!!d.loggedIn);
        setEmail(d.email ?? null);
        setWaiting(new Set((d.variantIds ?? []).map(String)));
      })
      .catch(() => alive && setLoggedIn(null));
    return () => {
      alive = false;
    };
  }, [productId, enabled]);

  const markWaiting = useCallback((variantId: string) => {
    setWaiting((s) => new Set(s).add(variantId));
  }, []);

  return { waiting, loggedIn, email, markWaiting };
}

function Bell({ className }: { className?: string }) {
  return (
    <svg className={className} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d="M6 8a6 6 0 0 1 12 0c0 7 3 9 3 9H3s3-2 3-9" />
      <path d="M10.3 21a1.94 1.94 0 0 0 3.4 0" />
    </svg>
  );
}

export function NotifyMe({
  variantId,
  label,
  productSlug,
  waiting,
  loggedIn,
  email,
  onDone,
}: {
  variantId: string;
  label: string;
  productSlug: string;
  waiting: boolean;
  loggedIn: boolean | null;
  email: string | null;
  onDone: (variantId: string) => void;
}) {
  const [open, setOpen] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const confirmRef = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    if (!open) return;
    confirmRef.current?.focus();
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && !busy && setOpen(false);
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open, busy]);

  if (waiting) {
    return (
      <span className="inline-flex min-h-[32px] items-center gap-1.5 rounded-full bg-emerald-500/15 px-2.5 text-[12px] font-semibold text-emerald-300">
        <svg className="h-3.5 w-3.5" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.6" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
          <path d="M20 6 9 17l-5-5" />
        </svg>
        Email ပို့ပေးပါမယ်
      </span>
    );
  }

  const loginUrl = `/login?next=${encodeURIComponent(`/product/${productSlug}`)}`;

  async function confirm() {
    setBusy(true);
    setError(null);
    try {
      const r = await fetch('/api/stock-alerts', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ variantId }),
      });
      if (r.status === 401) {
        window.location.href = loginUrl;
        return;
      }
      const d = await r.json().catch(() => ({}));
      if (!r.ok || !d.ok) {
        setError(d.error || 'Could not save. Please try again.');
        return;
      }
      onDone(variantId);
      setOpen(false);
    } catch {
      setError('Could not save. Please try again.');
    } finally {
      setBusy(false);
    }
  }

  return (
    <>
      <button
        type="button"
        onClick={(e) => {
          e.preventDefault();
          e.stopPropagation();
          if (loggedIn === false) {
            window.location.href = loginUrl;
            return;
          }
          setError(null);
          setOpen(true);
        }}
        className="inline-flex min-h-[32px] items-center gap-1.5 rounded-full border border-amber-400/50 bg-amber-400/10 px-2.5 text-[12px] font-semibold text-amber-300 transition hover:bg-amber-400/20 focus-visible:outline focus-visible:outline-2 focus-visible:outline-amber-300"
      >
        <Bell className="pc-bell h-3.5 w-3.5" />
        Notify me
      </button>

      {open && typeof document !== 'undefined' && createPortal(
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/80 p-4"
          onClick={(e) => {
            e.preventDefault();
            e.stopPropagation();
            if (!busy) setOpen(false);
          }}
        >
          <div
            role="dialog"
            aria-modal="true"
            aria-labelledby={`nm-title-${variantId}`}
            onClick={(e) => e.stopPropagation()}
            className="pc-pop w-full max-w-sm rounded-3xl border border-slate-700 bg-slate-900 p-5 text-center shadow-2xl"
          >
            <span className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl border border-amber-400/40 bg-amber-400/10 text-amber-300">
              <Bell className="pc-bell h-6 w-6" />
            </span>
            <h2 id={`nm-title-${variantId}`} className="mt-3 text-base font-semibold text-white">
              Notify ယူမှာ သေချာပြီလား?
            </h2>
            <p className="mt-2 text-[13px] leading-relaxed text-slate-300">
              <b className="text-white">{label}</b> Stock ပြန်ရောက်တာနဲ့
              {email ? (
                <>
                  {' '}
                  <b className="break-all text-white">{email}</b> ကို
                </>
              ) : null}{' '}
              Email တစ်ကြိမ် ပို့ပေးပါမယ်။
            </p>
            <p className="mt-2 text-[11px] leading-relaxed text-slate-400">
              Email တစ်ကြိမ်သာ ပို့ပါမယ်။ နောက်တစ်ခါ ပြန်ကုန်သွားရင် Notify ကို ပြန်နှိပ်ပေးပါ။
              <br />
              We email you once. If it sells out again, tap Notify me again.
            </p>
            {error && <p className="mt-2 text-xs text-rose-300">{error}</p>}
            <div className="mt-4 grid grid-cols-2 gap-2">
              <button
                type="button"
                disabled={busy}
                onClick={() => setOpen(false)}
                className="min-h-[44px] rounded-xl border border-slate-700 text-sm font-semibold text-slate-300 hover:bg-slate-800 disabled:opacity-50"
              >
                မယူဘူး
              </button>
              <button
                ref={confirmRef}
                type="button"
                disabled={busy}
                onClick={confirm}
                className="min-h-[44px] rounded-xl bg-emerald-500 text-sm font-bold text-slate-950 hover:bg-emerald-400 disabled:opacity-60"
              >
                {busy ? '…' : 'ယူမယ်'}
              </button>
            </div>
          </div>
        </div>,
        document.body
      )}
    </>
  );
}
