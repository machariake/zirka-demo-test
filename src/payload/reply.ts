import type { Endpoint } from "payload";
import { escapeHtml, mailSetup } from "./mailer";

const US_TZ = "America/New_York";

/**
 * POST /api/submissions/:id/reply  and  POST /api/quotes/:id/reply
 *
 * Lets signed-in staff send a branded reply straight from an Enquiry or Quote
 * record, automatically logging the message into internal Notes and advancing
 * a "new" lead to "contacted".
 */
export const leadReplyEndpoint = (collection: "submissions" | "quotes"): Endpoint => ({
  path: "/:id/reply",
  method: "post",
  handler: async (req) => {
    const user = req.user as { role?: string; name?: string | null; email?: string | null } | null;
    if (!user || !["superadmin", "admin", "worker"].includes(user.role ?? "")) {
      return Response.json({ message: "Staff sign-in required to send replies." }, { status: 403 });
    }

    const id = req.routeParams?.id;
    if (!id) {
      return Response.json({ message: "Lead ID is missing." }, { status: 400 });
    }

    let body: { subject?: unknown; message?: unknown } = {};
    try {
      body = (await req.json?.()) ?? {};
    } catch {
      return Response.json({ message: "Invalid request body." }, { status: 400 });
    }

    const subject = String(body.subject ?? "").trim().slice(0, 200);
    const message = String(body.message ?? "").trim().slice(0, 8000);

    if (!subject) {
      return Response.json({ message: "Please add an email subject." }, { status: 400 });
    }
    if (!message) {
      return Response.json({ message: "Please write a reply message first." }, { status: 400 });
    }

    let doc: { id: string | number; name?: string | null; email?: string | null; status?: string | null; notes?: string | null };
    try {
      doc = (await req.payload.findByID({
        collection,
        id: String(id),
        depth: 0,
      })) as typeof doc;
    } catch {
      return Response.json({ message: "Lead not found." }, { status: 404 });
    }

    const to = doc.email?.trim();
    if (!to) {
      return Response.json({ message: "This lead has no email address on file." }, { status: 400 });
    }

    const mail = await mailSetup(req.payload);
    if (!mail.adminSmtp && !process.env.SMTP_HOST) {
      return Response.json(
        {
          message:
            "Outgoing email server isn't configured yet. Set up SMTP under Setup → Features → Emails, or use Open in Email App / WhatsApp.",
        },
        { status: 400 }
      );
    }

    const paragraphs = message
      .split(/\r?\n\r?\n+/)
      .map((p) => `<p style="margin:0 0 14px">${escapeHtml(p).replace(/\r?\n/g, "<br/>")}</p>`)
      .join("");

    const copyInbox =
      mail.replyToInbox && mail.replyToInbox.toLowerCase() !== to.toLowerCase()
        ? mail.replyToInbox
        : undefined;

    try {
      await mail.send({
        to,
        subject,
        replyTo: mail.replyToInbox ?? undefined,
        bcc: copyInbox,
        html: `
          <div style="font-family:Arial,sans-serif;font-size:15px;line-height:1.6;color:#0e2a20;max-width:580px">
            ${paragraphs}
            <hr style="border:0;border-top:1px solid #e5e0d5;margin:22px 0 14px" />
            <p style="margin:0;font-size:13px;color:#5f6b64">
              Zirka Digital Solutions &mdash; Atlanta, GA<br/>
              <a href="https://zirkadigitalsolutions.com" style="color:#9c5c33;text-decoration:none">zirkadigitalsolutions.com</a>
            </p>
          </div>`,
      });
    } catch (err) {
      const reason = err instanceof Error ? err.message : String(err);
      req.payload.logger.error({ err, collection, id }, "Direct lead reply failed");
      return Response.json({ message: `Could not send email: ${reason}` }, { status: 502 });
    }

    const stamp = new Date().toLocaleString("en-US", {
      month: "short",
      day: "numeric",
      year: "numeric",
      hour: "numeric",
      minute: "2-digit",
      timeZone: US_TZ,
    });
    const sender = user.name?.trim() || user.email?.trim() || "Staff";
    const logEntry = `[${stamp} ET — Email sent by ${sender}]\nSubject: ${subject}\n${message}`;
    const nextNotes = doc.notes?.trim() ? `${logEntry}\n\n---\n\n${doc.notes.trim()}` : logEntry;
    const nextStatus = doc.status === "new" ? "contacted" : doc.status || "contacted";

    try {
      await req.payload.update({
        collection,
        id: doc.id,
        data: {
          notes: nextNotes,
          status: nextStatus as never,
        },
        overrideAccess: true,
      });
    } catch (err) {
      req.payload.logger.error({ err, collection, id }, "Email sent but could not update notes/stage");
    }

    const copyNote = copyInbox ? ` (copy BCC'd to ${copyInbox})` : "";
    return Response.json({
      ok: true,
      status: nextStatus,
      notes: nextNotes,
      bccInbox: copyInbox ?? null,
      message:
        doc.status === "new"
          ? `Sent to ${to}${copyNote}, logged to Activity, and stage updated to Contacted.`
          : `Sent to ${to}${copyNote} and logged to Activity.`,
    });
  },
});
