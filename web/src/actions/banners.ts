"use server";

import { eq } from "drizzle-orm";
import { revalidatePath } from "next/cache";
import { getDb, type Db } from "@/db/client";
import { branchUserIds } from "@/data/people";
import { banners, events } from "@/db/schema";
import { getCurrentUser, type CurrentUser } from "@/lib/auth";
import { fail, idOf, optStr, SIGNED_OUT, str, succeed, type ActionState } from "@/lib/action-state";
import { logActivity } from "@/lib/activity";
import { OPEN_EVENT_STATUSES } from "@/lib/constants";
import { withChapters } from "@/lib/event-chapters";
import { eventTiming } from "@/lib/event-places";
import { isUuid } from "@/lib/ids";
import { sniffImage } from "@/lib/image-type";
import { notify } from "@/lib/notify";
import { canManageBranch, canManageEvent } from "@/lib/permissions";
import { dayKey, parseSriLanka } from "@/lib/time";
import { fullName, pluralize } from "@/lib/utils";

const MAX_IMAGE_BYTES = 900 * 1024;
/** Longer than any call needs, and short enough that nobody finds last year's banner on Home. */
const MAX_DAYS = 120;

async function loadEvent(db: Db, branchId: string, eventId: string) {
  if (!isUuid(eventId)) return null;
  const [row] = await db.select().from(events).where(eq(events.id, eventId)).limit(1);
  return row && row.branchId === branchId ? withChapters(db, row) : null;
}

/** The SB ExCom looks after every banner. Whoever runs an event looks after the ones about it. */
async function mayEdit(db: Db, me: CurrentUser, banner: { branchId: string; eventId: string | null }) {
  if (canManageBranch(me, banner.branchId)) return true;
  const ev = banner.eventId ? await loadEvent(db, banner.branchId, banner.eventId) : null;
  return !!ev && canManageEvent(me, ev);
}

/** Puts a banner on everyone's Home, or changes one that is there. */
export async function saveBanner(_prev: ActionState, fd: FormData): Promise<ActionState> {
  const me = await getCurrentUser();
  if (!me) return fail(SIGNED_OUT);
  const branchId = idOf(fd, "branchId");
  const bannerId = optStr(fd, "bannerId");
  const eventId = optStr(fd, "eventId");
  const db = await getDb();

  let old: { id: string; branchId: string; eventId: string | null } | null = null;
  if (bannerId) {
    const [row] = isUuid(bannerId) ? await db.select({ id: banners.id, branchId: banners.branchId, eventId: banners.eventId }).from(banners).where(eq(banners.id, bannerId)).limit(1) : [];
    if (!row || row.branchId !== branchId) return fail("That banner is gone. Someone may have taken it down.");
    if (!(await mayEdit(db, me, row))) return fail("Only the people running this event can change its banner.");
    old = row;
  }

  const ev = eventId ? await loadEvent(db, branchId, eventId) : null;
  if (eventId && !ev) return fail("Event not found.", { eventId: "Pick another event" });
  if (ev ? !canManageEvent(me, ev) : !canManageBranch(me, branchId)) {
    return fail(ev ? "Only the people running this event can post a banner for it." : "Only the SB ExCom can post a banner that is not about an event.");
  }
  if (ev && ev.id !== old?.eventId && (!OPEN_EVENT_STATUSES.includes(ev.status) || eventTiming(ev) === "passed")) {
    return fail("That event is not taking volunteers.", { eventId: "Pick an approved event that is still ahead" });
  }

  const title = str(fd, "title");
  const body = str(fd, "body");
  if (title.length < 3) return fail("Give it a title.", { title: "At least 3 characters" });
  if (title.length > 80) return fail("That title is too long.", { title: "Up to 80 characters" });
  if (body.length > 240) return fail("That message is too long for a banner.", { body: "Up to 240 characters" });

  const showUntil = str(fd, "showUntil");
  const last = parseSriLanka(showUntil);
  if (!last || showUntil.length !== 10) return fail("Pick the last day to show it.", { showUntil: "Pick a day" });
  if (showUntil < dayKey()) return fail("That day has passed.", { showUntil: "Today or later" });
  if (last.getTime() > Date.now() + MAX_DAYS * 86_400_000) return fail("That is too far ahead.", { showUntil: `Within ${MAX_DAYS} days` });

  const picture = fd.get("picture");
  let image: { imageType: string | null; imageData: string | null } | null = null;
  if (picture instanceof File && picture.size > 0) {
    if (picture.size > MAX_IMAGE_BYTES) return fail("That picture is too large. Try a smaller one.", { picture: "Too large" });
    const bytes = new Uint8Array(await picture.arrayBuffer());
    const type = sniffImage(bytes);
    if (!type) return fail("Use a JPG, PNG or WebP picture.", { picture: "JPG, PNG or WebP" });
    image = { imageType: type, imageData: Buffer.from(bytes).toString("base64") };
  } else if (str(fd, "removePicture") === "yes") {
    image = { imageType: null, imageData: null };
  }

  const values = { eventId: ev?.id ?? null, title, body: body || null, showUntil, ...image };
  if (old) {
    const [saved] = await db.update(banners).set({ ...values, updatedAt: new Date() }).where(eq(banners.id, old.id)).returning({ id: banners.id });
    if (!saved) return fail("That banner is gone. Someone may have taken it down.");
  } else {
    await db.insert(banners).values({ ...values, branchId, createdById: me.id });
  }
  await logActivity(db, { branchId, actorUserId: me.id, action: old ? "banner.updated" : "banner.posted", entityType: ev ? "event" : "branch", entityId: ev?.id ?? branchId, summary: `${fullName(me)} ${old ? "changed" : "posted"} the banner "${title}"` });

  // Writing to everyone's bell stays with the SB ExCom, like any other announcement.
  let told = 0;
  if (!old && str(fd, "tell") === "yes" && canManageBranch(me, branchId)) {
    told = await notify(db, await branchUserIds(branchId), { branchId, kind: "announcement", title, body: body || null, path: ev ? `/events/${ev.id}` : "" }, me.id);
  }
  revalidatePath("/", "layout");
  if (old) return succeed("Banner saved.");
  return succeed(told ? `It's on everyone's Home. ${pluralize(told, "person was", "people were")} told under the bell.` : "It's on everyone's Home.");
}

export async function takeDownBanner(fd: FormData): Promise<ActionState> {
  const me = await getCurrentUser();
  if (!me) return fail(SIGNED_OUT);
  const db = await getDb();
  const [row] = await db.select({ id: banners.id, branchId: banners.branchId, eventId: banners.eventId, title: banners.title }).from(banners).where(eq(banners.id, idOf(fd, "bannerId"))).limit(1);
  if (!row) return succeed("That banner is already gone.");
  if (!(await mayEdit(db, me, row))) return fail("Only the people running this event can take its banner down.");
  await db.delete(banners).where(eq(banners.id, row.id));
  await logActivity(db, { branchId: row.branchId, actorUserId: me.id, action: "banner.removed", entityType: row.eventId ? "event" : "branch", entityId: row.eventId ?? row.branchId, summary: `${fullName(me)} took down the banner "${row.title}"` });
  revalidatePath("/", "layout");
  return succeed("Banner taken down.");
}
