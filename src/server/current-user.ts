import { ensureUser } from "@/server/repositories";
import { requireEnv } from "@/server/env";
import { getSmtpReadiness } from "@/server/smtp";

export async function requireCurrentUser() {
  const email = requireEnv("APP_OWNER_EMAIL");
  const name = process.env.APP_OWNER_NAME ?? "Email Bot Owner";

  return ensureUser({
    email,
    name,
  });
}

export async function getCurrentUserWithSenderStatus() {
  const user = await requireCurrentUser();
  const sender = getSmtpReadiness();

  return {
    user,
    sender,
    isSenderConfigured: sender.isConfigured,
  };
}
