import Link from "next/link";

import { createRecruiterRunAction } from "@/app/actions";
import { AppNav } from "@/app/components/app-chrome";
import { getCurrentUserWithSenderStatus } from "@/server/current-user";
import { TITLE_PRESET_OPTIONS } from "@/server/domain";
import { listResumeAssets } from "@/server/repositories";

import { RecruiterSetupComposer } from "./recruiter-setup-composer";

export const dynamic = "force-dynamic";

export default async function NewRecruiterRunPage() {
  const { user, isSenderConfigured } = await getCurrentUserWithSenderStatus();
  const resumes = await listResumeAssets(user.id);
  const titlePresets = Object.entries(TITLE_PRESET_OPTIONS).map(([key, preset]) => ({
    key: key as keyof typeof TITLE_PRESET_OPTIONS,
    label: preset.label,
  }));

  return (
    <main className="page-shell">
      <div className="page-frame">
        <AppNav
          action={
            <Link className="secondary-button" href="/history">
              View history
            </Link>
          }
          status={
            <span className={`status-pill${isSenderConfigured ? "" : " low"}`}>
              {isSenderConfigured ? "SMTP ready" : "SMTP needed"}
            </span>
          }
        />

        <form action={createRecruiterRunAction} className="form-grid">
          <RecruiterSetupComposer
            isSenderConfigured={isSenderConfigured}
            resumes={resumes.map((resume) => ({
              id: resume.id,
              fileName: resume.fileName,
              isDefault: resume.isDefault,
            }))}
            titlePresets={titlePresets}
          />
        </form>
      </div>
    </main>
  );
}
