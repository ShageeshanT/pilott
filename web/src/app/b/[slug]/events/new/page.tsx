import Link from "next/link";
import { redirect } from "next/navigation";
import { listBranchChapters } from "@/data/chapters";
import { branchPeopleOptions } from "@/data/people";
import { PageHeader } from "@/components/ui/page-header";
import { EventForm } from "@/components/features/event-form";
import { getBranchContext } from "@/lib/branch-context";

export default async function NewEventPage({ params }: PageProps<"/b/[slug]/events/new">) {
  const { slug } = await params;
  const ctx = await getBranchContext(slug);
  if (!ctx.canCreateEvent) redirect(`${ctx.base}/events`);
  const [chapters, people] = await Promise.all([listBranchChapters(ctx.branch.id), branchPeopleOptions(ctx.branch.id)]);
  return (
    <>
      <PageHeader
        eyebrow={
          <Link href={`${ctx.base}/events`} className="hover:underline">
            Events
          </Link>
        }
        title={ctx.isManager ? "New event" : "Propose an event"}
        description={ctx.isManager ? "You can approve it straight away, or leave it as a proposal." : "The ExCom reviews proposals and approves them. You will be the event Chair."}
      />
      <EventForm
        branchId={ctx.branch.id}
        branchSlug={ctx.branch.slug}
        chapters={chapters.map((c) => ({ id: c.chapter.id, name: c.chapter.name }))}
        people={people}
        canApprove={ctx.isManager}
        cancelHref={`${ctx.base}/events`}
      />
    </>
  );
}

export const metadata = { title: "New event" };
