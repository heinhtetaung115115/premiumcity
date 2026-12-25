// Promo banners for the home page slider. Edited from /admin/banners.
import { getServiceSupabaseClient } from './supabase';

export type BannerKind = 'text' | 'image';
export const BANNER_COLORS = ['rose', 'blue', 'purple', 'green', 'amber'] as const;
export const BANNER_ICONS = ['gift', 'rocket', 'shield', 'star', 'none'] as const;
export type BannerColor = (typeof BANNER_COLORS)[number];
export type BannerIcon = (typeof BANNER_ICONS)[number];

export type PromoBanner = {
  id: string;
  kind: BannerKind;
  tag: string | null;
  title: string | null;
  subtitle: string | null;
  buttonLabel: string | null;
  link: string | null;
  color: BannerColor;
  icon: BannerIcon;
  imageUrl: string | null;
  position: number;
  isActive: boolean;
  endsAt: string | null;
};

function mapRow(r: any): PromoBanner {
  return {
    id: String(r.id),
    kind: r.kind === 'image' ? 'image' : 'text',
    tag: r.tag ?? null,
    title: r.title ?? null,
    subtitle: r.subtitle ?? null,
    buttonLabel: r.button_label ?? null,
    link: r.link ?? null,
    color: (BANNER_COLORS as readonly string[]).includes(r.color) ? r.color : 'rose',
    icon: (BANNER_ICONS as readonly string[]).includes(r.icon) ? r.icon : 'gift',
    imageUrl: r.image_url ?? null,
    position: Number(r.position ?? 0),
    isActive: r.is_active !== false,
    endsAt: r.ends_at ?? null,
  };
}

/** All banners for admin, in slider order. Empty if the table isn't there yet. */
export async function listAllBanners(): Promise<PromoBanner[]> {
  try {
    const sb = getServiceSupabaseClient();
    const { data, error } = await sb.from('promo_banners').select('*').order('position', { ascending: true });
    if (error) return [];
    return ((data as any[]) ?? []).map(mapRow);
  } catch {
    return [];
  }
}

/** Banners customers should see now: shown, not past their end date, and complete enough to display. */
export async function listActiveBanners(): Promise<PromoBanner[]> {
  const now = Date.now();
  return (await listAllBanners()).filter(
    (b) =>
      b.isActive &&
      (!b.endsAt || new Date(b.endsAt).getTime() > now) &&
      (b.kind === 'image' ? !!b.imageUrl : !!b.title)
  );
}

export type BannerInput = {
  kind: BannerKind;
  tag: string | null;
  title: string | null;
  subtitle: string | null;
  buttonLabel: string | null;
  link: string | null;
  color: BannerColor;
  icon: BannerIcon;
  imageUrl: string | null;
  endsAt: string | null;
};

function toRow(b: BannerInput) {
  return {
    kind: b.kind,
    tag: b.tag,
    title: b.title,
    subtitle: b.subtitle,
    button_label: b.buttonLabel,
    link: b.link,
    color: b.color,
    icon: b.icon,
    image_url: b.imageUrl,
    ends_at: b.endsAt,
  };
}

export async function createBanner(b: BannerInput) {
  const sb = getServiceSupabaseClient();
  const all = await listAllBanners();
  const position = all.reduce((m, x) => Math.max(m, x.position), 0) + 1;
  const { error } = await sb.from('promo_banners').insert({ ...toRow(b), position, is_active: true });
  if (error) throw new Error((error as any).message || 'Could not save banner');
}

export async function updateBanner(id: string, b: BannerInput) {
  const sb = getServiceSupabaseClient();
  const { error } = await sb.from('promo_banners').update(toRow(b)).eq('id', id);
  if (error) throw new Error((error as any).message || 'Could not save banner');
}

export async function setBannerActive(id: string, active: boolean) {
  const sb = getServiceSupabaseClient();
  await sb.from('promo_banners').update({ is_active: active }).eq('id', id);
}

export async function deleteBanner(id: string) {
  const sb = getServiceSupabaseClient();
  await sb.from('promo_banners').delete().eq('id', id);
}

/** Move a banner one place up or down in the slider. */
export async function moveBanner(id: string, dir: 'up' | 'down') {
  const all = await listAllBanners();
  const i = all.findIndex((b) => b.id === id);
  const j = dir === 'up' ? i - 1 : i + 1;
  if (i < 0 || j < 0 || j >= all.length) return;
  const sb = getServiceSupabaseClient();
  // Re-number everything so positions are always distinct.
  const order = all.map((b) => b.id);
  [order[i], order[j]] = [order[j], order[i]];
  await Promise.all(order.map((bid, k) => sb.from('promo_banners').update({ position: k + 1 }).eq('id', bid)));
}
