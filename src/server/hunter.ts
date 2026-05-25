import { requireEnv } from "@/server/env";
import { wait } from "@/server/utils";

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

type HunterEmailFinderResponse = {
  data?: {
    company?: string;
    domain?: string;
    email?: string;
    first_name?: string;
    last_name?: string;
    full_name?: string;
    linkedin_url?: string | null;
    phone_number?: string | null;
    position?: string | null;
    score?: number;
    verification?: HunterVerification;
    sources?: HunterSource[];
  };
};

type HunterEmailVerifierResponse = {
  data?: {
    accept_all?: boolean;
    block?: boolean;
    disposable?: boolean;
    email?: string;
    gibberish?: boolean;
    mx_records?: boolean;
    regexp?: boolean;
    score?: number;
    smtp_check?: boolean;
    smtp_server?: boolean;
    sources?: HunterSource[];
    status?: string;
    webmail?: boolean;
  };
};

type HunterEmailEnrichmentResponse = {
  data?: {
    id?: string;
    email?: string;
    location?: string | null;
    geo?: {
      city?: string | null;
      state?: string | null;
      country?: string | null;
      countryCode?: string | null;
    };
    name?: {
      fullName?: string | null;
      givenName?: string | null;
      familyName?: string | null;
    };
    linkedin?: {
      handle?: string | null;
    };
    employment?: {
      domain?: string | null;
      name?: string | null;
      title?: string | null;
      role?: string | null;
      seniority?: string | null;
    };
  };
};

type HunterLocationFilter = {
  city?: string;
  country?: string;
  state?: string;
};

const RECRUITER_JOB_TITLES = [
  "recruiter",
  "technical recruiter",
  "executive recruiter",
  "recruiting lead",
  "recruiting manager",
  "talent acquisition",
  "talent acquisition partner",
  "talent acquisition specialist",
  "campus recruiter",
  "university recruiter",
  "sourcer",
];

const KNOWN_COMPANY_DOMAINS: Record<string, string[]> = {
  alphabet: ["google.com"],
  google: ["google.com"],
  meta: ["meta.com", "fb.com"],
  "meta platforms": ["meta.com", "fb.com"],
  facebook: ["meta.com", "fb.com"],
  openai: ["openai.com"],
  "open ai": ["openai.com"],
  palantir: ["palantirtech.com"],
  "palantir technologies": ["palantirtech.com"],
  vw: ["volkswagen.de"],
  volkswagen: ["volkswagen.de"],
};

const US_CITY_ALIASES: Record<string, HunterLocationFilter> = {
  "new york": { city: "New York", country: "US" },
  "new york city": { city: "New York City", country: "US" },
  nyc: { city: "New York City", country: "US" },
  seattle: { city: "Seattle", country: "US" },
  sf: { city: "San Francisco", country: "US" },
  "san francisco": { city: "San Francisco", country: "US" },
};

const COUNTRY_ALIASES: Record<string, string> = {
  us: "US",
  usa: "US",
  "united states": "US",
  uk: "GB",
  "united kingdom": "GB",
  canada: "CA",
  germany: "DE",
  france: "FR",
  india: "IN",
};

function buildSourceUrl(domain?: string, source?: HunterSource) {
  if (source?.uri) {
    return source.uri;
  }

  return domain ? `https://${domain}` : null;
}

