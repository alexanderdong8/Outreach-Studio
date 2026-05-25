import { requireEnv } from "@/server/env";
import { normalizeCompanyName } from "@/server/utils";

const PDL_BASE_URL = "https://api.peopledatalabs.com/v5/person/search";
const PDL_MAX_BATCH = 25;

const DEFAULT_RECRUITER_PATTERNS = [
  "recruit",
  "talent acquisition",
  "sourc",
  "campus",
  "university",
  "early career",
];

type PdlPersonRecord = Record<string, unknown>;

type PdlSearchResponse = {
  data?: PdlPersonRecord[];
  total?: number;
};

type NameParts = {
  firstName: string;
  fullName: string;
  lastName: string;
};

function asRecord(value: unknown): Record<string, unknown> | null {
  return value && typeof value === "object" && !Array.isArray(value) ? (value as Record<string, unknown>) : null;
}

function asArray(value: unknown) {
  return Array.isArray(value) ? value : [];
}

function pickString(record: Record<string, unknown>, keys: string[]) {
  for (const key of keys) {
    const value = record[key];
    if (typeof value === "string" && value.trim()) {
      return value.trim();
    }
  }

  return null;
}

function countLetters(value: string | null | undefined) {
  return (value ?? "").replace(/[^A-Za-z]/g, "").length;
}

function normalizeDisplayName(value: string | null) {
  return value ? value.replace(/\s+/g, " ").trim() : "";
}

function deriveNameParts(person: PdlPersonRecord): NameParts {
  const rawFullName = normalizeDisplayName(pickString(person, ["full_name"]));
  const rawFirstName = normalizeDisplayName(pickString(person, ["first_name"]));
  const rawLastName = normalizeDisplayName(pickString(person, ["last_name"]));

  const fullNameTokens = rawFullName
    .split(/\s+/)
    .map((token) => token.trim())
    .filter(Boolean);
  const firstToken = fullNameTokens[0] ?? "";
  const trailingTokens = fullNameTokens
    .slice(1)
    .filter((token) => !/^(jr|sr|ii|iii|iv|v)\.?$/i.test(token));
  const lastToken = trailingTokens[trailingTokens.length - 1] ?? "";

  const firstName = countLetters(rawFirstName) >= 2 ? rawFirstName : firstToken || rawFirstName || "there";
  const lastName = countLetters(rawLastName) >= 2 ? rawLastName : lastToken || rawLastName || "";
  const fullName = rawFullName || [firstName, lastName].filter(Boolean).join(" ").trim() || "Unknown person";

  return {
    firstName,
    fullName,
    lastName,
  };
}

async function parsePdlError(response: Response) {
  const fallback = `PDL request failed (${response.status}).`;

  try {
    const payload = (await response.json()) as {
      error?: {
        message?: string;
        type?: string[];
      };
    };
    const message = payload.error?.message?.trim();

    if (response.status === 402) {
      return "People Data Labs search credits are currently exhausted. Add credits or wait for the search quota to reset.";
    }

    if (response.status === 429) {
      return "People Data Labs rate limit reached. Please wait a minute and try the search again.";
    }

    return message ? `People Data Labs search failed: ${message}` : fallback;
  } catch {
    return fallback;
  }
}

function normalizeLinkedInUrl(value: string | null) {
  if (!value) {
    return null;
  }

  const trimmed = value.trim();
  return /^https?:\/\//i.test(trimmed) ? trimmed : `https://${trimmed}`;
}

function quoteSqlLiteral(value: string) {
  return `'${value.replace(/'/g, "''")}'`;
}

function tokenizeQuery(value: string) {
  return value
    .toLowerCase()
    .split(/[^a-z0-9]+/i)
    .map((token) => token.trim())
    .filter((token) => token.length >= 2);
}

function buildRoleClause(roleQuery: string) {
  if (roleQuery.toLowerCase() === "people") {
    return null;
  }

  const rawPatterns =
    roleQuery.toLowerCase() === "recruiters"
      ? DEFAULT_RECRUITER_PATTERNS
      : tokenizeQuery(roleQuery).map((token) => token.toLowerCase());

  const patterns = [...new Set(rawPatterns)];
  if (patterns.length === 0) {
    return null;
  }

  const titleClauses = patterns.map((pattern) => `job_title LIKE ${quoteSqlLiteral(`%${pattern}%`)}`);

  return `(${titleClauses.join(" OR ")})`;
}

function buildLocationClause(locationQuery: string | null) {
  if (!locationQuery) {
    return null;
  }

  const normalized = locationQuery.toLowerCase();
  const wildcard = quoteSqlLiteral(`%${normalized}%`);
  return `(
    location_name LIKE ${wildcard}
    OR location_locality LIKE ${wildcard}
    OR location_region LIKE ${wildcard}
    OR location_country LIKE ${wildcard}
  )`;
}

