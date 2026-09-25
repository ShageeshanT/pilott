import { BadgeCheck, Info } from "lucide-react";
import { AvatarUpload } from "@/components/features/avatar-upload";
import { requireUser } from "@/lib/auth";
import { WelcomeForm } from "./welcome-form";

export const metadata = { title: "Welcome" };

export default async function WelcomePage(props: PageProps<"/welcome">) {
  const user = await requireUser();
  const sp = await props.searchParams;
  const notice = typeof sp.notice === "string" ? sp.notice : null;
  const paid = user.memberStatus === "active";

  return (
    <div className="animate-fade-up">
      <h1 className="text-[1.6rem]">Welcome, {user.firstName}</h1>
      <p className="mt-1 text-[13.5px] text-ink-secondary">Add a photo and your handles so people in the branch know who you are. All optional.</p>

      {user.verifiedAt ? (
        <p className="mt-3 inline-flex items-center gap-1.5 rounded-full bg-primary-bg px-2.5 py-1 text-[12px] font-semibold text-primary-text">
          <BadgeCheck className="size-3.5" /> Verified IEEE member{paid ? " · paid" : ""}
        </p>
      ) : notice ? (
        <p className="mt-3 flex items-start gap-2 rounded-xl bg-warning-soft px-3 py-2 text-[12.5px] text-warning-dark">
          <Info className="mt-px size-3.5 shrink-0" /> {notice}
        </p>
      ) : null}

      <div className="mt-5 rounded-[var(--radius-card)] border border-line bg-surface p-5 shadow-[var(--shadow-card)]">
        <AvatarUpload user={user} size="xl" />
        <WelcomeForm
          user={{
            headline: user.headline,
            degreeProgram: user.degreeProgram,
            graduationYear: user.graduationYear,
            linkedinUrl: user.linkedinUrl,
            githubUrl: user.githubUrl,
            twitterUrl: user.twitterUrl,
            instagramUrl: user.instagramUrl,
            websiteUrl: user.websiteUrl,
          }}
        />
      </div>
    </div>
  );
}
