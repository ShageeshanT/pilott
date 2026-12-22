import { eq } from "drizzle-orm";
import { getDb } from "@/db/client";
import { banners } from "@/db/schema";
import { getCurrentUser } from "@/lib/auth";
import { isUuid } from "@/lib/ids";
import { isInBranch } from "@/lib/permissions";

/** The poster on a banner, for people in the branch. The address changes with every edit, so a browser may keep it. */
export async function GET(_request: Request, ctx: RouteContext<"/api/banner/[bannerId]">) {
  const { bannerId } = await ctx.params;
  const me = await getCurrentUser();
  if (!me || !isUuid(bannerId)) return new Response("Not found", { status: 404 });
  const db = await getDb();
  const [row] = await db.select({ branchId: banners.branchId, type: banners.imageType, data: banners.imageData }).from(banners).where(eq(banners.id, bannerId)).limit(1);
  if (!row?.type || !row.data || !isInBranch(me, row.branchId)) return new Response("Not found", { status: 404 });
  return new Response(new Uint8Array(Buffer.from(row.data, "base64")), {
    headers: {
      "Content-Type": row.type,
      "Cache-Control": "private, max-age=31536000, immutable",
      "X-Content-Type-Options": "nosniff",
    },
  });
}
