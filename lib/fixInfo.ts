// lib/fixInfo.ts
// "Ask customer to fix info": for a pending manual order, the admin asks the
// customer to correct some of what they typed at checkout (wrong password,
// 2-step on…). The order stays paid and pending the whole time; the customer
// edits only the asked fields and resubmits; the admin gets a Telegram alert.

import { getServiceSupabaseClient } from './supabase';
import { sendEmail, tplFixInfoRequest } from './email';
import { sendTelegramMessage } from './telegram';

export const FIX_MAX_ASKS = 3;
export const FIX_REMIND_AFTER_MS = 24 * 3600 * 1000;
export const FIX_NO_REPLY_MS = 7 * 24 * 3600 * 1000;
export const FIX_REASONS = ['Wrong password', '2-step verification is on', 'Wrong email', 'Other'] as const;

export type FixRequest = {
  fields: string[];
  /** fieldId → label shown to people (from the product's checkout fields) */
  labels?: Record<string, string>;
  reason: string;
  note: string | null;
  askedAt: string;
  count: number;
  remindedAt?: string | null;
};
export type FixEvent = {
  at: string;
  kind: 'asked' | 'resubmitted' | 'reminded' | 'refunded';
  fields?: string[];
  reason?: string;
  note?: string | null;
};
export type FixState = { request: FixRequest | null; history: FixEvent[]; resubmittedAt: string | null };

const SITE_URL = (process.env.NEXT_PUBLIC_SITE_URL || 'https://pcitystore.com').replace(/\/$/, '');
const MIGRATION_HINT = 'Run supabase/migrations/0014_order_fix_requests.sql in Supabase first.';

function esc(v: string) {
  return v.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
}

/** Fix state per order item. Empty (no errors) before the migration is run. */
export async function loadFixStates(itemIds: string[]): Promise<Record<string, FixState>> {
  const out: Record<string, FixState> = {};
  if (!itemIds.length) return out;
  try {
    const supabase = getServiceSupabaseClient();
    for (let i = 0; i < itemIds.length; i += 200) {
      const { data, error } = await supabase
        .from('order_items')
        .select('id,fix_request,fix_history')
        .in('id', itemIds.slice(i, i + 200));
      if (error) return out;
      for (const r of (data ?? []) as any[]) {
        const history = Array.isArray(r.fix_history) ? (r.fix_history as FixEvent[]) : [];
        if (!r.fix_request && !history.length) continue;
        const lastResubmit = [...history].reverse().find((h) => h.kind === 'resubmitted');
        out[String(r.id)] = {
          request: (r.fix_request as FixRequest) ?? null,
          history,
          resubmittedAt: lastResubmit?.at ?? null,
        };
      }
    }
  } catch {
    /* feature off until migration */
  }
  return out;
}

/** fieldId → label for each order item, from its product's checkout fields. */
export async function fieldLabels(itemIds: string[]): Promise<Record<string, Record<string, string>>> {
  const out: Record<string, Record<string, string>> = {};
  if (!itemIds.length) return out;
  try {
    const supabase = getServiceSupabaseClient();
    const { data: items } = await supabase.from('order_items').select('id,product_id').in('id', itemIds.slice(0, 500));
    const productIds = Array.from(new Set(((items ?? []) as any[]).map((i) => i.product_id).filter(Boolean)));
    if (!productIds.length) return out;
    const { data: prods } = await supabase.from('products').select('id,input_schema').in('id', productIds);
    const byProduct: Record<string, Record<string, string>> = {};
    for (const p of (prods ?? []) as any[]) {
      const map: Record<string, string> = {};
      for (const f of (Array.isArray(p.input_schema) ? p.input_schema : []) as any[]) {
        if (f?.id) map[String(f.id)] = String(f.label || f.id);
      }
      byProduct[String(p.id)] = map;
    }
    for (const i of (items ?? []) as any[]) out[String(i.id)] = byProduct[String(i.product_id)] ?? {};
  } catch {
    /* labels fall back to ids */
  }
  return out;
}

