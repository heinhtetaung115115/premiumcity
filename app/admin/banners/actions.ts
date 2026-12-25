'use server';

import { revalidatePath } from 'next/cache';
import { requireAdmin } from '@/lib/session';
import {
  BANNER_COLORS,
  BANNER_ICONS,
  createBanner,
  deleteBanner,
  moveBanner,
  setBannerActive,
  updateBanner,
  type BannerInput,
} from '@/lib/banners';

function str(fd: FormData, k: string): string | null {
  const v = String(fd.get(k) ?? '').trim();
  return v ? v : null;
}

function readInput(fd: FormData): BannerInput {
  const kind = fd.get('kind') === 'image' ? 'image' : 'text';
  const color = String(fd.get('color') ?? 'rose');
  const icon = String(fd.get('icon') ?? 'gift');
  const ends = str(fd, 'endsAt');
  // "Show until" date = end of that day, Yangon time (UTC+06:30).
  const endsAt = ends && /^\d{4}-\d{2}-\d{2}$/.test(ends) ? new Date(`${ends}T23:59:59+06:30`).toISOString() : null;
  return {
    kind,
    tag: str(fd, 'tag'),
    title: str(fd, 'title'),
    subtitle: str(fd, 'subtitle'),
    buttonLabel: str(fd, 'buttonLabel'),
    link: str(fd, 'link'),
    color: (BANNER_COLORS as readonly string[]).includes(color) ? (color as any) : 'rose',
    icon: (BANNER_ICONS as readonly string[]).includes(icon) ? (icon as any) : 'gift',
    imageUrl: str(fd, 'imageUrl'),
    endsAt,
  };
}

function done() {
  revalidatePath('/admin/banners');
  revalidatePath('/');
}

export async function saveBannerAction(fd: FormData): Promise<void> {
  await requireAdmin();
  const input = readInput(fd);
  if (input.kind === 'text' && !input.title) throw new Error('A text banner needs a title.');
  if (input.kind === 'image' && !input.imageUrl) throw new Error('A picture banner needs a picture link.');
  const id = str(fd, 'id');
  if (id) await updateBanner(id, input);
  else await createBanner(input);
  done();
}

export async function toggleBannerAction(fd: FormData): Promise<void> {
  await requireAdmin();
  const id = str(fd, 'id');
  if (!id) return;
  await setBannerActive(id, fd.get('active') === '1');
  done();
}

export async function moveBannerAction(fd: FormData): Promise<void> {
  await requireAdmin();
  const id = str(fd, 'id');
  if (!id) return;
  await moveBanner(id, fd.get('dir') === 'up' ? 'up' : 'down');
  done();
}

export async function deleteBannerAction(fd: FormData): Promise<void> {
  await requireAdmin();
  const id = str(fd, 'id');
  if (!id) return;
  await deleteBanner(id);
  done();
}
