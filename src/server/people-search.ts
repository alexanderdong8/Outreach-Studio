import { discoverPeopleWithHunter, findStrictlyValidHunterContact } from "@/server/hunter";
import { discoverPeopleWithPdl } from "@/server/pdl";

export async function discoverPeopleForOutreach(input: {
  companyName: string;
  excludedEmails: Set<string>;
  locationQuery: string | null;
  requestedCount: number;
  roleQuery: string;
}) {
  const desiredCount = Math.min(Math.max(input.requestedCount, 1), 10);
  const hunterCandidates = await discoverPeopleWithHunter({
    companyName: input.companyName,
    excludedEmails: input.excludedEmails,
    locationQuery: input.locationQuery,
    requestedCount: desiredCount,
    roleQuery: input.roleQuery,
  });

  if (hunterCandidates.length >= desiredCount) {
    return hunterCandidates.slice(0, desiredCount);
  }

  const excludedEmails = new Set(input.excludedEmails);
  for (const candidate of hunterCandidates) {
    excludedEmails.add(candidate.email);
  }

  try {
    const pdlPeople = await discoverPeopleWithPdl({
      companyName: input.companyName,
      locationQuery: input.locationQuery,
      requestedCount: desiredCount - hunterCandidates.length,
      roleQuery: input.roleQuery,
    });

    const fallbackCandidates = [];
    for (const person of pdlPeople) {
      if (!person.linkedinUrl) {
        continue;
      }

      const verifiedHunterContact = await findStrictlyValidHunterContact({
        companyName: person.companyName,
        companyWebsite: person.companyWebsite,
        firstName: person.firstName || undefined,
        fullName: person.fullName,
        lastName: person.lastName || undefined,
      });

      if (!verifiedHunterContact) {
        continue;
      }

      const email = verifiedHunterContact.email.trim().toLowerCase();
      if (!email || excludedEmails.has(email)) {
        continue;
      }

      excludedEmails.add(email);
      fallbackCandidates.push({
        confidence: 0.95,
        email,
        firstName: person.firstName || person.fullName.split(" ")[0] || "there",
        fullName: person.fullName,
        linkedinUrl: person.linkedinUrl,
        providerPayload: {
          hunterFinder: verifiedHunterContact.finder ?? null,
          hunterVerification: verifiedHunterContact.verification ?? null,
          pdlPerson: person.raw,
          requestedLocation: input.locationQuery,
          requestedRole: input.roleQuery,
        },
        sourceId: email,
        sourceUrl: person.linkedinUrl,
        title: person.title,
      });

      if (fallbackCandidates.length + hunterCandidates.length >= desiredCount) {
        break;
      }
    }

    return [...hunterCandidates, ...fallbackCandidates].slice(0, desiredCount);
  } catch (error) {
    if (hunterCandidates.length > 0) {
      return hunterCandidates.slice(0, desiredCount);
    }

    throw error;
  }
}
