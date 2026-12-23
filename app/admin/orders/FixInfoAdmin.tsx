'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';

type Result = { ok: boolean; error?: string; message?: string };
type Action = (fd: FormData) => Promise<Result>;

export type FixStateView = {
  request: { fields: string[]; labels?: Record<string, string>; reason: string; note: string | null; askedAt: string; count: number; remindedAt?: string | null } | null;
  history: { at: string; kind: string; fields?: string[]; reason?: string }[];
};

const REASONS = ['Wrong password', '2-step verification is on', 'Wrong email', 'Other'];
const NO_REPLY_MS = 7 * 24 * 3600 * 1000;

function fmt(iso: string) {
  return new Date(iso).toLocaleString('en-GB', {
    day: 'numeric',
    month: 'short',
    hour: '2-digit',
    minute: '2-digit',
    timeZone: 'Asia/Yangon',
  });
}

function useAction(action: Action) {
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const [res, setRes] = useState<Result | null>(null);
  async function run(fd: FormData) {
    setBusy(true);
    setRes(null);
    try {
      const r = await action(fd);
      setRes(r);
      if (r.ok) router.refresh();
    } catch {
      setRes({ ok: false, error: 'Request failed — try again.' });
    } finally {
      setBusy(false);
    }
  }
  return { busy, res, run };
}

function Msg({ res }: { res: Result | null }) {
  if (!res) return null;
  const t = res.message || res.error;
  return t ? <p className={`text-xs ${res.ok ? 'text-emerald-300' : 'text-rose-300'}`}>{t}</p> : null;
}

const EVENT_TEXT: Record<string, string> = {
  asked: 'Asked to fix',
  resubmitted: 'Customer resubmitted',
  reminded: 'Reminder email sent',
  refunded: 'Refunded to wallet',
};

export function FixInfoAdmin({
  orderItemId,
  fields,
  state,
  requestAction,
  refundAction,
}: {
  orderItemId: string;
  fields: { id: string; label: string }[];
  state: FixStateView | null;
  requestAction: Action;
  refundAction: Action;
}) {
  const [open, setOpen] = useState(false);
  const [reason, setReason] = useState(REASONS[0]);
  const [picked, setPicked] = useState<string[]>(() =>
    fields.length === 1 ? [fields[0].id] : fields.filter((f) => /pass/i.test(f.label)).slice(0, 1).map((f) => f.id)
  );
  const ask = useAction(requestAction);
  const refund = useAction(refundAction);
  const [sureRefund, setSureRefund] = useState(false);
  const req = state?.request ?? null;
  const asks = (state?.history ?? []).filter((h) => h.kind === 'asked').length;
  const noReply = req ? Date.now() - new Date(req.askedAt).getTime() > NO_REPLY_MS : false;

  return (
    <div className="mt-3 space-y-2 rounded-lg border border-amber-500/30 bg-amber-500/[0.04] p-3">
      {req ? (
        <div className="space-y-2">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span className="text-xs font-semibold text-amber-200">
              Waiting for customer · fix {req.fields.map((f) => req.labels?.[f] ?? f).join(', ')} ({req.reason})
            </span>
            <span
              className={`rounded-full px-2 py-0.5 text-[10px] font-bold ${
                noReply ? 'bg-rose-500/15 text-rose-300' : 'bg-amber-500/15 text-amber-300'
              }`}
            >
              {noReply ? 'No reply · 7 days' : 'Needs customer info'}
            </span>
          </div>
          {noReply && (
            <div className="flex flex-wrap items-center gap-2">
              {!sureRefund ? (
                <button
                  type="button"
                  onClick={() => setSureRefund(true)}
                  className="rounded-lg border border-rose-500/40 bg-rose-500/10 px-3 py-1.5 text-xs font-semibold text-rose-300"
                >
                  Refund to wallet
                </button>
              ) : (
                <form action={refund.run} className="flex items-center gap-2">
                  <input type="hidden" name="orderItemId" value={orderItemId} />
                  <button disabled={refund.busy} className="rounded-lg bg-rose-500 px-3 py-1.5 text-xs font-bold text-white">
                    {refund.busy ? 'Refunding…' : 'Yes, refund and close'}
                  </button>
                  <button type="button" onClick={() => setSureRefund(false)} className="text-xs text-slate-400">
                    Cancel
                  </button>
                </form>
              )}
              <span className="text-[11px] text-slate-500">Or keep waiting — nothing happens automatically.</span>
            </div>
          )}
          <Msg res={refund.res} />
        </div>
      ) : !open ? (
        <button
          type="button"
          onClick={() => setOpen(true)}
          disabled={asks >= 3 || fields.length === 0}
          className="rounded-lg border border-amber-500/50 bg-amber-500/10 px-3 py-1.5 text-xs font-bold text-amber-300 hover:bg-amber-500/20 disabled:opacity-40"
        >
          Ask customer to fix info{asks >= 3 ? ' (3 of 3 used)' : ''}
        </button>
      ) : (
        <form action={ask.run} className="space-y-2.5">
          <input type="hidden" name="orderItemId" value={orderItemId} />
          <input type="hidden" name="reason" value={reason} />
          <p className="text-xs font-semibold text-amber-200">What&apos;s wrong?</p>
          <div className="flex flex-wrap gap-3">
            {fields.map((f) => (
              <label key={f.id} className="flex items-center gap-1.5 text-xs text-slate-200">
                <input
                  type="checkbox"
                  name="fields"
                  value={f.id}
                  checked={picked.includes(f.id)}
                  onChange={(e) => setPicked((p) => (e.target.checked ? [...p, f.id] : p.filter((x) => x !== f.id)))}
                  className="accent-amber-500"
                />
                {f.label}
              </label>
            ))}
          </div>
          <div className="flex flex-wrap gap-1.5">
            {REASONS.map((r) => (
              <button
                key={r}
                type="button"
                onClick={() => setReason(r)}
                className={`rounded-full px-2.5 py-1 text-[11px] font-semibold ${
                  reason === r ? 'bg-amber-500 text-stone-900' : 'border border-slate-700 text-slate-300'
                }`}
              >
                {r}
              </button>
            ))}
          </div>
          <input
            name="note"
            maxLength={300}
            placeholder={reason === 'Other' ? 'Tell the customer what to fix' : 'Note for the customer (optional)'}
            required={reason === 'Other'}
            className="w-full rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-xs text-slate-100 placeholder:text-slate-500"
          />
          <div className="flex items-center gap-2">
            <button disabled={ask.busy || !picked.length} className="rounded-lg bg-amber-500 px-3 py-1.5 text-xs font-extrabold text-stone-900 disabled:opacity-50">
              {ask.busy ? 'Sending…' : 'Send to customer'}
            </button>
            <button type="button" onClick={() => setOpen(false)} className="text-xs text-slate-400">
              Cancel
            </button>
            <span className="text-[10.5px] text-slate-500">Ask {asks + 1} of 3 · customer gets an email</span>
          </div>
        </form>
      )}
      <Msg res={ask.res} />

      {state?.history?.length ? (
        <ul className="space-y-0.5 border-t border-slate-800 pt-2 text-[11px] text-slate-400">
          {state.history.map((h, i) => (
            <li key={i} className={h.kind === 'resubmitted' ? 'text-emerald-300' : h.kind === 'refunded' ? 'text-rose-300' : ''}>
              {fmt(h.at)} · {EVENT_TEXT[h.kind] ?? h.kind}
              {h.fields?.length ? `: ${h.fields.join(', ')}` : ''}
              {h.reason ? ` (${h.reason})` : ''}
            </li>
          ))}
        </ul>
      ) : null}
    </div>
  );
}