function buildPdlSql(input: { companyName: string; roleQuery: string; locationQuery: string | null }) {
  const conditions = [
    `job_company_name = ${quoteSqlLiteral(input.companyName)}`,
    "linkedin_url IS NOT NULL",
  ];

  const roleClause = buildRoleClause(input.roleQuery);
  if (roleClause) {
    conditions.push(roleClause);
  }

  const locationClause = buildLocationClause(input.locationQuery);
  if (locationClause) {
    conditions.push(locationClause);
  }

  return `SELECT * FROM person WHERE ${conditions.join(" AND ")};`;
}

function scoreRoleMatch(title: string, roleQuery: string) {
  const normalizedTitle = title.toLowerCase();
  if (roleQuery.toLowerCase() === "people") {
    return 25;
  }

  const patterns =
    roleQuery.toLowerCase() === "recruiters" ? DEFAULT_RECRUITER_PATTERNS : tokenizeQuery(roleQuery).map((token) => token.toLowerCase());

  let score = 0;
  for (const pattern of patterns) {
    if (normalizedTitle.includes(pattern)) {
      score += 16;
    }
  }

  return score;
}

function scoreLocationMatch(person: PdlPersonRecord, locationQuery: string | null) {
  if (!locationQuery) {
    return 0;
  }

  const fields = [
    pickString(person, ["location_name", "location_locality", "location_region", "location_country"]),
    pickString(person, ["job_company_location_name"]),
  ]
    .filter(Boolean)
    .join(" ")
    .toLowerCase();

  return fields.includes(locationQuery.toLowerCase()) ? 20 : 0;
}

function extractExperienceCompanyWebsite(person: PdlPersonRecord) {
  const experience = asArray(person.experience);
  for (const item of experience) {
    const record = asRecord(item);
    if (!record) {
      continue;
    }

    if (record.is_primary !== true) {
      continue;
    }

    const company = asRecord(record.company);
    if (!company) {
      continue;
    }

    const website = pickString(company, ["website"]);
    if (website) {
      return website;
    }
  }

  return null;
}

function extractCompanyName(person: PdlPersonRecord) {
  return pickString(person, ["job_company_name"]) ?? "Unknown company";
}

function extractLocationName(person: PdlPersonRecord) {
  return pickString(person, ["location_name", "job_company_location_name"]);
}

async function pdlFetch(body: Record<string, unknown>) {
  const response = await fetch(PDL_BASE_URL, {
    method: "POST",
    headers: {
      Accept: "application/json",
      "Content-Type": "application/json",
      "X-Api-Key": requireEnv("PDL_API_KEY"),
    },
    body: JSON.stringify(body),
    cache: "no-store",
  });

  if (!response.ok) {
    throw new Error(await parsePdlError(response));
  }

  return (await response.json()) as PdlSearchResponse;
}

export async function discoverPeopleWithPdl(input: {
  companyName: string;
  roleQuery: string;
  locationQuery: string | null;
  requestedCount: number;
}) {
  const desiredCount = Math.min(Math.max(input.requestedCount, 1), 10);
  const size = Math.min(Math.max(desiredCount + 5, desiredCount), PDL_MAX_BATCH);
  const sql = buildPdlSql(input);
  const response = await pdlFetch({
    dataset: "all",
    size,
    sql,
    titlecase: true,
  });

  const people = response.data ?? [];
  return people
    .filter((person) => typeof person.linkedin_url === "string" && person.linkedin_url.trim())
    .sort((left, right) => {
      const leftCompanyScore =
        normalizeCompanyName(extractCompanyName(left)) === normalizeCompanyName(input.companyName) ? 35 : 0;
      const rightCompanyScore =
        normalizeCompanyName(extractCompanyName(right)) === normalizeCompanyName(input.companyName) ? 35 : 0;
      const leftScore =
        leftCompanyScore +
        scoreRoleMatch(pickString(left, ["job_title"]) ?? "", input.roleQuery) +
        scoreLocationMatch(left, input.locationQuery) +
        10;
      const rightScore =
        rightCompanyScore +
        scoreRoleMatch(pickString(right, ["job_title"]) ?? "", input.roleQuery) +
        scoreLocationMatch(right, input.locationQuery) +
        10;

      return rightScore - leftScore;
    })
    .slice(0, size)
    .map((person) => {
      const names = deriveNameParts(person);

      return {
        companyName: extractCompanyName(person),
        companyWebsite:
          extractExperienceCompanyWebsite(person) ?? pickString(person, ["job_company_website", "job_company_website_url"]),
        firstName: names.firstName,
        fullName: names.fullName,
        headline: pickString(person, ["headline"]),
        lastName: names.lastName,
        linkedinUrl: normalizeLinkedInUrl(pickString(person, ["linkedin_url"])),
        locationName: extractLocationName(person),
        raw: person,
        title: pickString(person, ["job_title"]) ?? "Unknown title",
      };
    });
}
