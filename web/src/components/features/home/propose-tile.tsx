"use client";

import { QuickEventDialog } from "@/components/features/quick-event-dialog";
import { TileBody, tileClass } from "./tiles";

/** The "Propose an event" tile. It opens the short form in place, so it has to live in the browser. */
export function ProposeTile({ branchId, branchSlug, chapters }: { branchId: string; branchSlug: string; chapters: { id: string; name: string }[] }) {
  return (
    <QuickEventDialog
      branchId={branchId}
      branchSlug={branchSlug}
      chapters={chapters}
      trigger={
        <button type="button" className={tileClass}>
          <TileBody title="Propose an event" text="A title is enough" art="plane" />
        </button>
      }
    />
  );
}
