import Link from "next/link";
import { redirect } from "next/navigation";
import { listBranchChapters } from "@/data/chapters";
import { branchPeopleOptions } from "@/data/people";
import { PageHeader } from "@/components/ui/page-header";
import { EventForm } from "@/components/features/event-form";
import { getBranchContext } from "@/lib/branch-context";
import { EVENT_TYPE_LABELS } from "@/lib/constants";
import type { EventType } from "@/db/schema";

const one = (v: string | string[] | undefined) => (typeof v === "string" ? v : "");

export default async function NewEventPage({ params, searchParams }: PageProps<"/b/[slug]/events/new">) {
  const { slug } = await params;
  const sp = await searchParams;
  const ctx = await getBranchContext(slug);
  if (!ctx.canCreateEvent) redirect(`${ctx.base}/events`);
  const [chapters, people] = await Promise.all([listBranchChapters(ctx.branch.id), branchPeopleOptions(ctx.branch.id)]);
  // Carried over from the short dialog, so nothing typed there has to be typed again.
  const title = one(sp.title).slice(0, 160);
  const type = Object.hasOwn(EVENT_TYPE_LABELS, one(sp.type)) ? (one(sp.type) as EventType) : undefined;
  const chapterIds = chapters.filter((c) => c.chapter.id === sp.chapter).map((c) => c.chapter.id);
  return (
    <>
      <PageHeader
        eyebrow={
          <Link href={`${ctx.base}/events`} className="inline-flex min-h-7 items-center hover:underline touch:min-h-10">
            Events
          </Link>
        }
        title={ctx.isManager ? "New event" : "Propose an event"}
        description={ctx.isManager ? "You can approve it straight away, or leave it as a proposal." : "The ExCom reviews proposals and approves them. You will be the event Chair."}
      />
      <EventForm
        key={[title, type, ...chapterIds].join("|")}
        defaults={{ title, type }}
        chapterIds={chapterIds}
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
