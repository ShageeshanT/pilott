import "server-only";

export type OutgoingMail = { to: string; subject: string; text: string; html: string };

/**
 * How mail leaves the app, from the environment:
 * RESEND_API_KEY → Resend's HTTP API; SMTP_URL (e.g. smtps://user:app-password@smtp.gmail.com:465)
 * → any SMTP server; neither → nothing is sent and the message is written to the server log.
 */
export function mailTransport(): "resend" | "smtp" | "log" {
  if (process.env.RESEND_API_KEY) return "resend";
  if (process.env.SMTP_URL) return "smtp";
  return "log";
}

function sender() {
  return process.env.MAIL_FROM || "Pilott <no-reply@pilott.local>";
}

export async function sendMail(mail: OutgoingMail) {
  const how = mailTransport();

  if (how === "resend") {
    const res = await fetch("https://api.resend.com/emails", {
      method: "POST",
      headers: { Authorization: `Bearer ${process.env.RESEND_API_KEY}`, "Content-Type": "application/json" },
      body: JSON.stringify({ from: sender(), to: [mail.to], subject: mail.subject, text: mail.text, html: mail.html }),
      signal: AbortSignal.timeout(15_000),
    });
    if (!res.ok) throw new Error(`Resend answered ${res.status}: ${(await res.text()).slice(0, 300)}`);
    return;
  }

  if (how === "smtp") {
    const { createTransport } = await import("nodemailer");
    const transport = createTransport(process.env.SMTP_URL!);
    try {
      await transport.sendMail({ from: sender(), to: mail.to, subject: mail.subject, text: mail.text, html: mail.html });
    } finally {
      transport.close();
    }
    return;
  }

  console.info(`[mail] no mail transport configured (set SMTP_URL or RESEND_API_KEY). Would send to ${mail.to}: "${mail.subject}"`);
}
