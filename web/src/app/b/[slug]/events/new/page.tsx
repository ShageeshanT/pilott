import Link from "next/link";
import { redirect } from "next/navigation";
import { listBranchChapters } from "@/data/chapters";
import { branchPeopleOptions } from "@/data/people";
import { PageHeader } from "@/components/ui/page-header";
import { EventForm } from "@/components/features/event-form";
import { getBranchContext } from "@/lib/branch-context";
import { canManageBranch, chapterIdsUserCanApprove } from "@/lib/permissions";

export default async function NewEventPage({ params }: PageProps<"/b/[slug]/events/new">) {
  const { slug } = await params;
  const ctx = await getBranchContext(slug);
  if (!ctx.canCreateEvent) redirect(`${ctx.base}/events`);
  const [chapters, people] = await Promise.all([listBranchChapters(ctx.branch.id), branchPeopleOptions(ctx.branch.id)]);
  const chapterRows = chapters.map((c) => ({ id: c.chapter.id, name: c.chapter.name }));
  const canApproveBranchWide = canManageBranch(ctx.user, ctx.branch.id);
  const approvableChapterIds = chapterIdsUserCanApprove(ctx.user, chapterRows.map((c) => c.id));
  const canApproveSome = canApproveBranchWide || approvableChapterIds.length > 0;
  return (
    <>
      <PageHeader
        eyebrow={
          <Link href={`${ctx.base}/events`} className="hover:underline">
            Events
          </Link>
        }
        title={canApproveSome ? "New event" : "Propose an event"}
        description={
          canApproveBranchWide
            ? "You can approve it straight away, or leave it as a proposal."
            : approvableChapterIds.length
              ? "Approve immediately if you pick a chapter you run. Branch-wide events wait for the SB ExCom."
              : "The ExCom reviews proposals and approves them. You will be the event Chair."
        }
      />
      <EventForm
        branchId={ctx.branch.id}
        branchSlug={ctx.branch.slug}
        chapters={chapterRows}
        people={people}
        canApproveBranchWide={canApproveBranchWide}
        approvableChapterIds={approvableChapterIds}
        cancelHref={`${ctx.base}/events`}
      />
    </>
  );
}

export const metadata = { title: "New event" };
