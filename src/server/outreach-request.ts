import { getEnv } from "@/server/env";
import type { DuplicateScope, TitlePresetKey } from "@/server/domain";

export const DEFAULT_RECRUITER_COUNT = 3;
export const DEFAULT_TITLE_PRESET: TitlePresetKey = "technical-and-campus";
export const DEFAULT_DUPLICATE_SCOPE: DuplicateScope = "sent-only";
export const DEFAULT_ROLE_QUERY = "recruiters";

export type SearchPromptRequest = {
  companyName: string;
  locationQuery: string | null;
  prompt: string;
  requestedCount: number;
  roleQuery: string;
  searchType: "people";
};

const COMPANY_ALIASES: Record<string, string> = {
  alphabet: "Google",
  google: "Google",
  meta: "Meta",
  "meta platforms": "Meta",
  "open ai": "OpenAI",
  openai: "OpenAI",
  palantir: "Palantir",
  "palantir technologies": "Palantir",
  vw: "Volkswagen",
  volkswagen: "Volkswagen",
};

const LOCATION_ALIASES: Record<string, string> = {
  nyc: "New York",
  "new york city": "New York",
  sf: "San Francisco",
  "bay area": "San Francisco Bay Area",
};

const COUNT_WORDS: Record<string, number> = {
  one: 1,
  two: 2,
  three: 3,
  four: 4,
  five: 5,
  six: 6,
  seven: 7,
  eight: 8,
  nine: 9,
  ten: 10,
};

const GENERIC_ROLE_TERMS = new Set(["people", "person", "contacts", "employees", "team", "folks", "staff"]);
const ROLE_HEAD_WORDS = new Set([
  "recruiter",
  "recruiters",
  "recruiting",
  "manager",
  "managers",
  "engineer",
  "engineers",
  "developer",
  "developers",
  "designer",
  "designers",
  "sourcer",
  "sourcers",
  "coordinator",
  "coordinators",
  "specialist",
  "specialists",
  "director",
  "directors",
  "lead",
  "leads",
  "executive",
  "executives",
  "assistant",
  "assistants",
  "advisor",
  "advisors",
  "partner",
  "partners",
  "scientist",
  "scientists",
  "analyst",
  "analysts",
  "marketer",
  "marketers",
  "pm",
  "pms",
]);

function tidyWhitespace(value: string) {
  return value.replace(/\s+/g, " ").trim();
}

