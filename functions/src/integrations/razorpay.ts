import Razorpay from 'razorpay';
import { hmacSha256Hex, safeCompareHex } from '../helpers';

let cachedClient: Razorpay | null = null;

export function getRazorpayClient(): Razorpay | null {
  // TODO(credential): Set RAZORPAY_KEY_ID and RAZORPAY_KEY_SECRET (test keys in dev/staging, live only in prod).
  const keyId = process.env.RAZORPAY_KEY_ID;
  const keySecret = process.env.RAZORPAY_KEY_SECRET;
  if (!keyId || !keySecret) return null;

  if (!cachedClient) {
    cachedClient = new Razorpay({ key_id: keyId, key_secret: keySecret });
  }
  return cachedClient;
}

export function verifyRazorpayCheckoutSignature(params: {
  orderId: string;
  paymentId: string;
  signature: string;
  secret?: string;
}): boolean {
  // TODO(credential): Provide RAZORPAY_KEY_SECRET via Secret Manager.
  const keySecret = params.secret ?? process.env.RAZORPAY_KEY_SECRET;
  if (!keySecret) {
    if (process.env.FUNCTIONS_EMULATOR === 'true') {
      return params.signature === 'emulator_test_signature';
    }
    return false;
  }
  const expected = hmacSha256Hex(`${params.orderId}|${params.paymentId}`, keySecret);
  return safeCompareHex(expected, params.signature);
}

export function verifyRazorpayWebhookSignature(params: {
  rawBody: string;
  signature: string;
  secret?: string;
}): boolean {
  // TODO(credential): Provide RAZORPAY_WEBHOOK_SECRET via Secret Manager.
  const webhookSecret = params.secret ?? process.env.RAZORPAY_WEBHOOK_SECRET;
  if (!webhookSecret) return false;
  const expected = hmacSha256Hex(params.rawBody, webhookSecret);
  return safeCompareHex(expected, params.signature);
}

export async function createRazorpayOrder(params: {
  amountPaise: number;
  receipt: string;
  notes: Record<string, string>;
}): Promise<{ id: string; amount: number; currency: string; status: string }> {
  const client = getRazorpayClient();
  if (!client) {
    if (process.env.FUNCTIONS_EMULATOR === 'true' || process.env.NODE_ENV === 'test') {
      return {
        id: `order_sim_${Date.now()}`,
        amount: params.amountPaise,
        currency: 'INR',
        status: 'created',
      };
    }
    throw new Error('Razorpay credentials are not configured.');
  }

  const order = await client.orders.create({
    amount: params.amountPaise,
    currency: 'INR',
    receipt: params.receipt,
    notes: params.notes,
  });

  return {
    id: order.id,
    amount: Number(order.amount),
    currency: order.currency,
    status: order.status,
  };
}

export async function issueRazorpayRefund(params: {
  paymentId: string;
  amountPaise: number;
  idempotencyKey: string;
  notes: Record<string, string>;
}): Promise<{ id: string; status: string }> {
  const client = getRazorpayClient();
  if (!client) {
    if (process.env.FUNCTIONS_EMULATOR === 'true' || process.env.NODE_ENV === 'test') {
      return { id: `rfnd_sim_${Date.now()}`, status: 'processed' };
    }
    throw new Error('Razorpay credentials are not configured.');
  }

  const refund = await client.payments.refund(params.paymentId, {
    amount: params.amountPaise,
    notes: { ...params.notes, idempotencyKey: params.idempotencyKey },
  });

  return { id: refund.id, status: refund.status ?? 'processed' };
}
