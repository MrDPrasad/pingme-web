'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import {
  MultiFactorError,
  MultiFactorResolver,
  TotpMultiFactorGenerator,
  TotpSecret,
  getMultiFactorResolver,
  multiFactor,
  signInWithEmailAndPassword,
} from 'firebase/auth';
import { QRCodeSVG } from 'qrcode.react';
import { getFirebase } from '@/lib/firebase';
import { btnPrimary, fieldInput, fieldLabel } from '@/components/ui';

export default function AdminLoginPage() {
  const router = useRouter();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [totpCode, setTotpCode] = useState('');
  const [resolver, setResolver] = useState<MultiFactorResolver | null>(null);
  const [enrollSecret, setEnrollSecret] = useState<TotpSecret | null>(null);
  const [enrollQrUri, setEnrollQrUri] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  async function handlePasswordLogin(e: React.FormEvent) {
    e.preventDefault();
    setError('');
    setBusy(true);
    try {
      const { auth } = getFirebase();
      if (!auth) throw new Error('Firebase Auth is not configured. Populate web/.env.local.');

      const cred = await signInWithEmailAndPassword(auth, email.trim(), password);
      const enrolled = multiFactor(cred.user).enrolledFactors;

      if (enrolled.length === 0 && process.env.NEXT_PUBLIC_APP_ENV !== 'dev') {
        const session = await multiFactor(cred.user).getSession();
        const secret = await TotpMultiFactorGenerator.generateSecret(session);
        const qrUri = secret.generateQrCodeUrl(cred.user.email || email.trim(), 'PINGME Admin');
        setEnrollSecret(secret);
        setEnrollQrUri(qrUri);
        setBusy(false);
        return;
      }

      router.replace('/admin');
    } catch (err) {
      const mfErr = err as MultiFactorError;
      const { auth } = getFirebase();
      if (auth && mfErr?.code === 'auth/multi-factor-auth-required') {
        const res = getMultiFactorResolver(auth, mfErr);
        setResolver(res);
      } else {
        setError(err instanceof Error ? err.message : 'Sign-in failed.');
      }
    } finally {
      setBusy(false);
    }
  }

  async function handleVerifyMfa(e: React.FormEvent) {
    e.preventDefault();
    if (!resolver) return;
    setError('');
    setBusy(true);
    try {
      const totpHint = resolver.hints.find((h) => h.factorId === TotpMultiFactorGenerator.FACTOR_ID);
      if (!totpHint) throw new Error('No TOTP factor enrolled on this account.');
      const assertion = TotpMultiFactorGenerator.assertionForSignIn(totpHint.uid, totpCode.trim());
      await resolver.resolveSignIn(assertion);
      router.replace('/admin');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Invalid TOTP code.');
    } finally {
      setBusy(false);
    }
  }

  async function handleCompleteEnrollment(e: React.FormEvent) {
    e.preventDefault();
    const { auth } = getFirebase();
    if (!auth?.currentUser || !enrollSecret) return;
    setError('');
    setBusy(true);
    try {
      const assertion = TotpMultiFactorGenerator.assertionForEnrollment(enrollSecret, totpCode.trim());
      await multiFactor(auth.currentUser).enroll(assertion, 'PINGME Admin TOTP');
      await auth.currentUser.getIdToken(true);
      router.replace('/admin');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'TOTP enrollment failed.');
    } finally {
      setBusy(false);
    }
  }

  return (
    <main className="flex min-h-[100dvh] items-center justify-center px-4">
      <div className="w-full max-w-sm rounded-2xl border border-neutral-200 p-6 space-y-5">
        <div>
          <p className="text-xs font-bold uppercase tracking-[0.25em] text-black">PINGME</p>
          <h1 className="mt-2 text-2xl font-semibold text-black">Admin sign in</h1>
          <p className="mt-1 text-[13px] text-neutral-500">
            Email, password, and TOTP two-factor authentication required.
          </p>
        </div>

        {enrollQrUri ? (
          <form onSubmit={handleCompleteEnrollment} className="space-y-4">
            <p className="text-[13px] text-black">
              Scan this QR code with your authenticator app, then enter the 6-digit code to enroll TOTP:
            </p>
            <div className="flex justify-center rounded-xl border border-neutral-200 p-3 bg-white">
              <QRCodeSVG value={enrollQrUri} size={160} fgColor="#000000" bgColor="#ffffff" />
            </div>
            <div>
              <label htmlFor="enroll-totp" className={fieldLabel}>6-digit TOTP code</label>
              <input
                id="enroll-totp"
                type="text"
                inputMode="numeric"
                maxLength={6}
                required
                value={totpCode}
                onChange={(e) => setTotpCode(e.target.value.replace(/\D/g, '').slice(0, 6))}
                className={`${fieldInput} text-center font-mono text-lg tracking-widest`}
              />
            </div>
            {error && <p className="text-[13px] text-black">{error}</p>}
            <button type="submit" disabled={busy || totpCode.length !== 6} className={btnPrimary}>
              {busy ? 'Enrolling…' : 'Complete TOTP setup'}
            </button>
          </form>
        ) : resolver ? (
          <form onSubmit={handleVerifyMfa} className="space-y-4">
            <p className="text-[13px] text-black">Enter the 6-digit TOTP code from your authenticator app.</p>
            <div>
              <label htmlFor="verify-totp" className={fieldLabel}>TOTP code</label>
              <input
                id="verify-totp"
                type="text"
                inputMode="numeric"
                maxLength={6}
                required
                value={totpCode}
                onChange={(e) => setTotpCode(e.target.value.replace(/\D/g, '').slice(0, 6))}
                className={`${fieldInput} text-center font-mono text-lg tracking-widest`}
              />
            </div>
            {error && <p className="text-[13px] text-black">{error}</p>}
            <button type="submit" disabled={busy || totpCode.length !== 6} className={btnPrimary}>
              {busy ? 'Verifying…' : 'Verify TOTP'}
            </button>
          </form>
        ) : (
          <form onSubmit={handlePasswordLogin} className="space-y-4">
            <div>
              <label htmlFor="admin-email" className={fieldLabel}>Email</label>
              <input
                id="admin-email"
                type="email"
                autoComplete="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                className={fieldInput}
              />
            </div>
            <div>
              <label htmlFor="admin-password" className={fieldLabel}>Password</label>
              <input
                id="admin-password"
                type="password"
                autoComplete="current-password"
                required
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                className={fieldInput}
              />
            </div>
            {error && <p className="text-[13px] text-black">{error}</p>}
            <button type="submit" disabled={busy} className={btnPrimary}>
              {busy ? 'Signing in…' : 'Sign in'}
            </button>
          </form>
        )}
      </div>
    </main>
  );
}
