import 'server-only';
import nodemailer from 'nodemailer';
import { INSTITUTE } from './config.js';

export function transport() {
  const { SMTP_HOST, SMTP_PORT, SMTP_USER, SMTP_PASS } = process.env;
  if (!SMTP_HOST) throw new Error('SMTP_HOST is not set');
  const port = Number(SMTP_PORT || 465);
  return nodemailer.createTransport({
    host: SMTP_HOST, port, secure: port === 465,
    auth: SMTP_USER ? { user: SMTP_USER, pass: SMTP_PASS } : undefined,
    connectionTimeout: 15000, socketTimeout: 30000,
  });
}

export async function sendDocument(type, doc, to, pdf) {
  const isCard = type === 'idCard';
  const { name, courseTitle } = doc.data;
  const text = isCard
    ? `Dear ${name},\n\nWelcome to ${INSTITUTE.name}. Your student ID card is attached to this email.\n\nID No: ${doc.number}\n\nPlease keep it with you when you visit the institute. If any detail on the card is wrong, reply to this email and we will correct it.\n\nRegards,\n${INSTITUTE.name}\n${INSTITUTE.mobile}\n${INSTITUTE.website}`
    : `Dear ${name},\n\nCongratulations on completing your ${courseTitle} Yoga Teachers Training. Your certificate is attached to this email.\n\nRegd. No: ${doc.number}\n\nIf any detail on the certificate is wrong, reply to this email and we will correct it.\n\nWe wish you health and success in your teaching.\n\nRegards,\n${INSTITUTE.name}\n${INSTITUTE.mobile}\n${INSTITUTE.website}`;
  await transport().sendMail({
    from: process.env.MAIL_FROM || process.env.SMTP_USER,
    to,
    subject: isCard ? `Your ID card from ${INSTITUTE.name}` : `Your ${courseTitle} certificate from ${INSTITUTE.name}`,
    text,
    attachments: [{ filename: `${isCard ? 'ID-Card' : 'Certificate'}-${doc.number.replace('/', '-')}.pdf`, content: Buffer.from(pdf), contentType: 'application/pdf' }],
  });
}
