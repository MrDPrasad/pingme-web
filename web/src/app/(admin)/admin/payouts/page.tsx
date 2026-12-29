'use client';

import { useState } from 'react';
import { paiseToInrString } from '@pingme/shared';
import { callFn } from '@/lib/repo';
import { exportToCsv } from '@/lib/csv';
import { Card, btnPrimary, btnSecondary, fieldLabel } from '@/components/ui';

interface PayoutBatchItem {
  providerId: string;
  providerName: string;
  bookingCount: number;
  amountPaise: number;
  held: boolean;
}

export default function AdminPayoutsPage() {
  const [batch, setBatch] = useState<{ id: string; items: PayoutBatchItem[] } | null>(null);
  const [csvInput, setCsvInput] = useState('');
  const [reconResult, setReconResult] = useState<{
    matched: Array<{ orderId: string; bookingId: string; amountPaise: number }>;
    mismatches: Array<{ orderId: string; reason: string; expectedPaise?: number; actualPaise: number }>;
  } | null>(null);
  const [msg, setMsg] = useState('');

  async function generateBatch() {
    setMsg('');
    try {
      const res = await callFn<undefined, { id: string; items: PayoutBatchItem[] }>('adminGeneratePayoutBatch');
      setBatch(res);
      setMsg(`Generated batch ${res.id}.`);
    } catch (err) {
      setMsg(err instanceof Error ? err.message : 'Batch generation failed.');
    }
  }

  async function reconcile() {
    const lines = csvInput.trim().split(/\r?\n/).filter(Boolean);
    const rows = lines.map((line) => {
      const [orderId, paymentId, amountPaiseStr] = line.split(',').map((s) => s.trim());
      return { orderId, paymentId: paymentId || '', amountPaise: Number(amountPaiseStr || 0) };
    });
    try {
      const res = await callFn<
        { rows: typeof rows },
        NonNullable<typeof reconResult>
      >('adminReconcileSettlement', { rows });
      setReconResult(res);
    } catch (err) {
      setMsg(err instanceof Error ? err.message : 'Reconciliation failed.');
    }
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-semibold text-black">Payouts & reconciliation</h1>
          <p className="text-xs text-neutral-500">Weekly UPI payout batches, settlement matching, and Razorpay Route (feature-flagged).</p>
        </div>
        <button type="button" onClick={generateBatch} className={`${btnPrimary} !w-auto px-5`}>
          Generate weekly batch
        </button>
      </div>

      {msg && <p className="text-sm text-black">{msg}</p>}

      {batch && (
        <Card className="space-y-3">
          <div className="flex items-center justify-between">
            <p className="font-mono text-sm font-semibold text-black">{batch.id}</p>
            <button
              type="button"
              onClick={() => exportToCsv(`${batch.id}-upi.csv`, batch.items as unknown as Array<Record<string, unknown>>)}
              className={`${btnSecondary} !w-auto px-4 !py-2 text-xs`}
            >
              Export UPI CSV
            </button>
          </div>
          {batch.items.map((item) => (
            <div key={item.providerId} className="flex justify-between text-sm border-t border-neutral-100 pt-2">
              <span>{item.providerName} ({item.bookingCount} jobs){item.held ? ' · ON HOLD' : ''}</span>
              <span className="font-semibold">{paiseToInrString(item.amountPaise)}</span>
            </div>
          ))}
        </Card>
      )}

      <Card className="space-y-3">
        <label htmlFor="recon-csv" className={fieldLabel}>
          Razorpay settlement reconciliation (orderId,paymentId,amountPaise per line)
        </label>
        <textarea
          id="recon-csv"
          rows={4}
          placeholder="order_123,pay_456,19900"
          value={csvInput}
          onChange={(e) => setCsvInput(e.target.value)}
          className="w-full rounded-xl border border-neutral-300 p-3 font-mono text-xs"
        />
        <button type="button" onClick={reconcile} className={`${btnSecondary} !w-auto px-5`}>
          Reconcile settlement
        </button>
        {reconResult && (
          <div className="space-y-2 pt-2 text-sm">
            <p className="font-medium text-black">
              Matched: {reconResult.matched.length} · Mismatches: {reconResult.mismatches.length}
            </p>
            {reconResult.mismatches.map((m, i) => (
              <p key={i} className="text-xs text-black">
                {m.orderId}: {m.reason} (actual {m.actualPaise}p{m.expectedPaise !== undefined ? `, expected ${m.expectedPaise}p` : ''})
              </p>
            ))}
          </div>
        )}
      </Card>
    </div>
  );
}
