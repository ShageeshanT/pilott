import { connection } from "next/server";
import { Contact, LegalPage, Part } from "@/components/marketing/legal-page";
import { amplifyAuthEnabled, googleSignIn } from "@/lib/auth-mode";

export const metadata = { title: "Privacy", description: "What Pilott keeps about you, who can see it, and how to have it deleted." };

export default async function PrivacyPage() {
  // The page names the services this copy of Pilott runs on, which only the running server knows.
  await connection();
  const google = googleSignIn();
  const aws = amplifyAuthEnabled();
  return (
    <LegalPage title="Privacy" intro="What Pilott keeps about you, who can see it, and how to have it deleted." updated="23 December 2026">
      <Part title="What we keep">
        <ul>
          <li>
            <strong>Your account:</strong> your name, email and username, and what you choose to add: a photo, a line about you, your programme, year and links.
          </li>
          <li>
            <strong>Your IEEE membership:</strong> your branch&apos;s ExCom uploads the branch&apos;s IEEE member list. If your email or member number is on it, Pilott links it to your account: member number, whether dues are paid, grade and programme.
          </li>
          <li>
            <strong>What you do in the branch:</strong> events, tasks, teams, positions, volunteering hours, letters and awards.
          </li>
          <li>
            <strong>The branch&apos;s volunteer form:</strong> if you filled it in before you had an account, your answers wait here until you sign up: name, email, phone, faculty, registration and member number, and the events you worked on. They then move to your account. Until then only the people running those events see your name and what you did, and the SB ExCom also your email and registration number. If you chaired one of them, your name also stands on its page, for everyone in the branch.
          </li>
          <li>
            <strong>To keep accounts safe:</strong> when you signed in, and how often a wrong password was tried.
          </li>
        </ul>
      </Part>
      {google ? (
        <Part title="If you continue with Google">
          <p>Google tells us your name, email address and profile photo. We use them to sign you in, fill in your profile and find your membership on the branch&apos;s list. Nothing else.</p>
          <p>We never see your Google password, and we do not ask for your Gmail, Drive, contacts or calendar. What Google tells us is not sold, not used for advertising and not used to train AI. Our use of it follows the Google API Services User Data Policy, including its Limited Use rules.</p>
          <p>You can take the access back at any time in your Google Account, under third-party connections.</p>
        </Part>
      ) : null}
      <Part title="Who can see it">
        <ul>
          <li>
            <strong>People in your branch</strong> see your name, photo, username, profile, positions and volunteering.
          </li>
          <li>
            <strong>The ExCom</strong> also sees your email, your membership and the feedback event chairs give, because they run the branch.
          </li>
          <li>
            <strong>Everyone else</strong> sees nothing. Pages about people need an account in the branch.
          </li>
        </ul>
        <p>We do not sell your data, show ads or use trackers.</p>
      </Part>
      <Part title="Where it is">
        <p>
          {aws
            ? "The site, its database and password sign-in run on Amazon Web Services in Mumbai, India. Amazon also sends our emails."
            : "The site and its database run with the hosting provider your student branch uses."}
          {google === "clerk"
            ? " Google sign-in goes through Clerk, a company in the United States, which keeps your name, email and photo for it."
            : google
              ? " If you choose “Continue with Google”, Google tells us your name, email address and photo, and nothing else. It learns that you signed in here."
              : null}
        </p>
      </Part>
      <Part title="Cookies">
        <p>Only what the site needs: one that keeps you signed in for up to 30 days, one that remembers the page you were opening while you sign up, and one for light or dark.{google === "clerk" ? " Clerk adds its own to finish a Google sign-in." : google ? " A Google sign-in uses one more, gone after ten minutes." : null}</p>
      </Part>
      <Part title="How long, and deleting it">
        <p>We keep your account until you delete it, under Profile → Delete account. Your profile, photo, positions, hours, letters and awards go with it at once.</p>
        <p>What stays:</p>
        <ul>
          <li>Events and tasks you worked on, no longer linked to you.</li>
          <li>The branch&apos;s activity log and notices already sent, which can mention your name, such as &ldquo;Nimal joined the branch&rdquo;.</li>
          <li>Your line on the branch&apos;s IEEE member list, which belongs to the branch.</li>
          <li>If the ExCom removed you from the branch: a fingerprint of your email, so the same address needs their yes to come back.</li>
        </ul>
      </Part>
      <Part title="Questions">
        <p>
          To see, correct or delete something about you, write to <Contact />.
        </p>
      </Part>
    </LegalPage>
  );
}
