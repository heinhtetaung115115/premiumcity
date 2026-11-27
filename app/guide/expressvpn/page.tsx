// app/guide/expressvpn/page.tsx
// Public ExpressVPN sign-in guide to send to Viber / Telegram customers.

import type { Metadata } from 'next';
import { ExpressVpnGuide } from '@/app/(dashboard)/orders/ExpressVpnGuide';

export const metadata: Metadata = {
  title: 'ExpressVPN Login ဝင်နည်း · PremiumCity',
  description: 'ExpressVPN ကို OTP code မလိုဘဲ Sign in ဝင်နည်း',
};

export default function ExpressVpnGuidePage() {
  return (
    <div className="mx-auto max-w-2xl px-1 py-8">
      <h1 className="text-2xl font-bold text-white">ExpressVPN Login ဝင်နည်း</h1>
      <p className="mt-1 text-sm text-slate-400">How to sign in to ExpressVPN without an OTP code.</p>
      <ExpressVpnGuide hasCode standalone />
    </div>
  );
}