async function loadItem(itemId: string) {
  const supabase = getServiceSupabaseClient();
  const { data: item, error } = await supabase
    .from('order_items')
    .select('id,order_id,product_name,variant_name,product_type,manual_input,fix_request,fix_history')
    .eq('id', itemId)
    .maybeSingle();
  if (error) throw new Error(/fix_(request|history)/.test(error.message) ? MIGRATION_HINT : error.message);
  if (!item) throw new Error('Order item not found.');
  const { data: order } = await supabase
    .from('orders')
    .select('id,user_id,status')
    .eq('id', (item as any).order_id)
    .maybeSingle();
  if (!order) throw new Error('Order not found.');
  const { data: delivered } = await supabase.from('inventory_items').select('id').eq('order_item_id', itemId).limit(1);
  return { item: item as any, order: order as any, delivered: ((delivered ?? []) as any[]).length > 0 };
}

function itemLabel(item: any) {
  return [item.product_name, item.variant_name].filter(Boolean).join(' · ');
}

/** Admin: ask the customer to fix some fields. Emails them. */
export async function requestFix(input: {
  itemId: string;
  fields: string[];
  reason: string;
  note?: string | null;
}): Promise<{ count: number }> {
  const { item, order, delivered } = await loadItem(input.itemId);
  if (item.product_type !== 'MANUAL') throw new Error('Only manual orders can be sent back for fixing.');
  if (delivered) throw new Error('This item is already delivered.');
  const keys = Object.keys((item.manual_input ?? {}) as Record<string, unknown>);
  const fields = input.fields.filter((f) => keys.includes(f));
  if (!fields.length) throw new Error('Tick at least one field to fix.');
  const reason = String(input.reason || '').trim().slice(0, 80) || 'Please check your details';
  const note = String(input.note || '').trim().slice(0, 300) || null;

  const history: FixEvent[] = Array.isArray(item.fix_history) ? item.fix_history : [];
  const count = history.filter((h) => h.kind === 'asked').length + 1;
  if (count > FIX_MAX_ASKS) throw new Error(`Already asked ${FIX_MAX_ASKS} times — please contact the customer directly.`);

  const now = new Date().toISOString();
  const labelMap = (await fieldLabels([item.id]))[item.id] ?? {};
  const labels = Object.fromEntries(fields.map((f) => [f, labelMap[f] ?? f]));
  const request: FixRequest = { fields, labels, reason, note, askedAt: now, count, remindedAt: null };
  const supabase = getServiceSupabaseClient();
  const { error } = await supabase
    .from('order_items')
    .update({
      fix_request: request,
      fix_history: [...history, { at: now, kind: 'asked', fields: fields.map((f) => labels[f]), reason, note }],
    })
    .eq('id', item.id);
  if (error) throw new Error(/fix_(request|history)/.test(error.message) ? MIGRATION_HINT : error.message);

  await emailCustomer(order.user_id, item, request, false);
  return { count };
}

async function emailCustomer(userId: string, item: any, req: FixRequest, reminder: boolean) {
  try {
    const supabase = getServiceSupabaseClient();
    const { data: user } = await supabase.from('users').select('email,name').eq('id', userId).maybeSingle();
    const email = (user as any)?.email;
    if (!email) return;
    const mail = tplFixInfoRequest({
      name: (user as any)?.name || String(email).split('@')[0],
      productName: itemLabel(item),
      orderShort: String(item.order_id).slice(0, 8).toUpperCase(),
      fields: req.fields.map((f) => req.labels?.[f] ?? f),
      reason: req.reason,
      note: req.note,
      reminder,
    });
    await sendEmail({ to: email, ...mail });
  } catch (e) {
    console.error('[fixInfo] email failed', e);
  }
}

