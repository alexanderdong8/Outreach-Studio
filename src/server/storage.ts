import { mkdir, readFile, writeFile } from "node:fs/promises";
import path from "node:path";

import { query } from "@/server/db/client";
import type { ResumeAssetRecord } from "@/server/domain";
import { sanitizeFileName } from "@/server/utils";

const STORAGE_ROOT = path.join(process.cwd(), "storage", "resumes");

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

export async function saveResumeForUser(input: {
  userId: string;
  file: File;
  makeDefault: boolean;
}) {
  const safeName = sanitizeFileName(input.file.name || "resume.pdf");
  const storageDir = path.join(STORAGE_ROOT, input.userId);
  const storagePath = path.join(storageDir, `${crypto.randomUUID()}-${safeName}`);

  await mkdir(storageDir, { recursive: true });
  await writeFile(storagePath, Buffer.from(await input.file.arrayBuffer()));

  if (input.makeDefault) {
    await query("UPDATE resume_assets SET is_default = FALSE WHERE user_id = $1", [input.userId]);
  }

  const result = await query<ResumeRow>(
    `INSERT INTO resume_assets (user_id, file_name, storage_path, content_type, file_size, is_default)
     VALUES ($1, $2, $3, $4, $5, $6)
     RETURNING id, user_id, file_name, storage_path, content_type, file_size, is_default, created_at`,
    [input.userId, input.file.name, storagePath, input.file.type || "application/pdf", input.file.size, input.makeDefault],
  );

  const asset = mapResume(result.rows[0]);

  if (input.makeDefault) {
    await query("UPDATE users SET default_resume_asset_id = $2, updated_at = NOW() WHERE id = $1", [input.userId, asset.id]);
  }

  return asset;
}

export async function loadResumeContent(asset: ResumeAssetRecord) {
  return readFile(asset.storagePath);
}
