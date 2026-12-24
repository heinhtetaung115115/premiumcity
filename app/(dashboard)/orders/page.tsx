// app/(dashboard)/orders/page.tsx
import { requireAuth } from '@/lib/session';
import { listOrdersForUserPaged } from '@/lib/orders';
import { OrdersListClient } from './OrdersListClient';
import { fieldLabels, loadFixStates } from '@/lib/fixInfo';
import { getServiceSupabaseClient } from '@/lib/supabase';

/** Product photo for each order item (best effort; the card falls back to a letter tile). */
async function productImages(itemIds: string[]): Promise<Record<string, string>> {
  const out: Record<string, string> = {};
  if (itemIds.length === 0) return out;
  try {
    const sb = getServiceSupabaseClient();
    const { data: rows } = await sb.from('order_items').select('id,product_id').in('id', itemIds);
    const list = (rows as any[]) ?? [];
    const pids = Array.from(new Set(list.map((r) => r.product_id).filter(Boolean)));
    if (pids.length === 0) return out;
    const { data: prods } = await sb.from('products').select('id,image_url').in('id', pids);
    const img: Record<string, string> = {};
    for (const pr of (prods as any[]) ?? []) if (pr.image_url) img[pr.id] = pr.image_url;
    for (const r of list) if (img[r.product_id]) out[r.id] = img[r.product_id];
  } catch {
    /* photos are optional */
  }
  return out;
}

type OrdersPageProps = {
  searchParams?: { [key: string]: string | string[] | undefined };
};

export const dynamic = 'force-dynamic';

const PAGE_SIZE = 15;

export default async function OrdersPage({ searchParams }: OrdersPageProps) {
  const session = await requireAuth();
  const userId = session.user.id!;

  const pageRaw = searchParams?.page;
  const pageNum = Math.max(1, parseInt(typeof pageRaw === 'string' ? pageRaw : '1', 10) || 1);

  const { orders, total, page, totalPages } = await listOrdersForUserPaged(userId, pageNum, PAGE_SIZE);

  // "Fix your info" requests from admin, plus the field labels to show.
  const itemIds = (orders as any[]).flatMap((o) => (o.items ?? []).map((it: any) => it.id));
  const [fixStates, labels, images] = await Promise.all([
    loadFixStates(itemIds),
    fieldLabels(itemIds),
    productImages(itemIds),
  ]);
  for (const o of orders as any[]) {
    for (const it of o.items ?? []) {
      const st = fixStates[it.id];
      it.fieldLabels = labels[it.id] ?? {};
      it.productImage = images[it.id] ?? null;
      it.fix = st
        ? {
            request: st.request
              ? { fields: st.request.fields, labels: st.request.labels ?? {}, reason: st.request.reason, note: st.request.note }
              : null,
            resubmittedAt: st.resubmittedAt,
          }
        : null;
    }
  }

  const hasOrders = total > 0;

  return (
    <div className="space-y-6">
      <header>
        <h1 className="text-2xl font-semibold text-slate-100">Your orders</h1>
        <p className="mt-1 text-sm text-slate-400">
          All purchases made with your PremiumCity wallet.
        </p>
      </header>

      {!hasOrders && (
        <p className="text-sm text-slate-400">You don&apos;t have any orders yet.</p>
      )}

      {hasOrders && (
        <OrdersListClient
          orders={orders as any[]}
          page={page}
          totalPages={totalPages}
          total={total}
        />
      )}
    </div>
  );
}
