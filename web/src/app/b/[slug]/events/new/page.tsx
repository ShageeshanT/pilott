import Link from "next/link";
import { redirect } from "next/navigation";
import { listBranchChapters } from "@/data/chapters";
import { branchPeopleOptions } from "@/data/people";
import { PageHeader } from "@/components/ui/page-header";
import { EventForm } from "@/components/features/event-form";
import { getBranchContext } from "@/lib/branch-context";
import { canAppointEventChair } from "@/lib/permissions";

export default async function NewEventPage({ params }: PageProps<"/b/[slug]/events/new">) {
  const { slug } = await params;
  const ctx = await getBranchContext(slug);
  if (!ctx.canCreateEvent) redirect(`${ctx.base}/events`);
  const [chapters, people] = await Promise.all([
    listBranchChapters(ctx.branch.id),
    ctx.volunteerOnly ? Promise.resolve([]) : branchPeopleOptions(ctx.branch.id),
  ]);
  const chapterRows = chapters.map((c) => ({ id: c.chapter.id, name: c.chapter.name }));
  const isBranchAccount = ctx.user.isOwner;
  const pickChair = canAppointEventChair(ctx.user, { branchId: ctx.branch.id, chapterId: null });
  const chairChapterIds = ctx.user.roles
    .filter((r) => r.branchId === ctx.branch.id && r.scopeType === "chapter" && r.role === "excom" && r.scopeId)
    .map((r) => r.scopeId!);
  return (
    <>
      <PageHeader
        eyebrow={
          <Link href={`${ctx.base}/events`} className="hover:underline">
            Events
          </Link>
        }
        title={isBranchAccount ? "New event" : "Propose an event"}
        description={
          isBranchAccount
            ? "You can approve it straight away, or leave it as a proposal."
            : pickChair || chairChapterIds.length
              ? "The Student Branch account reviews proposals. You can name the Chair from the SB or chapter ExCom."
              : "The Student Branch account or ExCom reviews this and appoints the Chair. You are not seated as Chair."
        }
      />
      <EventForm
        branchId={ctx.branch.id}
        branchSlug={ctx.branch.slug}
        chapters={chapterRows}
        people={isBranchAccount || ctx.isManager ? people : []}
        pickChair={pickChair}
        chairChapterIds={chairChapterIds}
        canApproveBranchWide={isBranchAccount}
        approvableChapterIds={[]}
        cancelHref={`${ctx.base}/events`}
      />
    </>
  );
}

export const metadata = { title: "New event" };
