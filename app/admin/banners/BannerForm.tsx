'use client';

import { useState, type ChangeEvent } from 'react';
import type { PromoBanner } from '@/lib/banners';
import { PromoBanners } from '@/components/PromoBanners';
import { saveBannerAction } from './actions';
import { BANNER_COLOR_DEFS, BANNER_ICON_DEFS } from '@/components/bannerStyles';
import { BannerIconArt } from '@/components/PromoBanners';

const input =
  'w-full rounded-lg border border-slate-700 bg-slate-950 px-2.5 py-2 text-sm text-slate-100 placeholder:text-slate-600 focus:border-emerald-500 focus:outline-none';
const lbl = 'flex flex-col gap-1 text-[11px] text-slate-400';

function yangonDate(iso: string | null) {
  if (!iso) return '';
  const d = new Date(new Date(iso).getTime() + 6.5 * 3600_000);
  return d.toISOString().slice(0, 10);
}

/** Add or edit one banner, with a live preview of how it looks on the home page. */
export function BannerForm({ banner, onDone }: { banner?: PromoBanner; onDone?: () => void }) {
  const [b, setB] = useState<PromoBanner>(
    banner ?? {
      id: 'preview',
      kind: 'text',
      tag: '',
      title: '',
      subtitle: '',
      buttonLabel: '',
      link: '',
      color: 'rose',
      icon: 'gift',
      imageUrl: '',
      position: 0,
      isActive: true,
      endsAt: null,
    }
  );
  const [endsAt, setEndsAt] = useState(yangonDate(banner?.endsAt ?? null));
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const set = (k: keyof PromoBanner) => (e: ChangeEvent<HTMLInputElement>) =>
    setB((x) => ({ ...x, [k]: e.target.value }));

  const previewReady = b.kind === 'image' ? !!b.imageUrl : !!b.title;

  async function submit(fd: FormData) {
    setError(null);
    setSaving(true);
    try {
      await saveBannerAction(fd);
      if (!banner) {
        setB((x) => ({ ...x, tag: '', title: '', subtitle: '', buttonLabel: '', link: '', imageUrl: '' }));
        setEndsAt('');
      }
      onDone?.();
    } catch (e: any) {
      setError(e?.message || 'Could not save');
    } finally {
      setSaving(false);
    }
  }

  return (
    <form action={submit} className="grid gap-4 md:grid-cols-[1fr_360px]">
      <div className="flex flex-col gap-3">
        {banner && <input type="hidden" name="id" value={banner.id} />}
        <input type="hidden" name="kind" value={b.kind} />
        <div className="flex gap-1 rounded-xl bg-slate-900 p-1">
          {(['text', 'image'] as const).map((k) => (
            <button
              key={k}
              type="button"
              onClick={() => setB((x) => ({ ...x, kind: k }))}
              className={`flex-1 rounded-lg py-1.5 text-xs font-semibold ${
                b.kind === k ? 'bg-slate-700 text-white' : 'text-slate-400'
              }`}
            >
              {k === 'text' ? 'Text + colour' : 'Picture link'}
            </button>
          ))}
        </div>

        {b.kind === 'image' ? (
          <>
            <label className={lbl}>
              Picture link (1200 × 500 px works best)
              <input name="imageUrl" value={b.imageUrl ?? ''} onChange={set('imageUrl')} placeholder="https://…" className={input} />
            </label>
            <label className={lbl}>
              Short name (for you, and for screen readers)
              <input name="title" value={b.title ?? ''} onChange={set('title')} placeholder="New Year sale" className={input} />
            </label>
          </>
        ) : (
          <>
            <label className={lbl}>
              Small tag (optional)
              <input name="tag" value={b.tag ?? ''} onChange={set('tag')} placeholder="Limited time" className={input} />
            </label>
            <label className={lbl}>
              Title
              <input name="title" value={b.title ?? ''} onChange={set('title')} placeholder="New Year sale" className={input} />
            </label>
            <label className={lbl}>
              Line under title (optional)
              <input name="subtitle" value={b.subtitle ?? ''} onChange={set('subtitle')} placeholder="VPN plans up to 20% off until 5 Jan" className={input} />
            </label>
            <div className={lbl}>
              Colour (moving ones have a running gradient)
              <input type="hidden" name="color" value={b.color} />
              <div className="flex flex-wrap gap-2">
                {BANNER_COLOR_DEFS.map((c) => (
                  <button
                    key={c.id}
                    type="button"
                    title={c.label}
                    aria-label={c.label}
                    onClick={() => setB((x) => ({ ...x, color: c.id as any }))}
                    className={`relative h-7 w-7 rounded-full ring-offset-2 ring-offset-slate-950 ${b.color === c.id ? 'ring-2 ring-white' : ''} ${c.animated ? 'pb-moving' : ''}`}
                    style={{ background: c.swatch, backgroundSize: c.animated ? '300% 300%' : undefined }}
                  />
                ))}
              </div>
            </div>
            <div className={lbl}>
              Icon
              <input type="hidden" name="icon" value={b.icon} />
              <div className="flex flex-wrap gap-1.5">
                {BANNER_ICON_DEFS.map((ic) => (
                  <button
                    key={ic.id}
                    type="button"
                    onClick={() => setB((x) => ({ ...x, icon: ic.id as any }))}
                    title={ic.label}
                    className={`inline-flex items-center gap-1.5 rounded-lg border px-2 py-1 text-xs ${
                      b.icon === ic.id ? 'border-emerald-500 bg-emerald-500/15 text-emerald-200' : 'border-slate-700 text-slate-300'
                    }`}
                  >
                    {ic.id !== 'none' && <BannerIconArt icon={ic.id} className="h-5 w-5" />}
                    {ic.label}
                  </button>
                ))}
              </div>
            </div>
          </>
        )}

        <div className="grid grid-cols-2 gap-2">
          {b.kind === 'text' && (
            <label className={lbl}>
              Button text (optional)
              <input name="buttonLabel" value={b.buttonLabel ?? ''} onChange={set('buttonLabel')} placeholder="Shop now" className={input} />
            </label>
          )}
          <label className={`${lbl} ${b.kind === 'image' ? 'col-span-2' : ''}`}>
            Opens when tapped (optional)
            <input name="link" value={b.link ?? ''} onChange={set('link')} placeholder="/product/outline-vpn or https://…" className={input} />
          </label>
        </div>
        <label className={lbl}>
          Show until (optional · shows a countdown, hides itself after this day)
          <input type="date" name="endsAt" value={endsAt} onChange={(e) => setEndsAt(e.target.value)} className={input} />
        </label>

        {error && <p className="rounded-lg bg-rose-500/10 px-3 py-2 text-xs text-rose-300">{error}</p>}
        <button
          type="submit"
          disabled={saving}
          className="self-start rounded-lg bg-emerald-500 px-4 py-2 text-sm font-bold text-emerald-950 hover:bg-emerald-400 disabled:opacity-60"
        >
          {saving ? 'Saving…' : banner ? 'Save changes' : 'Add banner'}
        </button>
      </div>

      <div>
        <p className="mb-2 text-[11px] text-slate-400">Preview</p>
        {previewReady ? (
          <PromoBanners
            banners={[{ ...b, link: null, endsAt: endsAt ? new Date(`${endsAt}T23:59:59+06:30`).toISOString() : null }]}
          />
        ) : (
          <div className="flex h-40 items-center justify-center rounded-[22px] border border-dashed border-slate-700 text-xs text-slate-500">
            {b.kind === 'image' ? 'Paste a picture link to see it' : 'Type a title to see it'}
          </div>
        )}
      </div>
    </form>
  );
}
