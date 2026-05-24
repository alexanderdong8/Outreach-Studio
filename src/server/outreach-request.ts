import type { DuplicateScope, TitlePresetKey } from "@/server/domain";

export const DEFAULT_RECRUITER_COUNT = 10;
export const DEFAULT_TITLE_PRESET: TitlePresetKey = "technical-and-campus";
export const DEFAULT_DUPLICATE_SCOPE: DuplicateScope = "sent-only";

const COMPANY_ALIASES: Record<string, string> = {
  alphabet: "Google",
  google: "Google",
  meta: "Meta",
  "meta platforms": "Meta",
  vw: "Volkswagen",
  volkswagen: "Volkswagen",
};

function tidyWhitespace(value: string) {
  return value.replace(/\s+/g, " ").trim();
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

export function expandCompanyAlias(company: string) {
  const trimmed = tidyWhitespace(company);
  const alias = COMPANY_ALIASES[trimmed.toLowerCase()];

  if (alias) {
    return alias;
  }

  return humanizeCompanyName(trimmed);
}

function cleanExtractedCompany(rawCompany: string) {
  const withoutPunctuation = rawCompany
    .replace(/^[`"'([{]+/, "")
    .replace(/[`"')\]}!?.,;:]+$/g, "");

  const withoutTrailingNoise = withoutPunctuation
    .replace(/\b(recruiters?|contacts?|people|emails?|outreach)\b.*$/i, "")
    .replace(/\b(please|thanks?)\b.*$/i, "");

  return tidyWhitespace(withoutTrailingNoise);
}

function extractCompanyFromPrompt(prompt: string) {
  const normalized = tidyWhitespace(prompt);
  const phrasePatterns = [
    /\b(?:at|for|from)\s+(.+)$/i,
    /^\s*(?:find|search(?: for)?|look(?: for)?|get)\s+(.+)$/i,
  ];

  for (const pattern of phrasePatterns) {
    const match = normalized.match(pattern);
    if (!match?.[1]) {
      continue;
    }

    const candidate = cleanExtractedCompany(match[1]);
    if (candidate) {
      return candidate;
    }
  }

  const scrubbed = tidyWhitespace(
    normalized
      .replace(/\bfind\b/gi, " ")
      .replace(/\bsearch\b/gi, " ")
      .replace(/\blook\b/gi, " ")
      .replace(/\bfor\b/gi, " ")
      .replace(/\bat\b/gi, " ")
      .replace(/\bfrom\b/gi, " ")
      .replace(/\brecruiters?\b/gi, " ")
      .replace(/\bcontacts?\b/gi, " ")
      .replace(/\bpeople\b/gi, " ")
      .replace(/\bemail(?:s)?\b/gi, " ")
      .replace(/\bplease\b/gi, " ")
      .replace(/\bme\b/gi, " "),
  );

  return cleanExtractedCompany(scrubbed);
}

export function parseOutreachPrompt(prompt: string) {
  const trimmedPrompt = tidyWhitespace(prompt);

  if (!trimmedPrompt) {
    throw new Error("Type a prompt like “Find recruiters at Google” to start outreach.");
  }

  const countMatch = trimmedPrompt.match(/\b([1-9]\d?)\b/);
  const requestedCount = Math.min(Math.max(Number(countMatch?.[1] ?? DEFAULT_RECRUITER_COUNT), 1), 10);
  const extractedCompany = extractCompanyFromPrompt(trimmedPrompt);

  if (!extractedCompany) {
    throw new Error("I couldn't tell which company to search. Try a prompt like “Find 10 recruiters at Google”.");
  }

  const companyName = expandCompanyAlias(extractedCompany);

  if (!companyName) {
    throw new Error("I couldn't tell which company to search. Try a prompt like “Find 10 recruiters at Google”.");
  }

  return {
    companyName,
    requestedCount,
    prompt: trimmedPrompt,
  };
}
