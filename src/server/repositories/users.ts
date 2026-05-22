import { firstRow, query, withTransaction } from "@/server/db/client";
import type { ConnectedAccountRecord, ResumeAssetRecord, UserRecord } from "@/server/domain";

type UserRow = {
  id: string;
  email: string;
  name: string | null;
  image: string | null;
  default_resume_asset_id: string | null;
  created_at: Date;
  updated_at: Date;
};

type AccountRow = {
  id: string;
  user_id: string;
  provider: string;
  provider_account_id: string;
  access_token: string | null;
  refresh_token: string | null;
  expires_at: Date | null;
  scope: string | null;
  token_type: string | null;
  id_token: string | null;
  created_at: Date;
  updated_at: Date;
};

type ResumeRow = {
  id: string;
  user_id: string;
  file_name: string;
  storage_path: string;
  content_type: string;
  file_size: string;
  is_default: boolean;
  created_at: Date;
};

function mapUser(row: UserRow): UserRecord {
  return {
    id: row.id,
    email: row.email,
    name: row.name,
    image: row.image,
    defaultResumeAssetId: row.default_resume_asset_id,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}

function mapAccount(row: AccountRow): ConnectedAccountRecord {
  return {
    id: row.id,
    userId: row.user_id,
    provider: row.provider,
    providerAccountId: row.provider_account_id,
    accessToken: row.access_token,
    refreshToken: row.refresh_token,
    expiresAt: row.expires_at,
    scope: row.scope,
    tokenType: row.token_type,
    idToken: row.id_token,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}

function mapResume(row: ResumeRow): ResumeAssetRecord {
  return {
    id: row.id,
    userId: row.user_id,
    fileName: row.file_name,
    storagePath: row.storage_path,
    contentType: row.content_type,
    fileSize: Number(row.file_size),
    isDefault: row.is_default,
    createdAt: row.created_at,
  };
}

export async function ensureUser(input: {
  email: string;
  name?: string | null;
  image?: string | null;
}) {
  const result = await query<UserRow>(
    `INSERT INTO users (email, name, image)
     VALUES ($1, $2, $3)
     ON CONFLICT (email)
     DO UPDATE SET
       name = COALESCE(EXCLUDED.name, users.name),
       image = COALESCE(EXCLUDED.image, users.image),
       updated_at = NOW()
     RETURNING id, email, name, image, default_resume_asset_id, created_at, updated_at`,
    [input.email, input.name ?? null, input.image ?? null],
  );

  return mapUser(result.rows[0]);
}

export async function syncGoogleAccount(input: {
  email: string;
  name?: string | null;
  image?: string | null;
  providerAccountId: string;
  accessToken?: string | null;
  refreshToken?: string | null;
  expiresAt?: number | null;
  scope?: string | null;
  tokenType?: string | null;
  idToken?: string | null;
}) {
  return withTransaction(async (client) => {
    const user = await ensureUser({
      email: input.email,
      name: input.name,
      image: input.image,
    });

    await client.query(
      `INSERT INTO connected_accounts (
         user_id, provider, provider_account_id, access_token, refresh_token, expires_at, scope, token_type, id_token
       )
       VALUES ($1, 'google', $2, $3, $4, $5, $6, $7, $8)
       ON CONFLICT (provider, provider_account_id)
       DO UPDATE SET
         user_id = EXCLUDED.user_id,
         access_token = COALESCE(EXCLUDED.access_token, connected_accounts.access_token),
         refresh_token = COALESCE(EXCLUDED.refresh_token, connected_accounts.refresh_token),
         expires_at = COALESCE(EXCLUDED.expires_at, connected_accounts.expires_at),
         scope = COALESCE(EXCLUDED.scope, connected_accounts.scope),
         token_type = COALESCE(EXCLUDED.token_type, connected_accounts.token_type),
         id_token = COALESCE(EXCLUDED.id_token, connected_accounts.id_token),
         updated_at = NOW()`,
      [
        user.id,
        input.providerAccountId,
        input.accessToken ?? null,
        input.refreshToken ?? null,
        input.expiresAt ? new Date(input.expiresAt * 1000) : null,
        input.scope ?? null,
        input.tokenType ?? null,
        input.idToken ?? null,
      ],
    );

    return user;
  });
}

export async function getUserByEmail(email: string) {
  const result = await query<UserRow>(
    `SELECT id, email, name, image, default_resume_asset_id, created_at, updated_at
     FROM users
     WHERE email = $1`,
    [email],
  );

  const row = firstRow(result);
  return row ? mapUser(row) : null;
}

export async function getUserById(userId: string) {
  const result = await query<UserRow>(
    `SELECT id, email, name, image, default_resume_asset_id, created_at, updated_at
     FROM users
     WHERE id = $1`,
    [userId],
  );

  const row = firstRow(result);
  return row ? mapUser(row) : null;
}

export async function getGoogleAccountForUser(userId: string) {
  const result = await query<AccountRow>(
    `SELECT id, user_id, provider, provider_account_id, access_token, refresh_token, expires_at, scope, token_type, id_token, created_at, updated_at
     FROM connected_accounts
     WHERE user_id = $1 AND provider = 'google'
     ORDER BY updated_at DESC
     LIMIT 1`,
    [userId],
  );

  const row = firstRow(result);
  return row ? mapAccount(row) : null;
}

export async function updateGoogleAccountTokens(input: {
  userId: string;
  accessToken: string;
  refreshToken?: string | null;
  expiresAt?: Date | null;
}) {
  const result = await query<AccountRow>(
    `UPDATE connected_accounts
     SET access_token = $2,
         refresh_token = COALESCE($3, refresh_token),
         expires_at = COALESCE($4, expires_at),
         updated_at = NOW()
     WHERE user_id = $1 AND provider = 'google'
     RETURNING id, user_id, provider, provider_account_id, access_token, refresh_token, expires_at, scope, token_type, id_token, created_at, updated_at`,
    [input.userId, input.accessToken, input.refreshToken ?? null, input.expiresAt ?? null],
  );

  return mapAccount(result.rows[0]);
}

export async function listResumeAssets(userId: string) {
  const result = await query<ResumeRow>(
    `SELECT id, user_id, file_name, storage_path, content_type, file_size, is_default, created_at
     FROM resume_assets
     WHERE user_id = $1
     ORDER BY is_default DESC, created_at DESC`,
    [userId],
  );

  return result.rows.map(mapResume);
}

export async function getResumeAssetForUser(userId: string, assetId: string) {
  const result = await query<ResumeRow>(
    `SELECT id, user_id, file_name, storage_path, content_type, file_size, is_default, created_at
     FROM resume_assets
     WHERE user_id = $1 AND id = $2`,
    [userId, assetId],
  );

  const row = firstRow(result);
  return row ? mapResume(row) : null;
}
