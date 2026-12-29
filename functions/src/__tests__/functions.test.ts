import { describe, it, expect } from 'vitest';
import { hmacSha256Hex, safeCompareHex } from '../helpers';
import {
  verifyRazorpayCheckoutSignature,
  verifyRazorpayWebhookSignature,
} from '../integrations/razorpay';

describe('Cloud Functions Security & Payment Helpers', () => {
  it('performs constant-time HMAC verification correctly', () => {
    const sig = hmacSha256Hex('123456', 'secret-key');
    expect(safeCompareHex(sig, hmacSha256Hex('123456', 'secret-key'))).toBe(true);
    expect(safeCompareHex(sig, hmacSha256Hex('654321', 'secret-key'))).toBe(false);
    expect(safeCompareHex(sig, 'short')).toBe(false);
  });

  it('verifies valid Razorpay Checkout signature and rejects mismatch', () => {
    const secret = 'rzp_test_secret_123';
    const orderId = 'order_ABC';
    const paymentId = 'pay_XYZ';
    const validSig = hmacSha256Hex(`${orderId}|${paymentId}`, secret);

    expect(
      verifyRazorpayCheckoutSignature({ orderId, paymentId, signature: validSig, secret })
    ).toBe(true);
    expect(
      verifyRazorpayCheckoutSignature({ orderId, paymentId, signature: 'tampered', secret })
    ).toBe(false);
  });

  it('verifies valid Razorpay webhook signature and rejects mismatch', () => {
    const secret = 'whsec_test_123';
    const rawBody = JSON.stringify({ event: 'payment.captured', id: 'evt_1' });
    const validSig = hmacSha256Hex(rawBody, secret);

    expect(verifyRazorpayWebhookSignature({ rawBody, signature: validSig, secret })).toBe(true);
    expect(verifyRazorpayWebhookSignature({ rawBody: rawBody + ' ', signature: validSig, secret })).toBe(false);
  });
});
