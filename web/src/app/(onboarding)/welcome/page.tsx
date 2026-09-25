import { avatarFields } from "@/components/ui/avatar";
import { requireUser } from "@/lib/auth";
import { WelcomeSteps } from "./welcome-form";

export const metadata = { title: "Welcome" };

export default async function WelcomePage() {
  const user = await requireUser();
  const membership = user.ieeeMemberId && user.ieeeMemberNumber ? { number: user.ieeeMemberNumber, paid: user.memberStatus === "active" } : null;

  return (
    <div className="animate-fade-up">
      <h1 className="text-[1.5rem]">Welcome, {user.firstName}</h1>
      <p className="mt-0.5 text-[13px] text-ink-secondary">{membership ? "Your email matched the IEEE roster. Add a photo and your handles, or skip." : "Two quick things, both optional."}</p>
      <div className="mt-4">
        <WelcomeSteps
          avatar={avatarFields(user)}
          membership={membership}
          savedNumber={user.ieeeMemberNumber}
          values={{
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
