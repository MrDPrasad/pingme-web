import { logSafe } from '../helpers';

export interface SendOtpResult {
  sent: boolean;
  providerRequestId?: string;
  devOnlySkipped?: boolean;
}

export async function sendFast2SmsOtp(params: {
  phone: string;
  otpCode: string;
  dltTemplateId: string;
}): Promise<SendOtpResult> {
  // TODO(credential): Provide FAST2SMS_API_KEY and FAST2SMS_SENDER_ID in Secret Manager.
  const apiKey = process.env.FAST2SMS_API_KEY;
  const senderId = process.env.FAST2SMS_SENDER_ID ?? 'PINGME';
  const templateId = params.dltTemplateId || process.env.FAST2SMS_DLT_TEMPLATE_ID || '';

  if (!apiKey) {
    if (process.env.FUNCTIONS_EMULATOR === 'true' || process.env.NODE_ENV === 'test') {
      logSafe('fast2sms_dev_skip', { hasTemplate: Boolean(templateId) });
      return { sent: true, devOnlySkipped: true };
    }
    throw new Error('FAST2SMS_API_KEY is not configured.');
  }

  const digits = params.phone.replace(/\D/g, '').slice(-10);
  const res = await fetch('https://www.fast2sms.com/dev/bulkV2', {
    method: 'POST',
    headers: {
      authorization: apiKey,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({
      route: 'dlt',
      sender_id: senderId,
      message: templateId,
      variables_values: params.otpCode,
      flash: 0,
      numbers: digits,
    }),
  });

  if (!res.ok) {
    logSafe('fast2sms_error', { status: res.status });
    throw new Error(`Fast2SMS request failed with status ${res.status}.`);
  }

  const json = (await res.json()) as { return?: boolean; request_id?: string };
  logSafe('fast2sms_sent', { ok: Boolean(json.return) });
  return { sent: Boolean(json.return), providerRequestId: json.request_id };
}
