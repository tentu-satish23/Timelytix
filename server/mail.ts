import nodemailer from 'nodemailer';
import type { EmailDeliveryResult, Faculty } from '../src/types';

const SAFE_EMAIL_REGEX = /^[^\s@<>()[\],;:\\"]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}$/;

export function isValidEmailAddress(email: string): boolean {
  const trimmed = email.trim();
  if (!trimmed || trimmed.length > 254) return false;
  if (/[\r\n]/.test(trimmed)) return false;
  return SAFE_EMAIL_REGEX.test(trimmed);
}

export async function sendFacultyAccessKeyEmail(
  faculty: Faculty,
  accessKey: string
): Promise<EmailDeliveryResult> {
  const recipient = faculty.email.trim();
  if (!isValidEmailAddress(recipient)) {
    return {
      sent: false,
      recipient,
      reason: 'Invalid faculty email address format.',
    };
  }

  const host = process.env.SMTP_HOST?.trim() || '';
  const port = Number(process.env.SMTP_PORT || '587');
  const user = process.env.SMTP_USER?.trim() || '';
  const pass = process.env.SMTP_PASS?.trim() || '';
  const from = process.env.SMTP_FROM?.trim() || user;

  if (!host || !user || !pass) {
    return {
      sent: false,
      recipient,
      reason:
        'SMTP mail server is not configured (configure SMTP_HOST, SMTP_USER, and SMTP_PASS in Settings > Secrets for automatic email dispatch).',
    };
  }

  try {
    const transporter = nodemailer.createTransport({
      host,
      port: Number.isFinite(port) && port > 0 ? port : 587,
      secure: port === 465,
      auth: { user, pass },
    });

    const portalUrl = process.env.APP_URL?.trim() || 'SmartSched AI Portal';
    const info = await transporter.sendMail({
      from: `"SmartSched AI · ANITS CSD" <${from}>`,
      to: recipient,
      subject: `SmartSched AI Portal Access Key (${faculty.faculty_id})`,
      text: [
        `Dear ${faculty.name},`,
        '',
        'Dr. Adhi Narayana (Head of Department, CSD) has issued your SmartSched AI Faculty Portal access key.',
        '',
        `Faculty ID : ${faculty.faculty_id}`,
        `Access Key : ${accessKey}`,
        `Portal URL : ${portalUrl}`,
        '',
        'Please sign in under the Faculty Member tab using your Faculty ID and this Access Key.',
        'If you did not expect this message or need a key rotation, contact the CSD Department Administrator.',
        '',
        'Regards,',
        'SmartSched AI · ANITS Department of Computer Science & Data Science (CSD)',
      ].join('\n'),
    });

    return {
      sent: true,
      recipient,
      messageId: info.messageId,
    };
  } catch (err) {
    const message =
      err instanceof Error ? err.message : 'SMTP transport failed';
    return {
      sent: false,
      recipient,
      reason: `SMTP delivery error: ${message}`,
    };
  }
}
