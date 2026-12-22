import { avatarFields } from "@/components/ui/avatar";
import { requireUser } from "@/lib/auth";
import { UsernameStep } from "./username-step";
import { WelcomeSteps } from "./welcome-form";

export const metadata = { title: "Welcome" };

export default async function WelcomePage() {
  const user = await requireUser();
  const membership = user.ieeeMemberId && user.ieeeMemberNumber ? { number: user.ieeeMemberNumber, paid: user.memberStatus === "active" } : null;

  // A first sign-in with Google: the name, photo and email came with it, so one question is left.
  if ((user.clerkUserId || user.googleId) && !user.onboardedAt) {
    return (
      <div className="animate-fade-in">
        <UsernameStep
          avatar={avatarFields(user)}
          email={user.email}
          firstName={user.firstName}
          handle={user.handle}
          membership={membership ? { ...membership, programme: user.degreeProgram, graduating: user.graduationYear } : null}
        />
      </div>
    );
  }

  return (
    <div className="animate-fade-in">
      <WelcomeSteps
        firstName={user.firstName}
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
  );
}
