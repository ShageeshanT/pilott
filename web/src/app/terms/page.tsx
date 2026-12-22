import { connection } from "next/server";
import { Contact, LegalPage, Part } from "@/components/marketing/legal-page";

export const metadata = { title: "Terms", description: "The rules for using Pilott, in plain words." };

export default async function TermsPage() {
  await connection();
  return (
    <LegalPage title="Terms" intro="The rules for using Pilott, in plain words. By making an account you agree to them." updated="22 December 2026">
      <Part title="Who it is for">
        <p>Members and volunteers of an IEEE student branch. Pilott is made by students. It is independent of IEEE.</p>
      </Part>
      <Part title="Your account">
        <ul>
          <li>Use your own name and email, and keep your password to yourself.</li>
          <li>Enter only hours you worked and things you did. Letters and awards are based on them.</li>
          <li>What you write and upload has to be yours to share, and fit for the people you volunteer with.</li>
        </ul>
      </Part>
      <Part title="Other people">
        <p>You will see names, profiles and, in some positions, emails and memberships. Use them for the work of the branch and for nothing else.</p>
      </Part>
      <Part title="Your branch decides">
        <p>The ExCom approves events, hours, letters and awards, gives positions, and can remove someone from the branch. If you think a decision is wrong, talk to them.</p>
      </Part>
      <Part title="Please don&apos;t">
        <p>Try to get at data that isn&apos;t yours, pretend to be someone else, copy the site&apos;s data in bulk or try to take the site down.</p>
      </Part>
      <Part title="What we can promise">
        <p>We try to keep Pilott running and your data safe, but it is run by volunteers and comes as it is, without a guarantee. Keep your own copy of letters you need.</p>
      </Part>
      <Part title="Changes and questions">
        <p>
          If these rules change, the date at the top changes too. Questions go to <Contact />.
        </p>
      </Part>
    </LegalPage>
  );
}
