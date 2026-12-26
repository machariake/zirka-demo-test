import type { Endpoint } from "payload";
import { revalidatePath } from "next/cache";

/**
 * POST /api/revalidate-site — lets an authenticated admin or superadmin
 * flush Next.js ISR cache immediately after editing content or settings.
 */
export const revalidateSiteEndpoint: Endpoint = {
  path: "/revalidate-site",
  method: "post",
  handler: async (req) => {
    const role = (req.user as { role?: string } | null)?.role;
    if (role !== "admin" && role !== "superadmin") {
      return Response.json({ message: "Admin access required." }, { status: 403 });
    }
    try {
      revalidatePath("/", "layout");
      revalidatePath("/site-status");
      return Response.json({
        ok: true,
        revalidatedAt: new Date().toISOString(),
        message: "Live website cache refreshed.",
      });
    } catch (err) {
      req.payload.logger.error({ err }, "Manual cache revalidation failed");
      return Response.json({ message: "Could not refresh site cache." }, { status: 500 });
    }
  },
};
