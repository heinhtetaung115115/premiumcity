'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import CityBot from '@/components/CityBot';

/** Shown on a pending manual order when the admin asked the customer to fix some details. */
export function FixInfoCard({
  itemId,
  request,
  manualInput,
  fieldLabels,
}: {
  itemId: string;
  request: { fields: string[]; labels: Record<string, string>; reason: string; note: string | null };
  manualInput: Record<string, string> | null;
  fieldLabels: Record<string, string>;
}) {
  const router = useRouter();
  const [values, setValues] = useState<Record<string, string>>({});
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const label = (id: string) => request.labels?.[id] ?? fieldLabels[id] ?? id;
  const isSecret = (id: string) => /pass|pin|otp|code/i.test(label(id));
  const allKeys = Object.keys(manualInput ?? {});
  const locked = allKeys.filter((k) => !request.fields.includes(k));

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    setError(null);
    try {
      const r = await fetch('/api/orders/fix', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ itemId, values }),
      });
      const d = await r.json().catch(() => ({}));
      if (!r.ok || !d.ok) {
        setError(d.error || 'Could not save. Please try again.');
        return;
      }
      router.refresh();
    } catch {
      setError('Could not save. Check your internet and try again.');
    } finally {
      setBusy(false);
    }
  }

  return (
    <form
      onSubmit={submit}
      className="mt-3 space-y-3 rounded-2xl border border-amber-400/45 bg-gradient-to-b from-amber-400/[0.09] to-amber-400/[0.02] p-4"
    >
      <div className="flex items-center gap-3">
        <span className="flex h-14 w-14 flex-none items-center justify-center rounded-2xl bg-amber-400/10">
          <CityBot pose="oops" size={52} />
        </span>
        <div className="min-w-0">
          <p className="text-[13.5px] font-bold text-amber-200">အချက်အလက် ပြန်စစ်ပေးပါ</p>
          <p className="mt-0.5 text-xs leading-relaxed text-slate-300">
            {request.reason}
            {request.note ? ` — ${request.note}` : ''}
          </p>
        </div>
      </div>

      {locked.map((k) => {
        const raw = String(manualInput?.[k] ?? '');
        if (!raw) return null;
        return (
          <div key={k}>
            <p className="mb-1 text-[10.5px] text-slate-400">{label(k)}</p>
            <p className="truncate rounded-xl border border-slate-800 bg-slate-950/60 px-3 py-2 text-[13px] text-slate-500">
              {isSecret(k) ? '••••••••' : raw} <span aria-hidden>🔒</span>
            </p>
          </div>
        );
      })}

      {request.fields.map((k) => (
        <label key={k} className="block">
          <span className="mb-1 block text-[10.5px] font-semibold text-amber-300">{label(k)} · needs fixing</span>
          <input
            type={isSecret(k) ? 'password' : 'text'}
            required
            autoComplete="off"
            value={values[k] ?? ''}
            onChange={(e) => setValues((v) => ({ ...v, [k]: e.target.value }))}
            placeholder={isSecret(k) ? 'New password' : `Correct ${label(k)}`}
            className="w-full rounded-xl border border-amber-500 bg-slate-950 px-3 py-2.5 text-sm text-slate-100 placeholder:text-slate-500 focus:outline-none focus:ring-2 focus:ring-amber-400/50"
          />
        </label>
      ))}

      {error && <p className="text-xs text-rose-300">{error}</p>}
      <button
        disabled={busy}
        className="min-h-[46px] w-full rounded-xl bg-emerald-500 text-sm font-extrabold text-emerald-950 hover:bg-emerald-400 disabled:opacity-60"
      >
        {busy ? 'Sending…' : 'Resubmit'}
      </button>
      <p className="text-center text-[11px] text-slate-500">Already paid · ငွေထပ်မဖြတ်ပါ</p>
    </form>
  );
}
