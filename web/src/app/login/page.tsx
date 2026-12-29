'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { signInWithCustomToken } from 'firebase/auth';
import { getFirebase } from '@/lib/firebase';
import { callFn } from '@/lib/repo';
import { PageHeader } from '@/components/PageHeader';
import { btnPrimary, fieldInput, fieldLabel } from '@/components/ui';
import { useOnlineStatus } from '@/components/OfflineBanner';

export default function LoginPage() {
  const router = useRouter();
  const online = useOnlineStatus();
  const [phone, setPhone] = useState('');
  const [phoneError, setPhoneError] = useState('');
  const [otpSent, setOtpSent] = useState(false);
  const [devCodeHint, setDevCodeHint] = useState<string | null>(null);
  const [otp, setOtp] = useState('');
  const [otpError, setOtpError] = useState('');
  const [submitting, setSubmitting] = useState(false);

  async function handleRequestOtp(e: React.FormEvent) {
    e.preventDefault();
    if (!online) {
      setPhoneError('You are offline. Connect to the internet to sign in.');
      return;
    }
    const cleaned = phone.trim();
    if (!/^\+?\d{10,13}$/.test(cleaned)) {
      setPhoneError('Enter a valid mobile number (10 to 13 digits).');
      return;
    }
    setPhoneError('');
    setSubmitting(true);
    try {
      const res = await callFn<{ phone: string; role: 'customer' }, { ok: boolean; devOnlyCode?: string }>(
        'requestOtp',
        { phone: cleaned, role: 'customer' }
      );
      setOtpSent(true);
      setDevCodeHint(res.devOnlyCode ?? null);
    } catch (err) {
      setPhoneError(err instanceof Error ? err.message : 'Unable to send OTP.');
    } finally {
      setSubmitting(false);
    }
  }

  async function handleVerify(e: React.FormEvent) {
    e.preventDefault();
    setOtpError('');
    setSubmitting(true);
    try {
      const res = await callFn<{ phone: string; code: string; role: 'customer' }, { customToken: string }>(
        'verifyOtp',
        { phone: phone.trim(), code: otp.trim(), role: 'customer' }
      );
      const { auth } = getFirebase();
      if (!auth) throw new Error('Firebase Auth is not configured.');
      await signInWithCustomToken(auth, res.customToken);
      router.push('/');
    } catch (err) {
      setOtpError(err instanceof Error ? err.message : 'Verification failed.');
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <>
      <PageHeader title="Sign in" />
      <main className="px-4 sm:px-6 pt-6 pb-8 max-w-md mx-auto">
        <form onSubmit={handleRequestOtp} noValidate>
          <label htmlFor="mobile-number" className={fieldLabel}>
            Mobile number
          </label>
          <input
            id="mobile-number"
            type="tel"
            inputMode="tel"
            autoComplete="tel"
            placeholder="+919876543210"
            value={phone}
            onChange={(e) => {
              setPhone(e.target.value);
              if (phoneError) setPhoneError('');
            }}
            className={fieldInput}
          />
          {phoneError && <p className="mt-2 text-[13px] text-black">{phoneError}</p>}
          <button type="submit" disabled={submitting || !online} className={`${btnPrimary} mt-4`}>
            {submitting && !otpSent ? 'Sending OTP…' : otpSent ? 'Resend OTP' : 'Send OTP'}
          </button>
        </form>

        {otpSent && (
          <form onSubmit={handleVerify} className="mt-8 border-t border-neutral-200 pt-6">
            <p className="text-[13px] text-neutral-500">
              Enter the 6-digit verification code sent via SMS.
            </p>
            {devCodeHint && (
              <p className="mt-2 rounded-xl border border-neutral-200 bg-neutral-50 px-3 py-2 font-mono text-xs text-black">
                Emulator-only code: {devCodeHint}
              </p>
            )}

            <div className="mt-4">
              <label htmlFor="otp-code" className={fieldLabel}>
                SMS OTP code
              </label>
              <input
                id="otp-code"
                type="text"
                inputMode="numeric"
                autoComplete="one-time-code"
                maxLength={6}
                placeholder="123456"
                value={otp}
                onChange={(e) => {
                  setOtp(e.target.value.replace(/\D/g, '').slice(0, 6));
                  setOtpError('');
                }}
                className={`${fieldInput} text-center font-mono text-lg tracking-widest`}
              />
            </div>

            {otpError && <p className="mt-3 text-[13px] text-black">{otpError}</p>}

            <button
              type="submit"
              disabled={otp.length < 4 || submitting || !online}
              className={`${btnPrimary} mt-5`}
            >
              {submitting ? 'Verifying…' : 'Verify & sign in'}
            </button>
          </form>
        )}
      </main>
    </>
  );
}