function cleanTrailingPunctuation(value: string) {
  return value
    .replace(/^[`"'([{]+/, "")
    .replace(/[`"')\]}!?.,;:]+$/g, "");
}

function titleCaseWord(value: string) {
  return value.charAt(0).toUpperCase() + value.slice(1).toLowerCase();
}

function humanizeCompanyName(value: string) {
  if (/[A-Z]/.test(value)) {
    return value;
  }

  return value
    .split(" ")
    .map((word) => {
      if (word.length <= 3) {
        return word.toUpperCase();
      }

      return titleCaseWord(word);
    })
    .join(" ");
}

function normalizeRoleText(value: string) {
  const cleaned = tidyWhitespace(cleanTrailingPunctuation(value).replace(/\bthe\b/gi, " "));
  return cleaned || DEFAULT_ROLE_QUERY;
}

function normalizeLocationText(value: string) {
  const cleaned = tidyWhitespace(cleanTrailingPunctuation(value).replace(/\bplease\b/gi, " "));
  if (!cleaned) {
    return null;
  }

  return LOCATION_ALIASES[cleaned.toLowerCase()] ?? cleaned;
}

function cleanCompanyName(rawCompany: string) {
  const withoutPunctuation = cleanTrailingPunctuation(rawCompany);
  const withoutTrailingNoise = withoutPunctuation
    .replace(/\b(with|who|that)\b.*$/i, "")
    .replace(/\b(valid|verified)\s+emails?\b.*$/i, "")
    .replace(/\b(on|using)\s+linkedin\b.*$/i, "")
    .replace(/\bplease\b.*$/i, "")
    .replace(/\bthanks?\b.*$/i, "");

  return tidyWhitespace(withoutTrailingNoise);
}

function roleMeansAnyPeople(roleQuery: string) {
  const trimmed = tidyWhitespace(roleQuery.toLowerCase());
  return GENERIC_ROLE_TERMS.has(trimmed);
}

function looksLikeRolePhrase(value: string) {
  const normalized = tidyWhitespace(value.toLowerCase());
  if (!normalized) {
    return false;
  }

  const tokens = normalized.split(" ");
  const lastToken = tokens[tokens.length - 1] ?? "";

  if (ROLE_HEAD_WORDS.has(lastToken)) {
    return true;
  }

  return (
    normalized.includes("talent acquisition") ||
    normalized.includes("early career") ||
    normalized.includes("early careers") ||
    normalized.includes("campus") ||
    normalized.includes("university recruiting")
  );
}

function extractRequestedCount(prompt: string) {
  const digitMatch = prompt.match(/\b([1-9]|10)\b/);
  if (digitMatch) {
    return Math.min(Math.max(Number(digitMatch[1]), 1), 10);
  }

  const lowered = prompt.toLowerCase();
  for (const [word, count] of Object.entries(COUNT_WORDS)) {
    if (new RegExp(`\\b${word}\\b`, "i").test(lowered)) {
      return count;
    }
  }

  return DEFAULT_RECRUITER_COUNT;
}

function stripRequestedCount(prompt: string) {
  let stripped = prompt.replace(/\b([1-9]|10)\b/, " ");

  for (const word of Object.keys(COUNT_WORDS)) {
    stripped = stripped.replace(new RegExp(`\\b${word}\\b`, "i"), " ");
  }

  return tidyWhitespace(stripped);
}

function extractLocation(prompt: string) {
  const patterns = [
    /^(.*?)(?:\s+(?:based in|located in|working in|out of)\s+(.+))$/i,
    /^(.*?)(?:\s+(?:in|near|around|from)\s+(.+))$/i,
  ];

  for (const pattern of patterns) {
    const match = prompt.match(pattern);
    const rawLocation = match?.[2];

    if (!rawLocation) {
      continue;
    }

    const locationQuery = normalizeLocationText(rawLocation);
    if (!locationQuery) {
      continue;
    }

    return {
      locationQuery,
      withoutLocation: tidyWhitespace(match[1] ?? prompt),
    };
  }

  return {
    locationQuery: null,
    withoutLocation: prompt,
  };
}

function stripLeadingSearchPhrases(prompt: string) {
  return tidyWhitespace(
    prompt.replace(
      /^(?:(?:can you|could you|would you|please|help me|i need|i want|show me|give me|pull up|look up|find|get|search(?:\s+for)?|look(?:\s+for)?|some|a few|the)\s+)+/i,
      "",
    ),
  );
}

function parseLooseCompanyAndRole(body: string) {
  const tokens = tidyWhitespace(body).split(" ").filter(Boolean);
  if (tokens.length < 2) {
    return null;
  }

  const maxRoleLength = Math.min(5, tokens.length - 1);

  for (let roleLength = maxRoleLength; roleLength >= 1; roleLength -= 1) {
    const companyCandidate = tidyWhitespace(tokens.slice(0, tokens.length - roleLength).join(" "));
    const roleCandidate = tidyWhitespace(tokens.slice(tokens.length - roleLength).join(" "));

    if (companyCandidate && looksLikeRolePhrase(roleCandidate)) {
      return {
        companyName: expandCompanyAlias(cleanCompanyName(companyCandidate)),
        roleQuery: normalizeRoleText(roleCandidate),
      };
    }
  }

  for (let roleLength = maxRoleLength; roleLength >= 1; roleLength -= 1) {
    const roleCandidate = tidyWhitespace(tokens.slice(0, roleLength).join(" "));
    const companyCandidate = tidyWhitespace(tokens.slice(roleLength).join(" "));

    if (companyCandidate && looksLikeRolePhrase(roleCandidate)) {
      return {
        companyName: expandCompanyAlias(cleanCompanyName(companyCandidate)),
        roleQuery: normalizeRoleText(roleCandidate),
      };
    }
  }

  return null;
}

function parseAroundKnownAliases(body: string) {
  const entries = Object.entries(COMPANY_ALIASES).sort((left, right) => right[0].length - left[0].length);

  for (const [alias, canonical] of entries) {
    const pattern = new RegExp(`\\b${alias.replace(/[.*+?^${}()|[\\]\\\\]/g, "\\$&")}\\b`, "i");
    const match = body.match(pattern);

    if (!match || match.index === undefined) {
      continue;
    }

    const before = tidyWhitespace(body.slice(0, match.index));
    const after = tidyWhitespace(body.slice(match.index + match[0].length));
    const remaining = tidyWhitespace(`${before} ${after}`)
      .replace(/\b(at|for|from|with)\b/gi, " ")
      .replace(/\b(reach out to|email|emails|contact|contacts)\b/gi, " ");
    const roleCandidate = normalizeRoleText(remaining || DEFAULT_ROLE_QUERY);

    return {
      companyName: canonical,
      roleQuery: roleMeansAnyPeople(roleCandidate) ? "people" : roleCandidate,
    };
  }

  return null;
}

async function parseSearchPromptWithOpenAi(prompt: string): Promise<SearchPromptRequest | null> {
  const env = getEnv();
  if (!env.OPENAI_API_KEY) {
    return null;
  }

  try {
    const response = await fetch("https://api.openai.com/v1/responses", {
      method: "POST",
      headers: {
        Authorization: `Bearer ${env.OPENAI_API_KEY}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        model: env.OPENAI_PARSER_MODEL || "gpt-4.1-mini",
        input: [
          {
            role: "system",
            content:
              "Extract a company name, optional role, optional location, and optional requested count from an outreach search prompt. Return concise fields only. Use recruiters when the prompt implies outreach contacts but does not specify a role. Default requestedCount to 3 when missing.",
          },
          {
            role: "user",
            content: prompt,
          },
        ],
        text: {
          format: {
            type: "json_schema",
            name: "outreach_prompt_request",
            strict: true,
            schema: {
              type: "object",
              properties: {
                companyName: { type: ["string", "null"] },
                locationQuery: { type: ["string", "null"] },
                requestedCount: { type: ["integer", "null"], minimum: 1, maximum: 10 },
                roleQuery: { type: ["string", "null"] },
              },
              required: ["companyName", "locationQuery", "requestedCount", "roleQuery"],
              additionalProperties: false,
            },
          },
        },
      }),
      cache: "no-store",
    });

    if (!response.ok) {
      return null;
    }

    const payload = (await response.json()) as {
      output?: Array<{
        content?: Array<{
          text?: string;
        }>;
      }>;
      output_text?: string;
    };

    const rawText =
      payload.output_text ??
      payload.output
        ?.flatMap((item) => item.content ?? [])
        .map((content) => content.text ?? "")
        .find(Boolean);

    if (!rawText) {
      return null;
    }

    const parsed = JSON.parse(rawText) as {
      companyName: string | null;
      locationQuery: string | null;
      requestedCount: number | null;
      roleQuery: string | null;
    };

    if (!parsed.companyName) {
      return null;
    }

    return {
      companyName: expandCompanyAlias(cleanCompanyName(parsed.companyName)),
      locationQuery: normalizeLocationText(parsed.locationQuery ?? ""),
      prompt: tidyWhitespace(prompt),
      requestedCount: Math.min(Math.max(parsed.requestedCount ?? DEFAULT_RECRUITER_COUNT, 1), 10),
      roleQuery: roleMeansAnyPeople(normalizeRoleText(parsed.roleQuery ?? DEFAULT_ROLE_QUERY))
        ? "people"
        : normalizeRoleText(parsed.roleQuery ?? DEFAULT_ROLE_QUERY),
      searchType: "people",
    };
  } catch {
    return null;
  }
}

function parseSearchPromptHeuristically(prompt: string): SearchPromptRequest {
  const trimmedPrompt = tidyWhitespace(prompt);

  if (!trimmedPrompt) {
    throw new Error(
      "Type what you want to find, like “find recruiters at Google in New York” or “I need 3 product managers at Meta”.",
    );
  }

  const requestedCount = extractRequestedCount(trimmedPrompt);
  const { locationQuery, withoutLocation } = extractLocation(trimmedPrompt);
  const normalizedBody = stripLeadingSearchPhrases(stripRequestedCount(withoutLocation));

  const prepositionMatch = normalizedBody.match(/^(.+?)\s+(?:at|for|from)\s+(.+)$/i);
  let companyName = "";
  let parsedRole = DEFAULT_ROLE_QUERY;

  if (prepositionMatch) {
    parsedRole = normalizeRoleText(prepositionMatch[1] ?? "");
    companyName = expandCompanyAlias(cleanCompanyName(prepositionMatch[2] ?? ""));
  } else {
    const aliasMatch = parseAroundKnownAliases(normalizedBody);
    if (aliasMatch) {
      companyName = aliasMatch.companyName;
      parsedRole = aliasMatch.roleQuery;
    } else {
      const looseMatch = parseLooseCompanyAndRole(normalizedBody);
      if (looseMatch) {
        companyName = looseMatch.companyName;
        parsedRole = looseMatch.roleQuery;
      }
    }
  }

  if (!companyName) {
    throw new Error(
      "I couldn't tell which company to search. Try mentioning the company name anywhere in your prompt, like “I need recruiters at Google in New York”.",
    );
  }

  return {
    companyName,
    locationQuery,
    prompt: trimmedPrompt,
    requestedCount,
    roleQuery: roleMeansAnyPeople(parsedRole) ? "people" : parsedRole,
    searchType: "people",
  };
}

export function expandCompanyAlias(company: string) {
  const trimmed = tidyWhitespace(company);
  const alias = COMPANY_ALIASES[trimmed.toLowerCase()];

  if (alias) {
    return alias;
  }

  return humanizeCompanyName(trimmed);
}

export async function parseSearchPrompt(prompt: string): Promise<SearchPromptRequest> {
  try {
    return parseSearchPromptHeuristically(prompt);
  } catch (error) {
    const aiParsed = await parseSearchPromptWithOpenAi(prompt);
    if (aiParsed) {
      return aiParsed;
    }

    throw error;
  }
}
