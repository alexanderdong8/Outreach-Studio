export function normalizeCompanyName(company: string) {
  return company.trim().toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "");
}

export function sanitizeFileName(fileName: string) {
  return fileName.replace(/[^a-zA-Z0-9._-]+/g, "-");
}

export function confidenceToLabel(confidence: number) {
  if (confidence >= 0.9) return "High";
  if (confidence >= 0.7) return "Medium";
  return "Low";
}

function asRecord(value: unknown): Record<string, unknown> | null {
  return value && typeof value === "object" && !Array.isArray(value) ? (value as Record<string, unknown>) : null;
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

export function getCandidateLocation(providerPayload: Record<string, unknown>) {
  const pdl = asRecord(providerPayload.pdlPerson);
  if (pdl) {
    const pdlLocation = pickString(pdl, ["location_name", "job_company_location_name"]);
    if (pdlLocation) {
      return pdlLocation;
    }
  }

  const hunterLocation = pickString(providerPayload, ["hunterLocationName"]);
  if (hunterLocation) {
    return hunterLocation;
  }

  const enrichment = asRecord(providerPayload.hunterEnrichment);
  return enrichment ? pickString(enrichment, ["location"]) : null;
}

export function getCandidateCompany(providerPayload: Record<string, unknown>) {
  const pdl = asRecord(providerPayload.pdlPerson);
  if (pdl) {
    const company = pickString(pdl, ["job_company_name"]);
    if (company) {
      return company;
    }
  }

  const hunterCompany = pickString(providerPayload, ["hunterCompanyName"]);
  if (hunterCompany) {
    return hunterCompany;
  }

  const enrichment = asRecord(providerPayload.hunterEnrichment);
  const employment = enrichment && asRecord(enrichment.employment);
  if (employment) {
    const company = pickString(employment, ["name"]);
    if (company) {
      return company;
    }
  }

  const hunter = asRecord(providerPayload.hunterFinder);
  return hunter ? pickString(hunter, ["company"]) : null;
}

export function getCandidateVerificationStatus(providerPayload: Record<string, unknown>) {
  const verification = asRecord(providerPayload.hunterVerification);
  return verification ? pickString(verification, ["status"]) : null;
}

export async function wait(ms: number) {
  await new Promise((resolve) => {
    setTimeout(resolve, ms);
  });
}
