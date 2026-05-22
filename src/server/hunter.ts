import type { TitlePresetKey } from "@/server/domain";
import { requireEnv } from "@/server/env";

type HunterVerification = {
  status?: string;
  date?: string | null;
};

type HunterSource = {
  domain?: string;
  uri?: string;
  extracted_on?: string;
  last_seen_on?: string;
  still_on_page?: boolean;
};

type HunterEmail = {
  value?: string;
  type?: string;
  confidence?: number;
  first_name?: string;
  last_name?: string;
  position?: string;
  position_raw?: string;
  seniority?: string;
  department?: string;
  linkedin?: string | null;
  verification?: HunterVerification;
  sources?: HunterSource[];
};

type HunterDomainSearchResponse = {
  data?: {
    domain?: string;
    organization?: string;
    emails?: HunterEmail[];
  };
  meta?: {
    results?: number;
  };
};

const recruiterKeywordMatchers: Record<TitlePresetKey, RegExp[]> = {
  "technical-and-campus": [
    /technical recruiter/i,
    /engineering recruiter/i,
    /software engineering recruiter/i,
    /technical sourcing/i,
    /campus recruiter/i,
    /university recruiter/i,
    /early careers recruiter/i,
    /university recruiting manager/i,
    /recruiter/i,
  ],
  "technical-only": [
    /technical recruiter/i,
    /engineering recruiter/i,
    /software engineering recruiter/i,
    /technical sourcing/i,
    /recruiter/i,
  ],
  "campus-only": [
    /campus recruiter/i,
    /university recruiter/i,
    /early careers recruiter/i,
    /university recruiting manager/i,
    /recruiter/i,
  ],
};

function verificationToConfidence(status?: string, fallbackConfidence?: number) {
  switch (status) {
    case "valid":
      return 0.98;
    case "accept_all":
      return 0.83;
    case "unknown":
      return Math.max((fallbackConfidence ?? 60) / 100, 0.72);
    case "invalid":
      return 0.05;
    default:
      return (fallbackConfidence ?? 0) / 100;
  }
}

async function hunterFetch<T>(path: string, params: URLSearchParams) {
  params.set("api_key", requireEnv("HUNTER_API_KEY"));

  const response = await fetch(`https://api.hunter.io/v2/${path}?${params.toString()}`, {
    method: "GET",
    headers: {
      Accept: "application/json",
    },
    cache: "no-store",
  });

  if (!response.ok) {
    throw new Error(`Hunter request failed (${response.status}): ${await response.text()}`);
  }

  return (await response.json()) as T;
}

function titleLooksRelevant(titlePreset: TitlePresetKey, position: string) {
  return recruiterKeywordMatchers[titlePreset].some((matcher) => matcher.test(position));
}

function buildSourceUrl(domain?: string, source?: HunterSource) {
  if (source?.uri) {
    return source.uri;
  }

  return domain ? `https://${domain}` : null;
}

export async function discoverRecruitersWithHunter(input: {
  company: string;
  titlePreset: TitlePresetKey;
  requestedCount: number;
  excludedEmails: Set<string>;
}) {
  const desiredCount = Math.min(Math.max(input.requestedCount, 1), 10);
  const params = new URLSearchParams({
    company: input.company,
    limit: String(desiredCount),
    offset: "0",
    type: "personal",
    department: "hr",
  });

  const response = await hunterFetch<HunterDomainSearchResponse>("domain-search", params);
  const domain = response.data?.domain;
  const emails = response.data?.emails ?? [];
  const candidates = [];

  for (const emailEntry of emails) {
    const email = emailEntry.value?.trim().toLowerCase();
    const position = emailEntry.position ?? emailEntry.position_raw ?? "";
    const verificationStatus = emailEntry.verification?.status;
    const confidence = verificationToConfidence(verificationStatus, emailEntry.confidence);

    if (!email || input.excludedEmails.has(email)) {
      continue;
    }

    if (!position || !titleLooksRelevant(input.titlePreset, position)) {
      continue;
    }

    if (!["valid", "accept_all", "unknown"].includes(verificationStatus ?? "") || confidence < 0.72) {
      continue;
    }

    const firstName = emailEntry.first_name?.trim() || "there";
    const lastName = emailEntry.last_name?.trim() || "";
    const fullName = `${firstName} ${lastName}`.trim();
    const source = emailEntry.sources?.[0];

    candidates.push({
      sourceId: email,
      fullName,
      firstName,
      title: position,
      email,
      linkedinUrl: emailEntry.linkedin ?? null,
      sourceUrl: buildSourceUrl(domain, source),
      confidence,
      providerPayload: {
        domain,
        organization: response.data?.organization ?? input.company,
        verificationStatus,
        hunterEmail: emailEntry,
      },
    });

    if (candidates.length >= desiredCount) {
      break;
    }
  }

  return candidates;
}
