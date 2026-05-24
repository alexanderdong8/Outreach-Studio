import { requireEnv } from "@/server/env";
import { normalizeCompanyName } from "@/server/utils";

const APOLLO_BASE_URL = "https://api.apollo.io/api/v1";
const APOLLO_PERSON_SEARCH_LIMIT = 25;

const RECRUITER_TITLE_TARGETS = [
  "Recruiter",
  "Technical Recruiter",
  "Engineering Recruiter",
  "Software Engineering Recruiter",
  "University Recruiter",
  "Campus Recruiter",
  "Early Careers Recruiter",
  "Talent Acquisition Partner",
  "Talent Acquisition Recruiter",
  "University Recruiting Coordinator",
];

const RECRUITER_TITLE_PATTERNS = [
  /technical recruiter/i,
  /engineering recruiter/i,
  /software engineering recruiter/i,
  /campus recruiter/i,
  /university recruiter/i,
  /university recruiting/i,
  /early careers/i,
  /talent acquisition/i,
  /\brecruiter\b/i,
];

type ApolloOrganization = {
  id: string | null;
  name: string;
  domain: string | null;
  linkedinUrl: string | null;
  websiteUrl: string | null;
  raw: Record<string, unknown>;
};

type ApolloPerson = {
  id: string | null;
  fullName: string;
  firstName: string;
  lastName: string;
  title: string;
  linkedinUrl: string | null;
  organizationName: string | null;
  organizationDomain: string | null;
  emailStatus: string | null;
  raw: Record<string, unknown>;
};

