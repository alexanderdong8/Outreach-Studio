import { createRecruiterRunAction } from "@/app/actions";
import { AppNav } from "@/app/components/app-chrome";
import { getCurrentUserWithSenderStatus } from "@/server/current-user";

import { RecruiterSetupComposer } from "@/app/flows/recruiter-follow-up/new/recruiter-setup-composer";

export const dynamic = "force-dynamic";

export default async function OutreachPage({
  searchParams,
}: {
  searchParams: Promise<{ error?: string }>;
}) {
  const { user } = await getCurrentUserWithSenderStatus();
  const { error } = await searchParams;

  return (
    <main className="page-shell">
      <div className="page-frame">
        <AppNav accountLabel={user.email} />

        <form action={createRecruiterRunAction} className="form-grid outreach-form">
          <RecruiterSetupComposer errorMessage={error ?? null} />
        </form>
      </div>
    </main>
  );
}
