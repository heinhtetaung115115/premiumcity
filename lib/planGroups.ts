// Grouped plans for a product (e.g. Gold / Platinum, each with 1 month / 6 months / 1 year)
// and the "Available on all platforms" icons. Stored on products.plan_groups / products.platforms.
// Every grouped plan is still a normal product_variant, so checkout and orders work unchanged.
import { getServiceSupabaseClient } from './supabase';

import { PLATFORM_IDS, type PlanGroup, type PlanGroupItem, type PlanGroupInput, type PlatformId } from './planGroupsShared';
export * from './planGroupsShared';

function cleanGroups(raw: any): PlanGroup[] {
  if (!Array.isArray(raw)) return [];
  return raw
    .map((g: any) => ({
      name: String(g?.name ?? '').trim(),
      emoji: String(g?.emoji ?? '').trim(),
      note: String(g?.note ?? '').trim(),
      items: Array.isArray(g?.items)
        ? g.items
            .map((it: any) => ({ variantId: String(it?.variantId ?? ''), label: String(it?.label ?? '').trim() }))
            .filter((it: PlanGroupItem) => it.variantId && it.label)
        : [],
    }))
    .filter((g: PlanGroup) => g.name && g.items.length > 0);
}

function cleanPlatforms(raw: any): PlatformId[] {
  if (!Array.isArray(raw)) return [];
  return PLATFORM_IDS.filter((p) => raw.includes(p));
}

/** Plan groups + platforms for products. Empty if the columns don't exist yet (before migration 0016). */
export async function loadProductExtras(
  productIds: string[]
): Promise<Record<string, { planGroups: PlanGroup[]; platforms: PlatformId[] }>> {
  const out: Record<string, { planGroups: PlanGroup[]; platforms: PlatformId[] }> = {};
  if (!productIds.length) return out;
  try {
    const sb = getServiceSupabaseClient();
    const { data, error } = await sb.from('products').select('id,plan_groups,platforms').in('id', productIds);
    if (error) return out;
    for (const r of (data as any[]) ?? []) {
      out[String(r.id)] = { planGroups: cleanGroups(r.plan_groups), platforms: cleanPlatforms(r.platforms) };
    }
  } catch {
    /* columns missing: no groups, no platforms */
  }
  return out;
}

export async function savePlatforms(productId: string, platforms: string[]): Promise<string | null> {
  try {
    const sb = getServiceSupabaseClient();
    const value = cleanPlatforms(platforms);
    const { error } = await sb.from('products').update({ platforms: value.length ? value : null }).eq('id', productId);
    if (error) return 'Platforms not saved — run migration 0016_plan_groups_platforms.sql first.';
    return null;
  } catch {
    return 'Platforms not saved.';
  }
}

/**
 * Save plan groups: create/update one variant per item (named "Gold Member · 1 လ"),
 * hide variants that were in the old groups but were removed (never deleted, so past
 * orders keep their plan), and store the groups on the product.
 */
export async function savePlanGroups(productId: string, groups: PlanGroupInput[]): Promise<string | null> {
  const sb = getServiceSupabaseClient();

  const { data: existingRows, error: exErr } = await sb
    .from('product_variants')
    .select('id,product_id')
    .eq('product_id', productId);
  if (exErr) return (exErr as any).message || 'Could not read plans';
  const ownIds = new Set(((existingRows as any[]) ?? []).map((r) => String(r.id)));

  const extras = await loadProductExtras([productId]);
  const oldIds = new Set((extras[productId]?.planGroups ?? []).flatMap((g) => g.items.map((i) => i.variantId)));

  const saved: PlanGroup[] = [];
  const keepIds = new Set<string>();
  let position = 1;

  for (const g of groups) {
    const name = String(g.name ?? '').trim();
    if (!name) continue;
    const group: PlanGroup = { name, emoji: String(g.emoji ?? '').trim(), note: String(g.note ?? '').trim(), items: [] };
    for (const it of g.items ?? []) {
      const label = String(it.label ?? '').trim();
      const price = Number(it.price);
      if (!label || !Number.isFinite(price) || price <= 0) continue;
      const variantName = `${name} · ${label}`;
      const id = it.variantId && ownIds.has(String(it.variantId)) ? String(it.variantId) : null;
      if (id) {
        const { error } = await sb
          .from('product_variants')
          .update({ name: variantName, price, position, is_active: true })
          .eq('id', id);
        if (error) return (error as any).message || 'Could not save a plan';
        group.items.push({ variantId: id, label });
        keepIds.add(id);
      } else {
        const { data: created, error } = await sb
          .from('product_variants')
          .insert({ product_id: productId, name: variantName, price, position, is_default: false, is_active: true })
          .select('id')
          .maybeSingle();
        if (error) return (error as any).message || 'Could not add a plan';
        const newId = String((created as any)?.id ?? '');
        if (newId) {
          group.items.push({ variantId: newId, label });
          keepIds.add(newId);
        }
      }
      position++;
    }
    if (group.items.length) saved.push(group);
  }

  // Plans removed from the groups: hide them (keeps old orders intact).
  for (const id of oldIds) {
    if (!keepIds.has(id) && ownIds.has(id)) {
      await sb.from('product_variants').update({ is_active: false }).eq('id', id);
    }
  }

  const { error: upErr } = await sb
    .from('products')
    .update({ plan_groups: saved.length ? saved : null })
    .eq('id', productId);
  if (upErr) return 'Plans saved, but groups not stored — run migration 0016_plan_groups_platforms.sql first.';
  return null;
}

