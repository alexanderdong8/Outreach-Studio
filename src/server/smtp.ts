import nodemailer from "nodemailer";

import { getEnv, requireEnv } from "@/server/env";

type SmtpAttachment = {
  fileName: string;
  contentType: string;
  content: Buffer;
};

export function getSmtpReadiness() {
  const env = getEnv();
  const host = env.SMTP_HOST ?? "";
  const user = env.SMTP_USER ?? env.APP_OWNER_EMAIL ?? "";
  const pass = env.SMTP_PASS ?? "";
  const port = env.SMTP_PORT ?? 465;
  const secure = env.SMTP_SECURE ?? true;

  return {
    isConfigured: Boolean(host && user && pass),
    host,
    port,
    secure,
    user,
  };
}

function createTransport() {
  const env = getEnv();
  const host = requireEnv("SMTP_HOST");
  const user = env.SMTP_USER ?? requireEnv("APP_OWNER_EMAIL");
  const pass = requireEnv("SMTP_PASS");
  const port = env.SMTP_PORT ?? 465;
  const secure = env.SMTP_SECURE ?? true;

  return nodemailer.createTransport({
    host,
    port,
    secure,
    auth: {
      user,
      pass,
    },
  });
}

export async function sendOwnerSmtpMessage(input: {
  to: string;
  subject: string;
  body: string;
  attachment?: SmtpAttachment;
}) {
  const ownerEmail = requireEnv("APP_OWNER_EMAIL");
  const ownerName = process.env.APP_OWNER_NAME ?? "Email Bot Owner";
  const transport = createTransport();

  const result = await transport.sendMail({
    from: `${ownerName} <${ownerEmail}>`,
    to: input.to,
    subject: input.subject,
    text: input.body,
    attachments: input.attachment
      ? [
          {
            filename: input.attachment.fileName,
            contentType: input.attachment.contentType,
            content: input.attachment.content,
          },
        ]
      : undefined,
  });

  return result.messageId;
}
