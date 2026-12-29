'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { signInWithCustomToken } from 'firebase/auth';
import { getFirebase } from '@/lib/firebase';
import { callFn } from '@/lib/repo';
import { PageHeader } from '@/components/PageHeader';
import { btnPrimary, fieldInput, fieldLabel } from '@/components/ui';

export default function ProviderLoginPage() {
  const router = useRouter();
  const [phone, setPhone] = useState('');
  const [otpSent, setOtpSent] = useState(false);
  const [devCode, setDevCode] = useState<string | null>(null);
  const [otp, setOtp] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  async function requestCode(e: React.FormEvent) {
    e.preventDefault();
    setError('');
    setBusy(true);
    try {
      const res = await callFn<{ phone: string; role: 'provider' }, { devOnlyCode?: string }>(
        'requestOtp',
        { phone: phone.trim(), role: 'provider' }
      );
      setOtpSent(true);
      setDevCode(res.devOnlyCode ?? null);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to send OTP.');
    } finally {
      setBusy(false);
    }
  }

  async function verifyCode(e: React.FormEvent) {
    e.preventDefault();
    setError('');
    setBusy(true);
    try {
      const res = await callFn<{ phone: string; code: string; role: 'provider' }, { customToken: string }>(
        'verifyOtp',
        { phone: phone.trim(), code: otp.trim(), role: 'provider' }
      );
      const { auth } = getFirebase();
      if (!auth) throw new Error('Firebase Auth is not configured.');
      await signInWithCustomToken(auth, res.customToken);
      router.replace('/provider');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Verification failed.');
    } finally {
      setBusy(false);
    }
  }

  return (
    <>
      <PageHeader title="Provider sign in" back={false} />
      <main className="px-4 sm:px-6 pt-8 max-w-md mx-auto space-y-6">
        <form onSubmit={requestCode} className="space-y-4">
          <div>
            <label htmlFor="prov-phone" className={fieldLabel}>Mobile number</label>
            <input
              id="prov-phone"
              type="tel"
              placeholder="+919876543210"
              value={phone}
              onChange={(e) => setPhone(e.target.value)}
              className={fieldInput}
              required
            />
          </div>
          <button type="submit" disabled={busy} className={btnPrimary}>
            {otpSent ? 'Resend OTP' : 'Send OTP'}
          </button>
        </form>

        {otpSent && (
          <form onSubmit={verifyCode} className="space-y-4 border-t border-neutral-200 pt-6">
            {devCode && (
              <p className="rounded-xl border border-neutral-200 bg-neutral-50 px-3 py-2 font-mono text-xs text-black">
                Emulator-only code: {devCode}
              </p>
            )}
            <div>
              <label htmlFor="prov-otp" className={fieldLabel}>6-digit OTP</label>
              <input
                id="prov-otp"
                type="text"
                inputMode="numeric"
                maxLength={6}
                value={otp}
                onChange={(e) => setOtp(e.target.value.replace(/\D/g, '').slice(0, 6))}
                className={`${fieldInput} text-center font-mono text-lg tracking-widest`}
              />
            </div>
            <button type="submit" disabled={otp.length < 4 || busy} className={btnPrimary}>
              Verify & continue
            </button>
          </form>
        )}

        {error && <p className="text-[13px] text-black">{error}</p>}
      </main>
    </>
  );
}