/** Customer: send corrected values for the asked fields. */
export async function submitFix(input: { itemId: string; userId: string; values: Record<string, string> }): Promise<void> {
  const { item, order, delivered } = await loadItem(input.itemId);
  if (order.user_id !== input.userId) throw new Error('Order not found.');
  if (delivered) throw new Error('This order is already delivered.');
  const req = item.fix_request as FixRequest | null;
  if (!req) throw new Error('Nothing to fix on this order.');

  const current = { ...((item.manual_input ?? {}) as Record<string, string>) };
  const changed: string[] = [];
  for (const f of req.fields) {
    const v = String(input.values?.[f] ?? '').trim();
    const label = req.labels?.[f] ?? f;
    if (!v) throw new Error(`Please fill in ${label}.`);
    if (v.length > 500) throw new Error(`${label} is too long.`);
    if (v !== String(current[f] ?? '')) changed.push(f);
    current[f] = v;
  }

  const now = new Date().toISOString();
  const history: FixEvent[] = Array.isArray(item.fix_history) ? item.fix_history : [];
  const supabase = getServiceSupabaseClient();
  const { error } = await supabase
    .from('order_items')
    .update({
      manual_input: current,
      fix_request: null,
      fix_history: [
        ...history,
        { at: now, kind: 'resubmitted', fields: (changed.length ? changed : req.fields).map((f) => req.labels?.[f] ?? f) },
      ],
    })
    .eq('id', item.id);
  if (error) throw new Error(error.message);

  try {
    const { data: user } = await supabase.from('users').select('email').eq('id', order.user_id).maybeSingle();
    await sendTelegramMessage({
      text: [
        '🔁 <b>Customer fixed info</b>',
        `👤 ${esc(String((user as any)?.email || ''))}`,
        `📦 ${esc(itemLabel(item))} · #${esc(String(item.order_id).slice(0, 8))}`,
        `✏️ Changed: ${esc((changed.length ? changed : req.fields).map((f) => req.labels?.[f] ?? f).join(', '))}${changed.length ? '' : ' (same as before)'}`,
      ].join('\n'),
      buttons: [[{ text: '🔗 Open order', url: `${SITE_URL}/admin/orders?orderId=${item.order_id}` }]],
    });
  } catch (e) {
    console.error('[fixInfo] telegram failed', e);
  }
}

/** Cron: one reminder email 24 h after asking. */
export async function sendFixReminders(): Promise<number> {
  const supabase = getServiceSupabaseClient();
  const { data, error } = await supabase
    .from('order_items')
    .select('id,order_id,product_name,variant_name,fix_request,fix_history')
    .or('fix_request.not.is.null')
    .limit(200);
  if (error) return 0;
  let sent = 0;
  for (const item of (data ?? []) as any[]) {
    const req = item.fix_request as FixRequest | null;
    if (!req || req.remindedAt) continue;
    if (Date.now() - new Date(req.askedAt).getTime() < FIX_REMIND_AFTER_MS) continue;
    const { data: order } = await supabase.from('orders').select('user_id').eq('id', item.order_id).maybeSingle();
    if (!order) continue;
    const now = new Date().toISOString();
    const history: FixEvent[] = Array.isArray(item.fix_history) ? item.fix_history : [];
    await supabase
      .from('order_items')
      .update({ fix_request: { ...req, remindedAt: now }, fix_history: [...history, { at: now, kind: 'reminded' }] })
      .eq('id', item.id);
    await emailCustomer((order as any).user_id, item, req, true);
    sent++;
  }
  return sent;
}

/** Admin: refund a no-reply order to the wallet and close the item. */
export async function refundFixItem(itemId: string, adminEmail?: string): Promise<number> {
  const { item, order, delivered } = await loadItem(itemId);
  if (delivered) throw new Error('This item is already delivered or closed.');
  const supabase = getServiceSupabaseClient();
  const { data: row } = await supabase
    .from('order_items')
    .select('unit_price,quantity,product_id')
    .eq('id', itemId)
    .maybeSingle();
  const amount = Math.round(Number((row as any)?.unit_price ?? 0) * Number((row as any)?.quantity ?? 1));
  if (!(amount > 0)) throw new Error('Could not work out the amount to refund.');

  // Close the item first so it can never be refunded twice.
  const { error: closeErr } = await supabase.from('inventory_items').insert({
    product_id: (row as any)?.product_id,
    order_item_id: itemId,
    payload: { type: 'note', note: `Refunded ${amount.toLocaleString()} Ks to your wallet (no reply to fix request).` },
  });
  if (closeErr) throw new Error(closeErr.message);

  const { adminCreditWallet } = await import('./wallet');
  const res = await adminCreditWallet({
    userId: order.user_id,
    amount,
    reason: `Refund · order #${String(item.order_id).slice(0, 8)} (no reply to fix request)`,
    adminEmail,
  });
  if (!res.ok) throw new Error(`Item closed but refund failed: ${res.error}. Credit the wallet manually.`);

  const now = new Date().toISOString();
  const history: FixEvent[] = Array.isArray(item.fix_history) ? item.fix_history : [];
  await supabase
    .from('order_items')
    .update({ fix_request: null, fix_history: [...history, { at: now, kind: 'refunded' }] })
    .eq('id', itemId);
  return amount;
}
