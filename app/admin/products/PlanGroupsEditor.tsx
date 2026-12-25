'use client';

import { useState } from 'react';
import { savePlanGroupsAction } from './actions';

type Item = { variantId?: string | null; label: string; price: string };
type Group = { name: string; emoji: string; note: string; items: Item[] };

const inp =
  'rounded-lg border border-slate-700 bg-slate-950 px-2 py-1.5 text-sm text-slate-100 placeholder:text-slate-600 focus:border-emerald-500 focus:outline-none';

const EMPTY_GROUP: Group = {
  name: '',
  emoji: '',
  note: '',
  items: [
    { label: '1 လ', price: '' },
    { label: '6 လ', price: '' },
    { label: '1 နှစ်', price: '' },
  ],
};

/**
 * Plan groups editor: type member types (Gold / Platinum) and their lengths + prices once;
 * saving creates or updates one plan (variant) per row automatically.
 */
export function PlanGroupsEditor({ productId, initial }: { productId: string; initial: Group[] }) {
  const [groups, setGroups] = useState<Group[]>(initial);
  const [open, setOpen] = useState(initial.length > 0);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const update = (gi: number, patch: Partial<Group>) =>
    setGroups((gs) => gs.map((g, i) => (i === gi ? { ...g, ...patch } : g)));
  const updateItem = (gi: number, ii: number, patch: Partial<Item>) =>
    setGroups((gs) =>
      gs.map((g, i) => (i === gi ? { ...g, items: g.items.map((it, j) => (j === ii ? { ...it, ...patch } : it)) } : g))
    );

  const planCount = groups.reduce((n, g) => n + g.items.filter((it) => it.label.trim() && Number(it.price) > 0).length, 0);

  async function submit(fd: FormData) {
    setError(null);
    setSaving(true);
    try {
      const res: any = await savePlanGroupsAction(fd);
      if (res && res.success === false) setError(res.error || 'Could not save');
    } catch (e: any) {
      // redirect() throws on success; only show real errors
      if (!String(e?.digest ?? e?.message ?? '').includes('NEXT_REDIRECT')) setError(e?.message || 'Could not save');
    } finally {
      setSaving(false);
    }
  }

  if (!open) {
    return (
      <button
        type="button"
        onClick={() => {
          setOpen(true);
          if (groups.length === 0) setGroups([{ ...EMPTY_GROUP, items: EMPTY_GROUP.items.map((i) => ({ ...i })) }]);
        }}
        className="rounded-lg border border-dashed border-slate-700 px-3 py-2 text-xs text-emerald-300 hover:border-emerald-500"
      >
        + Use plan groups (e.g. Gold / Platinum × 1 လ / 6 လ / 1 နှစ်)
      </button>
    );
  }

  return (
    <form action={submit} className="space-y-2.5">
      <input type="hidden" name="productId" value={productId} />
      <input
        type="hidden"
        name="groups"
        value={JSON.stringify(
          groups.map((g) => ({
            name: g.name,
            emoji: g.emoji,
            note: g.note,
            items: g.items.map((it) => ({ variantId: it.variantId ?? null, label: it.label, price: Number(it.price) })),
          }))
        )}
      />
      <div>
        <p className="text-xs uppercase text-slate-500">Plan groups</p>
        <p className="mt-0.5 text-[11px] text-slate-500">
          Customers pick a member type card, then a length. Each row becomes a plan automatically.
        </p>
      </div>

      {groups.map((g, gi) => (
        <div key={gi} className="space-y-1.5 rounded-xl border border-slate-800 bg-slate-900/60 p-2.5">
          <div className="flex items-center gap-1.5">
            <input
              value={g.emoji}
              onChange={(e) => update(gi, { emoji: e.target.value })}
              placeholder="👑"
              aria-label="Emoji"
              className={`${inp} w-11 text-center`}
            />
            <input
              value={g.name}
              onChange={(e) => update(gi, { name: e.target.value })}
              placeholder="Gold Member"
              aria-label="Group name"
              className={`${inp} min-w-0 flex-1`}
            />
            <input
              value={g.note}
              onChange={(e) => update(gi, { note: e.target.value })}
              placeholder="Device 2 လုံး"
              aria-label="Note under the name"
              className={`${inp} w-32`}
            />
            <button
              type="button"
              onClick={() => setGroups((gs) => gs.filter((_, i) => i !== gi))}
              className="px-1.5 text-xs text-slate-500 hover:text-rose-300"
              aria-label="Remove group"
            >
              ✕
            </button>
          </div>
          {g.items.map((it, ii) => (
            <div key={ii} className="flex items-center gap-1.5 pl-12">
              <input
                value={it.label}
                onChange={(e) => updateItem(gi, ii, { label: e.target.value })}
                placeholder="1 လ"
                aria-label="Length"
                className={`${inp} min-w-0 flex-1`}
              />
              <input
                value={it.price}
                onChange={(e) => updateItem(gi, ii, { price: e.target.value.replace(/[^\d]/g, '') })}
                inputMode="numeric"
                placeholder="Price (Ks)"
                aria-label="Price"
                className={`${inp} w-28 text-right tabular-nums`}
              />
              <button
                type="button"
                onClick={() => update(gi, { items: g.items.filter((_, j) => j !== ii) })}
                className="px-1.5 text-xs text-slate-500 hover:text-rose-300"
                aria-label="Remove length"
              >
                ✕
              </button>
            </div>
          ))}
          <button
            type="button"
            onClick={() => update(gi, { items: [...g.items, { label: '', price: '' }] })}
            className="pl-12 text-xs text-emerald-300 hover:text-emerald-200"
          >
            + Add length
          </button>
        </div>
      ))}

      <button
        type="button"
        onClick={() => setGroups((gs) => [...gs, { ...EMPTY_GROUP, items: EMPTY_GROUP.items.map((i) => ({ ...i })) }])}
        className="w-full rounded-xl border border-dashed border-slate-700 py-2 text-xs text-emerald-300 hover:border-emerald-500"
      >
        + Add plan group
      </button>

      <p className="text-[11px] text-slate-500">
        Removed rows are hidden from the shop (not deleted), so past orders keep their plan.
      </p>
      {error && <p className="rounded-lg bg-rose-500/10 px-3 py-2 text-xs text-rose-300">{error}</p>}
      <button
        type="submit"
        disabled={saving}
        className="rounded-lg bg-emerald-500 px-3.5 py-2 text-sm font-bold text-emerald-950 hover:bg-emerald-400 disabled:opacity-60"
      >
        {saving ? 'Saving…' : `Save plan groups (${planCount} plans)`}
      </button>
    </form>
  );
}
