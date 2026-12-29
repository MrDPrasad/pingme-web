'use client';

import { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import { QRCodeSVG } from 'qrcode.react';
import { signInWithCustomToken } from 'firebase/auth';
import { getFirebase } from '@/lib/firebase';
import { callFn } from '@/lib/repo';
import { PageHeader } from '@/components/PageHeader';
import { btnSecondary } from '@/components/ui';

export default function QrPage() {
  const router = useRouter();
  const [session, setSession] = useState<{ sessionId: string; token: string; approveUrl: string; expiresAt: string } | null>(null);
  const [status, setStatus] = useState<'loading' | 'pending' | 'expired' | 'revoked' | 'error'>('loading');
  const [error, setError] = useState('');

  async function initSession() {
    setStatus('loading');
    setError('');
    try {
      const res = await callFn<
        { browserInfo: string; approxLocation: string },
        { sessionId: string; token: string; approveUrl: string; expiresAt: string }
      >('createQrSession', {
        browserInfo: typeof navigator !== 'undefined' ? navigator.userAgent.slice(0, 80) : 'Browser',
        approxLocation: 'India',
      });
      setSession(res);
      setStatus('pending');
    } catch (err) {
      setStatus('error');
      setError(err instanceof Error ? err.message : 'Unable to start QR sign-in.');
    }
  }

  useEffect(() => {
    initSession();
  }, []);

  useEffect(() => {
    if (!session || status !== 'pending') return;
    const timer = window.setInterval(async () => {
      try {
        const poll = await callFn<{ sessionId: string; token: string }, { status: string }>(
          'pollQrSession',
          { sessionId: session.sessionId, token: session.token }
        );
        if (poll.status === 'approved') {
          window.clearInterval(timer);
          const claimed = await callFn<{ sessionId: string; token: string }, { customToken: string }>(
            'claimQrSession',
            { sessionId: session.sessionId, token: session.token }
          );
          const { auth } = getFirebase();
          if (auth) {
            await signInWithCustomToken(auth, claimed.customToken);
            router.push('/');
          }
        } else if (poll.status === 'expired' || poll.status === 'revoked') {
          setStatus(poll.status);
          window.clearInterval(timer);
        }
      } catch {
        // Keep polling until expiry
      }
    }, 2500);
    return () => window.clearInterval(timer);
  }, [session, status, router]);

  return (
    <>
      <PageHeader title="Sign in from laptop" />
      <main className="px-4 sm:px-6 pt-10 pb-8 flex flex-col items-center max-w-md mx-auto">
        {session && status === 'pending' && (
          <div className="rounded-2xl border border-neutral-200 bg-white p-5">
            <QRCodeSVG value={session.approveUrl} size={208} fgColor="#000000" bgColor="#ffffff" />
          </div>
        )}

        {status === 'loading' && <p className="text-[14px] text-neutral-500">Generating secure QR…</p>}
        {status === 'expired' && <p className="text-[14px] text-black">This QR code expired.</p>}
        {status === 'revoked' && <p className="text-[14px] text-black">Sign-in request was rejected on phone.</p>}
        {status === 'error' && <p className="text-[14px] text-black">{error}</p>}

        <p className="mt-8 w-full text-[15px] leading-relaxed text-neutral-500 text-center">
          Open PINGME on your phone, scan this code, and confirm sign-in. It expires in 2 minutes and works once.
        </p>

        {(status === 'expired' || status === 'revoked' || status === 'error') && (
          <button type="button" onClick={initSession} className={`${btnSecondary} mt-6`}>
            Generate new code
          </button>
        )}
      </main>
    </>
  );
}
