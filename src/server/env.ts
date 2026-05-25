import { z } from "zod";

const envSchema = z.object({
  DATABASE_URL: z.string().min(1).optional(),
  APP_OWNER_EMAIL: z.string().email().optional(),
  APP_OWNER_NAME: z.string().min(1).optional(),
  HUNTER_API_KEY: z.string().min(1).optional(),
  OPENAI_API_KEY: z.string().min(1).optional(),
  OPENAI_PARSER_MODEL: z.string().min(1).optional(),
  PDL_API_KEY: z.string().min(1).optional(),
  APP_BASE_URL: z.string().url().optional(),
  JOB_SECRET: z.string().min(1).optional(),
  SMTP_HOST: z.string().min(1).optional(),
  SMTP_PORT: z.coerce.number().int().positive().optional(),
  SMTP_SECURE: z
    .union([z.boolean(), z.string()])
    .transform((value) => {
      if (typeof value === "boolean") {
        return value;
      }

      return value === "true";
    })
    .optional(),
  SMTP_USER: z.string().min(1).optional(),
  SMTP_PASS: z.string().min(1).optional(),
});

export type AppEnv = z.infer<typeof envSchema>;

export function getEnv() {
  return envSchema.parse(process.env);
}

export function requireEnv<Key extends keyof AppEnv>(key: Key) {
  const env = getEnv();
  const value = env[key];

  if (!value) {
    throw new Error(`Missing required environment variable: ${key}`);
  }

  return value;
}
