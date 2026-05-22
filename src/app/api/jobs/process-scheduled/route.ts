import { NextResponse } from "next/server";

import { processDueScheduledBatches } from "@/server/send-queue";

function isAuthorized(request: Request) {
  const configuredSecret = process.env.JOB_SECRET;

  if (!configuredSecret) {
    return process.env.NODE_ENV !== "production";
  }

  return request.headers.get("x-job-secret") === configuredSecret;
}

export async function POST(request: Request) {
  if (!isAuthorized(request)) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const processed = await processDueScheduledBatches();
  return NextResponse.json({ processed });
}
