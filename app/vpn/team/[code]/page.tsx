// app/vpn/team/[code]/page.tsx
// Private page for a business partner: every key in his group on one link.
// No login — the code in the link is the secret, like the single-key page.

import type { Metadata } from 'next';
import { getGroupByCode, groupView } from '@/lib/vpnGroups';
import { countryName, flag } from '@/lib/vpnCatalog';
import { TeamKeysClient } from './TeamKeysClient';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';
export const revalidate = 0;

export const metadata: Metadata = {
  title: 'Team VPN keys · PremiumCity',
  robots: { index: false, follow: false },
};

export default async function TeamVpnPage({ params }: { params: { code: string } }) {
  const group = await getGroupByCode(params.code).catch(() => null);
  if (!group) {
    return (
      <div className="mx-auto max-w-md py-16 text-center">
        <h1 className="text-xl font-semibold text-slate-100">Link not found</h1>
        <p className="mt-2 text-sm text-slate-400">Please check the link or contact PremiumCity.</p>
      </div>
    );
  }

  const keys = await groupView(group);
  const ended = new Date(group.expires_at).getTime() <= Date.now();

  return (
    <TeamKeysClient
      name={group.name}
      country={`${flag(group.country)} ${countryName(group.country)}`}
      expiresAt={group.expires_at}
      ended={ended}
      keys={ended ? keys.map((k) => ({ ...k, dynamicKey: '', hiddifyLink: '' })) : keys}
    />
  );
}
