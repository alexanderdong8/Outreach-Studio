import { FLOW_KEYS } from "@/server/domain";

export const RECRUITER_FOLLOW_UP_SUBJECT = "Continued Interest in SWE Internship — Alexander Dong";

export function buildRecruiterFollowUpDraft(input: { recruiterName: string; company: string }) {
  const greetingName = input.recruiterName.trim() || "there";

  return {
    subject: RECRUITER_FOLLOW_UP_SUBJECT,
    body: `Hi ${greetingName}!

I'm Alexander Dong, a junior studying Computer Science at Columbia University. I recently applied for the ${input.company} SWE internship, and I’m reaching out to express my continued interest in this position. I would genuinely love for the opportunity to work at ${input.company} and wanted to reach out to ask if there's anything I can do to best position myself for this opportunity.

To give you some of my experiences, last summer I interned at SpaceX as a Software Engineer on the Starshield team, where I built a mission-critical alerting system for failed satellite commands using Python and C++ gRPC services to route data securely across classified networks. I also recently won two tracks at Columbia's DevFest hackathon through our project Opticon, a multi agent orchestrator that's connected to their own VM, allowing them to simultaneously work on a given prompt.

I’d love to chat more about the role, the team, and my fit if you have time! I’ve attached my resume below for your convenience—thank you so much for your valuable time and consideration.

Have a great day,
Alexander Dong`,
  };
}

export const FLOW_DEFINITIONS = [
  {
    key: FLOW_KEYS.recruiterFollowUp,
    title: "Recruiter Follow-Up",
    eyebrow: "SWE Internship Outreach",
    description:
      "Find technical and campus recruiters at a company, review the contacts, edit each draft, and send or schedule the batch from your owner-configured Gmail sender.",
  },
] as const;
