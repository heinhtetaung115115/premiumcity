// lib/stockAlerts.ts
// "Notify me when back in stock". One row per customer per plan; the row is
// removed once the email is sent, so each tap gives exactly one email.

import { getServiceSupabaseClient } from './supabase';
import { sendEmail, tplBackInStock } from './email';

const SITE_URL = (process.env.NEXT_PUBLIC_SITE_URL || 'https://pcitystore.com').replace(/\/$/, '');

/** Variant ids this customer is waiting on for a product. Never throws. */
export async function alertsForUser(userId: string, productId: string): Promise<string[]> {
  try {
    const supabase = getServiceSupabaseClient();
    const { data, error } = await supabase
      .from('stock_alerts')
      .select('variant_id')
      .eq('user_id', userId)
      .eq('product_id', productId)
      .limit(100);
    if (error) return [];
    return ((data ?? []) as any[]).map((r) => String(r.variant_id));
  } catch {
    return [];
  }
}

export async function addAlert(userId: string, variantId: string): Promise<{ ok: boolean; error?: string }> {
  const supabase = getServiceSupabaseClient();
  const { data: variant } = await supabase
    .from('product_variants')
    .select('id,product_id,is_active')
    .eq('id', variantId)
    .maybeSingle();
  if (!variant) return { ok: false, error: 'Plan not found.' };
  const existing = await supabase
    .from('stock_alerts')
    .select('id')
    .eq('user_id', userId)
    .eq('variant_id', variantId)
    .maybeSingle();
  if (existing.error) return { ok: false, error: 'Notify is not ready yet. Please try later.' };
  if (existing.data) return { ok: true };
  const { error } = await supabase
    .from('stock_alerts')
    .insert({ user_id: userId, product_id: (variant as any).product_id, variant_id: variantId });
  if (error && !/duplicate|unique/i.test(error.message)) return { ok: false, error: 'Could not save. Please try again.' };
  return { ok: true };
}

/**
 * Email everyone waiting on this plan (or on every plan of the product when
 * stock was added for the whole product), then remove their requests.
 * Never throws — stock upload must not fail because of email.
 */
export async function notifyBackInStock(productId: string, variantId: string | null): Promise<number> {
  try {
    const supabase = getServiceSupabaseClient();
    let q = supabase.from('stock_alerts').select('id,user_id,variant_id').eq('product_id', productId).limit(500);
    if (variantId) q = q.eq('variant_id', variantId);
    const { data: alerts, error } = await q;
    if (error || !Array.isArray(alerts) || !alerts.length) return 0;

    const { data: product } = await supabase.from('products').select('id,name,slug').eq('id', productId).maybeSingle();
    if (!product) return 0;
    const variantIds = Array.from(new Set((alerts as any[]).map((a) => String(a.variant_id))));
    const userIds = Array.from(new Set((alerts as any[]).map((a) => String(a.user_id))));
    const [{ data: variants }, { data: users }] = await Promise.all([
      supabase.from('product_variants').select('id,name').in('id', variantIds),
      supabase.from('users').select('id,email,name').in('id', userIds),
    ]);
    const variantName: Record<string, string> = {};
    for (const v of (variants ?? []) as any[]) variantName[String(v.id)] = v.name;
    const userById: Record<string, any> = {};
    for (const u of (users ?? []) as any[]) userById[String(u.id)] = u;

    const url = `${SITE_URL}/product/${(product as any).slug}`;
    let sent = 0;
    for (const a of alerts as any[]) {
      const u = userById[String(a.user_id)];
      const done = async () => {
        await supabase.from('stock_alerts').delete().eq('id', a.id);
      };
      if (!u?.email) {
        await done();
        continue;
      }
      try {
        const mail = tplBackInStock({
          name: u.name || String(u.email).split('@')[0],
          productName: (product as any).name,
          variantName: variantName[String(a.variant_id)] ?? null,
          url,
        });
        const res: any = await sendEmail({ to: u.email, ...mail });
        if (res?.ok === false) continue; // keep the request; next upload tries again
        await done();
        sent++;
      } catch (e) {
        console.error('[stockAlerts] email failed', e);
      }
    }
    return sent;
  } catch (e) {
    console.error('[stockAlerts] notify failed', e);
    return 0;
  }
}
