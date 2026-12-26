// app/guide/msub/page.tsx
// Public M-Sub Movie app download & tutorial page to send to Viber / Telegram customers.

import type { Metadata } from 'next';
import { MSubGuide } from '@/app/(dashboard)/orders/MSubGuide';

export const metadata: Metadata = {
  title: 'M-Sub Movie App ထည့်နည်း · PremiumCity',
  description: 'M-Sub Movie App ကို ဖုန်း၊ iPhone၊ TV၊ Computer မှာ ထည့်ပြီး ကြည့်နည်း',
};

export default function MSubGuidePage() {
  return (
    <div className="mx-auto max-w-2xl px-1 py-8">
      <h1 className="text-2xl font-bold text-white">M-Sub Movie App ထည့်နည်း</h1>
      <p className="mt-1 text-sm text-slate-400">How to install and use M-Sub Movie on your device.</p>
      <MSubGuide standalone />
    </div>
  );
}