function normalizeDomain(value: string | null | undefined) {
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

function normalizeNameValue(value: string | null | undefined) {
  return value?.replace(/\s+/g, " ").trim() ?? "";
}

function countLetters(value: string | null | undefined) {
  return (value ?? "").replace(/[^A-Za-z]/g, "").length;
}

function shouldUseSplitNameLookup(input: { firstName?: string | null; lastName?: string | null }) {
  return countLetters(input.firstName) >= 2 && countLetters(input.lastName) >= 2;
}

function isRecoverableHunterNameError(error: unknown) {
  if (!(error instanceof Error)) {
    return false;
  }

  return /invalid_(first|last)_name/i.test(error.message);
}

function normalizeLinkedinUrl(value: string | null | undefined) {
  if (!value) {
    return null;
  }

  const trimmed = value.trim();
  if (!trimmed) {
    return null;
  }

  if (/^https?:\/\//i.test(trimmed)) {
    return trimmed;
  }

  return `https://www.linkedin.com/in/${trimmed.replace(/^\/+|\/+$/g, "")}`;
}

function matchRoleScore(title: string, roleQuery: string) {
  const normalizedTitle = title.toLowerCase();
  const normalizedRole = roleQuery.toLowerCase();

  if (normalizedRole === "people") {
    return 10;
  }

  const phrases = normalizedRole === "recruiters" ? RECRUITER_JOB_TITLES : [normalizedRole, ...normalizedRole.split(/\s*,\s*/)];
  let score = 0;

  for (const phrase of phrases) {
    const cleanedPhrase = phrase.trim().toLowerCase();
    if (cleanedPhrase && normalizedTitle.includes(cleanedPhrase)) {
      score += 25;
    }
  }

  if (normalizedRole === "recruiters" && /(recruit|talent acquisition|sourc|campus|university)/i.test(normalizedTitle)) {
    score += 30;
  }

  return score;
}

function matchLocationScore(location: string | null | undefined, locationQuery: string | null) {
  if (!locationQuery || !location) {
    return 0;
  }

  return location.toLowerCase().includes(locationQuery.toLowerCase()) ? 40 : 0;
}

function unique<T>(items: T[]) {
  return [...new Set(items)];
}

function buildRoleFilterGroups(roleQuery: string) {
  if (roleQuery.toLowerCase() === "people") {
    return [[]];
  }

  if (roleQuery.toLowerCase() === "recruiters") {
    return [
      ["recruiter", "technical recruiter", "senior technical recruiter", "executive recruiter"],
      ["recruiting lead", "recruiting manager", "recruiting coordinator"],
      ["talent acquisition", "talent acquisition partner", "talent acquisition specialist"],
      ["campus recruiter", "university recruiter", "sourcer"],
    ];
  }

  const normalized = roleQuery.trim();
  const variants = [normalized];

  if (!normalized.endsWith("s")) {
    variants.push(`${normalized}s`);
  }

  if (normalized.endsWith("s")) {
    variants.push(normalized.slice(0, -1));
  }

  return [unique(variants.map((value) => value.trim()).filter(Boolean))];
}

function buildLocationFilter(locationQuery: string | null): HunterLocationFilter | null {
  if (!locationQuery) {
    return null;
  }

  const normalized = locationQuery.trim().toLowerCase();
  if (US_CITY_ALIASES[normalized]) {
    return US_CITY_ALIASES[normalized];
  }

  if (COUNTRY_ALIASES[normalized]) {
    return {
      country: COUNTRY_ALIASES[normalized],
    };
  }

  const parts = locationQuery
    .split(",")
    .map((part) => part.trim())
    .filter(Boolean);

  if (parts.length === 2) {
    const [city, countryOrState] = parts;
    const countryCode = COUNTRY_ALIASES[countryOrState.toLowerCase()];

    if (countryCode) {
      return {
        city,
        country: countryCode,
      };
    }

    if (/^[A-Z]{2}$/i.test(countryOrState)) {
      return {
        city,
        state: countryOrState.toUpperCase(),
        country: "US",
      };
    }
  }

  return null;
}

function buildPreferredDomains(companyName: string) {
  const normalized = companyName.trim().toLowerCase();
  return KNOWN_COMPANY_DOMAINS[normalized] ?? [];
}

async function parseHunterError(response: Response) {
  const fallback = `Hunter request failed (${response.status}).`;

  try {
    const payload = (await response.json()) as {
      errors?: Array<{
        details?: string;
        id?: string;
      }>;
    };
    const detail = payload.errors?.[0]?.details?.trim();
    if (response.status === 429) {
      return "Hunter usage limit reached. Please wait a minute and try again.";
    }

    return detail ? `Hunter search failed: ${detail}` : fallback;
  } catch {
    return fallback;
  }
}

async function hunterFetch<T>(path: string, options?: { body?: Record<string, unknown>; params?: URLSearchParams }) {
  const apiKey = requireEnv("HUNTER_API_KEY");
  const params = options?.params ?? new URLSearchParams();
  params.set("api_key", apiKey);

  const response = await fetch(`https://api.hunter.io/v2/${path}?${params.toString()}`, {
    method: options?.body ? "POST" : "GET",
    headers: {
      Accept: "application/json",
      ...(options?.body ? { "Content-Type": "application/json" } : {}),
    },
    body: options?.body ? JSON.stringify(options.body) : undefined,
    cache: "no-store",
  });

  if (response.status === 202) {
    return {
      statusCode: 202,
      body: (await response.json()) as T,
    };
  }

  if (!response.ok) {
    throw new Error(await parseHunterError(response));
  }

  return {
    statusCode: response.status,
    body: (await response.json()) as T,
  };
}

export async function resolveCompanyDomainWithHunter(input: { companyName: string; companyWebsite?: string | null }) {
  const websiteDomain = normalizeDomain(input.companyWebsite);
  if (websiteDomain) {
    return websiteDomain;
  }

  const preferredDomains = buildPreferredDomains(input.companyName);
  if (preferredDomains.length > 0) {
    return preferredDomains[0] ?? null;
  }

  try {
    const params = new URLSearchParams({
      company: input.companyName,
      limit: "1",
      offset: "0",
      type: "personal",
    });
    const response = await hunterFetch<HunterDomainSearchResponse>("domain-search", { params });
    return normalizeDomain(response.body.data?.domain) ?? null;
  } catch {
    return null;
  }
}

async function enrichEmailWithHunter(email: string) {
  const params = new URLSearchParams({ email });
  const response = await hunterFetch<HunterEmailEnrichmentResponse>("people/find", { params });
  return response.body.data ?? null;
}

async function searchHunterDomainContacts(input: {
  companyName: string;
  companyDomain?: string | null;
  jobTitles: string[];
  limit: number;
  locationQuery: string | null;
}) {
  const locationFilter = buildLocationFilter(input.locationQuery);
  const body: Record<string, unknown> = {
    domain: normalizeDomain(input.companyDomain) ?? undefined,
    company: input.companyDomain ? undefined : input.companyName,
    limit: input.limit,
    type: "personal",
  };

  if (input.jobTitles.length > 0) {
    body.job_titles = input.jobTitles.join(",");
  }

  if (locationFilter) {
    body.location = {
      include: [locationFilter],
    };
  }

  const response = await hunterFetch<HunterDomainSearchResponse>("domain-search", { body });
  return response.body.data;
}

export async function findEmailWithHunter(input: {
  companyName: string;
  companyDomain?: string | null;
  firstName?: string | null;
  fullName: string;
  lastName?: string | null;
}) {
  const normalizedDomain = normalizeDomain(input.companyDomain);
  const normalizedFullName = normalizeNameValue(input.fullName);
  const normalizedFirstName = normalizeNameValue(input.firstName);
  const normalizedLastName = normalizeNameValue(input.lastName);

  async function runLookup(useSplitNames: boolean) {
    const params = new URLSearchParams({
      full_name: normalizedFullName,
      max_duration: "10",
    });

    if (normalizedDomain) {
      params.set("domain", normalizedDomain);
    } else {
      params.set("company", input.companyName);
    }

    if (useSplitNames) {
      params.set("first_name", normalizedFirstName);
      params.set("last_name", normalizedLastName);
      params.delete("full_name");
    }

    const response = await hunterFetch<HunterEmailFinderResponse>("email-finder", { params });
    return response.body.data ?? null;
  }

  const splitNamesAreUsable = shouldUseSplitNameLookup({
    firstName: normalizedFirstName,
    lastName: normalizedLastName,
  });

  if (splitNamesAreUsable) {
    try {
      return await runLookup(true);
    } catch (error) {
      if (!isRecoverableHunterNameError(error)) {
        throw error;
      }
    }
  }

  return runLookup(false);
}

export async function verifyEmailWithHunter(email: string) {
  const params = new URLSearchParams({ email });

  for (let attempt = 0; attempt < 6; attempt += 1) {
    const response = await hunterFetch<HunterEmailVerifierResponse>("email-verifier", { params });
    if (response.statusCode !== 202) {
      return response.body.data ?? null;
    }

    await wait(1000);
  }

  return null;
}

export async function findStrictlyValidHunterContact(input: {
  companyName: string;
  companyWebsite?: string | null;
  firstName?: string | null;
  fullName: string;
  lastName?: string | null;
}) {
  const domain = await resolveCompanyDomainWithHunter({
    companyName: input.companyName,
    companyWebsite: input.companyWebsite,
  });
  const finder = await findEmailWithHunter({
    companyDomain: domain,
    companyName: input.companyName,
    firstName: input.firstName,
    fullName: input.fullName,
    lastName: input.lastName,
  });

  const email = finder?.email?.trim().toLowerCase();
  if (!email) {
    return null;
  }

  const verification = await verifyEmailWithHunter(email);
  if (verification?.status !== "valid") {
    return null;
  }

  const source = finder?.sources?.[0] ?? verification.sources?.[0];

  return {
    company: finder?.company ?? input.companyName,
    domain: normalizeDomain(finder?.domain) ?? domain,
    email,
    finder,
    sourceUrl: buildSourceUrl(normalizeDomain(finder?.domain) ?? domain ?? undefined, source),
    verification,
  };
}

export async function discoverPeopleWithHunter(input: {
  companyName: string;
  excludedEmails: Set<string>;
  locationQuery: string | null;
  requestedCount: number;
  roleQuery: string;
}) {
  const desiredCount = Math.min(Math.max(input.requestedCount, 1), 10);
  const candidateLimit = Math.min(Math.max(desiredCount + 7, desiredCount), 15);
  const candidateEmails = new Map<
    string,
    {
      emailEntry: HunterEmail;
      organization: string;
      searchedDomain: string | null;
    }
  >();

  const preferredDomains = unique([
    ...buildPreferredDomains(input.companyName),
    (await resolveCompanyDomainWithHunter({ companyName: input.companyName })) ?? "",
  ]).filter(Boolean);

  const searchTargets = preferredDomains.length > 0 ? preferredDomains : [null];
  const roleGroups = buildRoleFilterGroups(input.roleQuery);

  for (const domain of searchTargets) {
    for (const roleGroup of roleGroups) {
      const strictResults = await searchHunterDomainContacts({
        companyDomain: domain,
        companyName: input.companyName,
        jobTitles: roleGroup,
        limit: Math.min(Math.max(desiredCount + 2, desiredCount), 10),
        locationQuery: null,
      });

      for (const emailEntry of strictResults?.emails ?? []) {
        const email = emailEntry.value?.trim().toLowerCase();
        if (!email || input.excludedEmails.has(email) || candidateEmails.has(email)) {
          continue;
        }

        let verification = emailEntry.verification ?? null;
        if (verification?.status !== "valid") {
          verification = await verifyEmailWithHunter(email);
        }

        if (verification?.status !== "valid") {
          continue;
        }

        candidateEmails.set(email, {
          emailEntry: {
            ...emailEntry,
            verification,
          },
          organization: strictResults?.organization ?? input.companyName,
          searchedDomain: normalizeDomain(strictResults?.domain) ?? normalizeDomain(domain),
        });
      }

      if (candidateEmails.size >= candidateLimit) {
        break;
      }
    }

    if (candidateEmails.size >= candidateLimit) {
      break;
    }
  }

  if (candidateEmails.size === 0) {
    return [];
  }

  const enrichedCandidates = [];
  for (const [email, candidate] of candidateEmails) {
    const enrichment = await enrichEmailWithHunter(email);
    const fullName =
      normalizeNameValue(enrichment?.name?.fullName) ||
      [candidate.emailEntry.first_name, candidate.emailEntry.last_name].filter(Boolean).join(" ").trim() ||
      email;
    const firstName = normalizeNameValue(enrichment?.name?.givenName) || normalizeNameValue(candidate.emailEntry.first_name) || fullName.split(" ")[0] || "there";
    const lastName = normalizeNameValue(enrichment?.name?.familyName) || normalizeNameValue(candidate.emailEntry.last_name);
    const title = enrichment?.employment?.title?.trim() || candidate.emailEntry.position || candidate.emailEntry.position_raw || "Unknown title";
    const linkedinUrl =
      normalizeLinkedinUrl(candidate.emailEntry.linkedin) || normalizeLinkedinUrl(enrichment?.linkedin?.handle) || null;
    const locationName = enrichment?.location?.trim() || null;
    const companyName = enrichment?.employment?.name?.trim() || candidate.organization || input.companyName;
    const roleScore = matchRoleScore(title, input.roleQuery);
    const locationScore = matchLocationScore(locationName, input.locationQuery);

    if (input.locationQuery && locationScore === 0) {
      continue;
    }

    if (input.roleQuery !== "people" && roleScore === 0) {
      continue;
    }

    enrichedCandidates.push({
      confidence: 0.97,
      email,
      firstName,
      fullName,
      linkedinUrl,
      locationName,
      providerPayload: {
        hunterDomainSearch: candidate.emailEntry,
        hunterEnrichment: enrichment,
        hunterVerification: candidate.emailEntry.verification ?? null,
        requestedLocation: input.locationQuery,
        requestedRole: input.roleQuery,
      },
      sourceId: email,
      sourceUrl: linkedinUrl ?? buildSourceUrl(candidate.searchedDomain ?? undefined, candidate.emailEntry.sources?.[0]),
      title,
      _score: roleScore + locationScore + (candidate.emailEntry.verification?.status === "valid" ? 20 : 0),
      companyName,
    });
  }

  return enrichedCandidates
    .sort((left, right) => right._score - left._score)
    .slice(0, desiredCount)
    .map(({ _score: _ignored, companyName, locationName, ...candidate }) => ({
      ...candidate,
      providerPayload: {
        ...candidate.providerPayload,
        hunterCompanyName: companyName,
        hunterLocationName: locationName,
      },
    }));
}
