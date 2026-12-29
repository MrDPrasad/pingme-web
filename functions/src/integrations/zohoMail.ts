import nodemailer from 'nodemailer';
import { logSafe } from '../helpers';

export async function sendZohoEmail(params: {
  to: string;
  subject: string;
  text: string;
  html?: string;
}): Promise<{ sent: boolean; skipped?: boolean }> {
  // TODO(credential): Configure ZOHO_SMTP_USER, ZOHO_SMTP_PASS (App Password), ZOHO_FROM_EMAIL.
  const host = process.env.ZOHO_SMTP_HOST ?? 'smtp.zoho.in';
  const port = Number(process.env.ZOHO_SMTP_PORT ?? '465');
  const user = process.env.ZOHO_SMTP_USER;
  const pass = process.env.ZOHO_SMTP_PASS;
  const from = process.env.ZOHO_FROM_EMAIL ?? user;

  if (!user || !pass || !from) {
    logSafe('zoho_mail_skipped_missing_creds', { port });
    return { sent: false, skipped: true };
  }

  const transporter = nodemailer.createTransport({
    host,
    port,
    secure: port === 465,
    auth: { user, pass },
  });

  await transporter.sendMail({
    from,
    to: params.to,
    subject: params.subject,
    text: params.text,
    html: params.html,
  });

  logSafe('zoho_mail_sent', { hasHtml: Boolean(params.html) });
  return { sent: true };
}
