'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { signInWithEmailAndPassword } from 'firebase/auth';
import { getFirebase } from '@/lib/firebase';
import { btnPrimary, fieldInput, fieldLabel } from '@/components/ui';

export default function AdminLoginPage() {
  const router = useRouter();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError('');
    setBusy(true);
    try {
      const { auth } = getFirebase();
      if (!auth) {
        throw new Error('Firebase Auth is not configured. Populate web/.env.local.');
      }
      await signInWithEmailAndPassword(auth, email.trim(), password);
      router.replace('/admin');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Sign-in failed.');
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
        <form onSubmit={handleSubmit} className="space-y-4">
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
      </div>
    </main>
  );
}
