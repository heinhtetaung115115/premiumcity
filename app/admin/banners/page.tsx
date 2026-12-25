// app/admin/banners/page.tsx — promo banners on the home page
import Link from 'next/link';
import { requireAdmin } from '@/lib/session';
import { listAllBanners } from '@/lib/banners';
import { Card } from '@/components/ui/card';
import { BannerForm } from './BannerForm';
import { deleteBannerAction, moveBannerAction, toggleBannerAction } from './actions';

export const dynamic = 'force-dynamic';

const SWATCH: Record<string, string> = {
  rose: 'linear-gradient(120deg,#be123c,#7f1d1d)',
  blue: 'linear-gradient(120deg,#0369a1,#1e1b4b)',
  purple: 'linear-gradient(120deg,#6d28d9,#312e81)',
  green: 'linear-gradient(120deg,#059669,#064e3b)',
  amber: 'linear-gradient(120deg,#d97706,#7c2d12)',
};

export default async function BannersPage() {
  await requireAdmin();
  const banners = await listAllBanners();
  const now = Date.now();

  return (
    <div className="space-y-6">
      <div>
        <Link href="/admin" className="text-xs text-slate-400 hover:text-slate-200">
          ← Admin
        </Link>
        <h1 className="mt-1 text-2xl font-semibold text-slate-100">Home banners</h1>
        <p className="mt-1 text-sm text-slate-400">
          The slider on the home page. Banners change every 4 seconds, in this order. With no banners showing, the seasonal
          greeting card appears instead.
        </p>
      </div>

      <Card className="border-[#26344e] bg-[#151e30] p-4">
        <p className="mb-3 text-sm font-semibold text-slate-100">Banners ({banners.length})</p>
        {banners.length === 0 ? (
          <p className="text-sm text-slate-500">No banners yet. Add one below.</p>
        ) : (
          <ul className="space-y-2">
            {banners.map((b, i) => {
              const expired = !!b.endsAt && new Date(b.endsAt).getTime() <= now;
              const state = !b.isActive ? 'Hidden' : expired ? 'Ended' : 'Showing';
              return (
                <li key={b.id} className="rounded-xl bg-slate-900/70 p-2.5">
                  <div className="flex items-center gap-3">
                    {b.kind === 'image' && b.imageUrl ? (
                      // eslint-disable-next-line @next/next/no-img-element
                      <img src={b.imageUrl} alt="" className="h-8 w-20 flex-shrink-0 rounded-md object-cover" />
                    ) : (
                      <span className="h-8 w-20 flex-shrink-0 rounded-md" style={{ background: SWATCH[b.color] }} />
                    )}
                    <div className="min-w-0 flex-1">
                      <p className="truncate text-sm font-semibold text-slate-100">{b.title || '(no title)'}</p>
                      <p className="truncate text-[11px] text-slate-500">
                        {b.kind === 'image' ? 'Picture banner' : 'Text banner'}
                        {b.link ? ` · opens ${b.link}` : ''}
                        {b.endsAt ? ` · until ${new Date(b.endsAt).toLocaleDateString('en-GB', { timeZone: 'Asia/Yangon' })}` : ''}
                      </p>
                    </div>
                    <span
                      className={`rounded-full px-2 py-0.5 text-[10.5px] font-semibold ${
                        state === 'Showing' ? 'bg-emerald-500/15 text-emerald-300' : 'bg-slate-800 text-slate-400'
                      }`}
                    >
                      {state}
                    </span>
                  </div>
                  <div className="mt-2 flex flex-wrap items-center gap-1.5 text-xs">
                    <form action={moveBannerAction}>
                      <input type="hidden" name="id" value={b.id} />
                      <input type="hidden" name="dir" value="up" />
                      <button disabled={i === 0} className="rounded-md border border-slate-700 px-2 py-1 text-slate-300 disabled:opacity-30">
                        ↑
                      </button>
                    </form>
                    <form action={moveBannerAction}>
                      <input type="hidden" name="id" value={b.id} />
                      <input type="hidden" name="dir" value="down" />
                      <button
                        disabled={i === banners.length - 1}
                        className="rounded-md border border-slate-700 px-2 py-1 text-slate-300 disabled:opacity-30"
                      >
                        ↓
                      </button>
                    </form>
                    <form action={toggleBannerAction}>
                      <input type="hidden" name="id" value={b.id} />
                      <input type="hidden" name="active" value={b.isActive ? '0' : '1'} />
                      <button className="rounded-md border border-slate-700 px-2.5 py-1 text-slate-300 hover:border-emerald-500">
                        {b.isActive ? 'Hide' : 'Show'}
                      </button>
                    </form>
                    <details className="group w-full sm:w-auto">
                      <summary className="cursor-pointer list-none rounded-md border border-slate-700 px-2.5 py-1 text-slate-300 hover:border-sky-500 [&::-webkit-details-marker]:hidden">
                        Edit
                      </summary>
                      <div className="mt-3 w-full rounded-xl border border-slate-800 p-3 sm:w-[min(820px,80vw)]">
                        <BannerForm banner={b} />
                      </div>
                    </details>
                    <form action={deleteBannerAction} className="ml-auto">
                      <input type="hidden" name="id" value={b.id} />
                      <button className="rounded-md px-2 py-1 text-rose-400 hover:bg-rose-500/10">Delete</button>
                    </form>
                  </div>
                </li>
              );
            })}
          </ul>
        )}
      </Card>

      <Card className="border-[#26344e] bg-[#151e30] p-4">
        <p className="mb-3 text-sm font-semibold text-slate-100">Add a banner</p>
        <BannerForm />
      </Card>
    </div>
  );
}
