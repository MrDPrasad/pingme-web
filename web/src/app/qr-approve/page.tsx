'use client';

import { Suspense, useState } from 'react';
import { useRouter, useSearchParams } from 'next/navigation';
import { useAuth } from '@/lib/authContext';
import { callFn } from '@/lib/repo';
import { PageHeader } from '@/components/PageHeader';
import { ButtonLink, Card, btnPrimary, btnSecondary } from '@/components/ui';

function QrApproveInner() {
  const params = useSearchParams();
  const router = useRouter();
  const { user, loading } = useAuth();
  const sessionId = params.get('s') ?? '';
  const token = params.get('t') ?? '';
  const [message, setMessage] = useState('');
  const [busy, setBusy] = useState(false);

  async function respond(action: 'approve' | 'revoke') {
    setBusy(true);
    try {
      await callFn('approveQrSession', {
        sessionId,
        token,
        deviceName: navigator.userAgent.slice(0, 60),
        action,
      });
      setMessage(action === 'approve' ? 'Laptop sign-in approved.' : 'Session revoked.');
      if (action === 'approve') setTimeout(() => router.push('/'), 1000);
    } catch (err) {
      setMessage(err instanceof Error ? err.message : 'Unable to process QR session.');
    } finally {
      setBusy(false);
    }
  }

  if (!sessionId || !token) {
    return <p className="text-[14px] text-neutral-500">Invalid QR approval link.</p>;
  }

  if (loading) return <p className="text-[14px] text-neutral-500">Loading…</p>;

  if (!user) {
    return (
      <div className="space-y-4">
        <p className="text-[15px] text-black">Sign in with your phone OTP first to approve this laptop session.</p>
        <ButtonLink href="/login" variant="primary">Sign in with OTP</ButtonLink>
      </div>
    );
  }

  return (
    <Card className="space-y-4">
      <h2 className="text-lg font-semibold text-black">Approve laptop sign-in?</h2>
      <p className="text-[13px] text-neutral-500">
        Only approve if you just opened PINGME on your laptop.
      </p>
      {message && <p className="text-[13px] font-medium text-black">{message}</p>}
      <div className="space-y-2">
        <button type="button" disabled={busy} onClick={() => respond('approve')} className={btnPrimary}>
          Approve sign-in
        </button>
        <button type="button" disabled={busy} onClick={() => respond('revoke')} className={btnSecondary}>
          Not me — revoke
        </button>
      </div>
    </Card>
  );
}

export default function QrApprovePage() {
  return (
    <>
      <PageHeader title="Approve sign-in" />
      <main className="px-4 sm:px-6 pt-8 max-w-md mx-auto">
        <Suspense fallback={<p className="text-[14px] text-neutral-500">Loading…</p>}>
          <QrApproveInner />
        </Suspense>
      </main>
    </>
  );
}