type ApolloEnrichment = {
  email: string | null;
  raw: Record<string, unknown>;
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

function normalizeDomain(value: string | null) {
  if (!value) {
    return null;
  }

  const trimmed = value.trim();

  try {
    const parsed = new URL(trimmed.startsWith("http") ? trimmed : `https://${trimmed}`);
    return parsed.hostname.replace(/^www\./i, "").toLowerCase();
  } catch {
    return trimmed.replace(/^https?:\/\//i, "").replace(/^www\./i, "").replace(/\/.*$/, "").toLowerCase();
  }
}

function unique<T>(values: T[]) {
  return [...new Set(values)];
}

function appendAll(params: URLSearchParams, key: string, values: Array<string | null | undefined>) {
  for (const value of values) {
    if (value) {
      params.append(key, value);
    }
  }
}

async function apolloFetch(path: string, params: URLSearchParams) {
  const apiKey = requireEnv("APOLLO_API_KEY");
  const response = await fetch(`${APOLLO_BASE_URL}${path}?${params.toString()}`, {
    method: "POST",
    headers: {
      Accept: "application/json",
      Authorization: `Bearer ${apiKey}`,
      "Content-Type": "application/json",
      "X-Api-Key": apiKey,
    },
    body: "{}",
    cache: "no-store",
  });

  if (!response.ok) {
    throw new Error(`Apollo request failed (${response.status}): ${await response.text()}`);
  }

  return response.json() as Promise<unknown>;
}

function collectRecords(payload: unknown, keys: string[]) {
  const root = asRecord(payload);
  if (!root) {
    return [] as Record<string, unknown>[];
  }

  const candidates: Record<string, unknown>[] = [];
  for (const key of keys) {
    const direct = root[key];
    for (const item of asArray(direct)) {
      const record = asRecord(item);
      if (record) {
        candidates.push(record);
      }
    }

    const nested = asRecord(direct);
    if (nested) {
      for (const nestedKey of ["items", "results", "people", "organizations"]) {
        for (const item of asArray(nested[nestedKey])) {
          const record = asRecord(item);
          if (record) {
            candidates.push(record);
          }
        }
      }
    }
  }

  const data = asRecord(root.data);
  if (data) {
    for (const key of keys) {
      for (const item of asArray(data[key])) {
        const record = asRecord(item);
        if (record) {
          candidates.push(record);
        }
      }
    }
  }

  if (Array.isArray(root.data)) {
    for (const item of root.data) {
      const record = asRecord(item);
      if (record) {
        candidates.push(record);
      }
    }
  }

  return candidates;
}

function mapOrganization(record: Record<string, unknown>): ApolloOrganization {
  return {
    id: pickString(record, ["organization_id", "id"]),
    name: pickString(record, ["name", "organization_name"]) ?? "Unknown organization",
    domain: normalizeDomain(
      pickString(record, ["primary_domain", "domain", "website_url", "website", "seo_domain", "blog_domain"]),
    ),
    linkedinUrl: pickString(record, ["linkedin_url", "linkedin"]),
    websiteUrl: pickString(record, ["website_url", "website"]),
    raw: record,
  };
}

function mapPerson(record: Record<string, unknown>): ApolloPerson {
  const organization = asRecord(record.organization);
  const firstName = pickString(record, ["first_name"]) ?? "";
  const lastName = pickString(record, ["last_name"]) ?? "";
  const fullName =
    pickString(record, ["name", "full_name"]) ??
    [firstName, lastName].filter(Boolean).join(" ").trim() ??
    "Unknown recruiter";

  return {
    id: pickString(record, ["id", "person_id"]),
    fullName,
    firstName: firstName || fullName.split(" ")[0] || "there",
    lastName,
    title: pickString(record, ["title", "job_title"]) ?? "",
    linkedinUrl: pickString(record, ["linkedin_url", "linkedin"]),
    organizationName:
      pickString(record, ["organization_name", "account_name"]) ??
      (organization ? pickString(organization, ["name"]) : null),
    organizationDomain: normalizeDomain(
      pickString(record, ["organization_website_url", "organization_domain", "company_domain"]) ??
        (organization ? pickString(organization, ["primary_domain", "website_url", "domain"]) : null),
    ),
    emailStatus: pickString(record, ["email_status", "contact_email_status"]),
    raw: record,
  };
}

function scoreOrganizationMatch(organization: ApolloOrganization, query: string) {
  const queryKey = normalizeCompanyName(query);
  const orgKey = normalizeCompanyName(organization.name);
  let score = 0;

  if (orgKey === queryKey) {
    score += 100;
  }

  if (orgKey.startsWith(queryKey) || queryKey.startsWith(orgKey)) {
    score += 70;
  }

  if (orgKey.includes(queryKey) || queryKey.includes(orgKey)) {
    score += 40;
  }

  if (organization.domain && organization.domain.includes(queryKey.replace(/-/g, ""))) {
    score += 35;
  }

  return score;
}

async function resolveApolloOrganization(company: string) {
  const searchTerms = unique([company]);
  const organizations: ApolloOrganization[] = [];

  for (const term of searchTerms) {
    const params = new URLSearchParams({
      page: "1",
      per_page: "5",
      q_organization_name: term,
    });
    const payload = await apolloFetch("/mixed_companies/search", params);

    for (const record of collectRecords(payload, ["organizations", "accounts", "results"])) {
      organizations.push(mapOrganization(record));
    }
  }

  const domainLike = normalizeDomain(company);
  if (domainLike?.includes(".")) {
    const params = new URLSearchParams({
      page: "1",
      per_page: "5",
    });
    appendAll(params, "q_organization_domains_list[]", [domainLike]);
    const payload = await apolloFetch("/mixed_companies/search", params);

    for (const record of collectRecords(payload, ["organizations", "accounts", "results"])) {
      organizations.push(mapOrganization(record));
    }
  }

  return organizations
    .filter((organization) => organization.name)
    .sort((left, right) => scoreOrganizationMatch(right, company) - scoreOrganizationMatch(left, company))[0] ?? null;
}

function titleRelevanceScore(title: string) {
  if (!title) {
    return 0;
  }

  let score = 0;
  for (const matcher of RECRUITER_TITLE_PATTERNS) {
    if (matcher.test(title)) {
      score += 20;
    }
  }

  if (/technical/i.test(title) || /engineering/i.test(title)) {
    score += 10;
  }

  if (/campus|university|early career/i.test(title)) {
    score += 8;
  }

  return score;
}

function emailStatusConfidence(status: string | null) {
  switch ((status ?? "").toLowerCase()) {
    case "verified":
      return 0.97;
    case "unverified":
      return 0.82;
    case "likely to engage":
      return 0.79;
    default:
      return 0.72;
  }
}

async function searchApolloPeople(organization: ApolloOrganization) {
  const params = new URLSearchParams({
    include_similar_titles: "true",
    page: "1",
    per_page: String(APOLLO_PERSON_SEARCH_LIMIT),
  });

  appendAll(params, "person_titles[]", RECRUITER_TITLE_TARGETS);
  appendAll(params, "contact_email_status[]", ["verified", "unverified", "likely to engage"]);
  appendAll(params, "organization_ids[]", [organization.id]);
  appendAll(params, "q_organization_domains_list[]", [organization.domain]);

  const payload = await apolloFetch("/mixed_people/api_search", params);

  return collectRecords(payload, ["people", "contacts", "results"]).map(mapPerson);
}

async function enrichApolloPerson(person: ApolloPerson, organization: ApolloOrganization) {
  const params = new URLSearchParams({
    reveal_personal_emails: "false",
    reveal_phone_number: "false",
  });

  if (person.id) {
    params.set("id", person.id);
  } else {
    params.set("first_name", person.firstName);
    if (person.lastName) {
      params.set("last_name", person.lastName);
    } else {
      params.set("name", person.fullName);
    }

    if (organization.domain) {
      params.set("domain", organization.domain);
    } else {
      params.set("organization_name", organization.name);
    }
  }

  const payload = await apolloFetch("/people/match", params);
  const root = asRecord(payload);
  const data = asRecord(root?.data) ?? root;
  const personRecord = asRecord(data?.person) ?? data;

  if (!personRecord) {
    return { email: null, raw: {} } satisfies ApolloEnrichment;
  }

  return {
    email: pickString(personRecord, ["email", "work_email"]),
    raw: personRecord,
  } satisfies ApolloEnrichment;
}

export async function discoverRecruitersWithApollo(input: {
  company: string;
  requestedCount: number;
  excludedEmails: Set<string>;
}) {
  const desiredCount = Math.min(Math.max(input.requestedCount, 1), 10);
  const organization = await resolveApolloOrganization(input.company);

  if (!organization) {
    return [];
  }

  const searchResults = await searchApolloPeople(organization);
  const rankedPeople = searchResults
    .filter((person) => titleRelevanceScore(person.title) > 0)
    .sort((left, right) => {
      const leftScore =
        titleRelevanceScore(left.title) +
        (left.organizationDomain === organization.domain ? 25 : 0) +
        (normalizeCompanyName(left.organizationName ?? "") === normalizeCompanyName(organization.name) ? 15 : 0);
      const rightScore =
        titleRelevanceScore(right.title) +
        (right.organizationDomain === organization.domain ? 25 : 0) +
        (normalizeCompanyName(right.organizationName ?? "") === normalizeCompanyName(organization.name) ? 15 : 0);

      return rightScore - leftScore;
    });

  const candidates = [];
  for (const person of rankedPeople.slice(0, Math.max(desiredCount * 2, desiredCount + 4))) {
    const enrichment = await enrichApolloPerson(person, organization);
    const email = enrichment.email?.trim().toLowerCase();

    if (!email || input.excludedEmails.has(email)) {
      continue;
    }

    candidates.push({
      sourceId: person.id ?? email,
      fullName: person.fullName,
      firstName: person.firstName || person.fullName.split(" ")[0] || "there",
      title: person.title || "Recruiter",
      email,
      linkedinUrl: person.linkedinUrl,
      sourceUrl: person.linkedinUrl ?? organization.websiteUrl ?? (organization.domain ? `https://${organization.domain}` : null),
      confidence: emailStatusConfidence(person.emailStatus),
      providerPayload: {
        organization: organization.raw,
        person: person.raw,
        enrichment: enrichment.raw,
      },
    });

    if (candidates.length >= desiredCount) {
      break;
    }
  }

  return candidates;
}
