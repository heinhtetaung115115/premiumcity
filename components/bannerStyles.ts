// Shared look for promo banners (used by the home slider and the admin page).

export type BannerColorDef = { id: string; label: string; bg: string; swatch: string; animated?: boolean };

export const BANNER_COLOR_DEFS: BannerColorDef[] = [
  // Plain gradients
  { id: 'rose', label: 'Red', bg: 'linear-gradient(120deg,#be123c,#7f1d1d)', swatch: '#e11d48' },
  { id: 'blue', label: 'Blue', bg: 'linear-gradient(120deg,#0369a1,#1e1b4b)', swatch: '#0284c7' },
  { id: 'purple', label: 'Purple', bg: 'linear-gradient(120deg,#6d28d9,#312e81)', swatch: '#7c3aed' },
  { id: 'green', label: 'Green', bg: 'linear-gradient(120deg,#059669,#064e3b)', swatch: '#059669' },
  { id: 'amber', label: 'Orange', bg: 'linear-gradient(120deg,#d97706,#7c2d12)', swatch: '#d97706' },
  { id: 'pink', label: 'Pink', bg: 'linear-gradient(120deg,#db2777,#701a75)', swatch: '#db2777' },
  { id: 'teal', label: 'Teal', bg: 'linear-gradient(120deg,#0d9488,#164e63)', swatch: '#0d9488' },
  { id: 'gold', label: 'Black & gold', bg: 'linear-gradient(120deg,#1c1917,#44403c 55%,#a16207)', swatch: '#a16207' },
  // Moving gradients
  { id: 'aurora', label: 'Aurora (moving)', bg: 'linear-gradient(120deg,#059669,#0ea5e9,#7c3aed,#059669)', swatch: 'linear-gradient(120deg,#059669,#0ea5e9,#7c3aed)', animated: true },
  { id: 'sunset', label: 'Sunset (moving)', bg: 'linear-gradient(120deg,#f43f5e,#f97316,#eab308,#f43f5e)', swatch: 'linear-gradient(120deg,#f43f5e,#f97316,#eab308)', animated: true },
  { id: 'ocean', label: 'Ocean (moving)', bg: 'linear-gradient(120deg,#1e3a8a,#0891b2,#14b8a6,#1e3a8a)', swatch: 'linear-gradient(120deg,#1e3a8a,#0891b2,#14b8a6)', animated: true },
  { id: 'candy', label: 'Candy (moving)', bg: 'linear-gradient(120deg,#ec4899,#8b5cf6,#06b6d4,#ec4899)', swatch: 'linear-gradient(120deg,#ec4899,#8b5cf6,#06b6d4)', animated: true },
  { id: 'fire', label: 'Fire (moving)', bg: 'linear-gradient(120deg,#7f1d1d,#dc2626,#f97316,#7f1d1d)', swatch: 'linear-gradient(120deg,#7f1d1d,#dc2626,#f97316)', animated: true },
];

export const BANNER_COLOR_IDS = BANNER_COLOR_DEFS.map((c) => c.id);

export function bannerColor(id: string): BannerColorDef {
  return BANNER_COLOR_DEFS.find((c) => c.id === id) ?? BANNER_COLOR_DEFS[0];
}

export const BANNER_ICON_DEFS: { id: string; label: string }[] = [
  { id: 'gift', label: 'Gift' },
  { id: 'percent', label: 'Discount %' },
  { id: 'tag', label: 'Price tag' },
  { id: 'fire', label: 'Hot' },
  { id: 'bolt', label: 'Fast' },
  { id: 'rocket', label: 'Rocket' },
  { id: 'phone', label: 'App' },
  { id: 'shield', label: 'Shield / VPN' },
  { id: 'play', label: 'Movies' },
  { id: 'music', label: 'Music' },
  { id: 'crown', label: 'Premium' },
  { id: 'star', label: 'Star' },
  { id: 'heart', label: 'Heart' },
  { id: 'wallet', label: 'Wallet / top up' },
  { id: 'clock', label: 'Clock' },
  { id: 'snow', label: 'Snowflake' },
  { id: 'none', label: 'No icon' },
];

export const BANNER_ICON_IDS = BANNER_ICON_DEFS.map((i) => i.id);
