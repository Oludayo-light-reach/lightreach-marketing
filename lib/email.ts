import nodemailer from "nodemailer";

export type SendEmailResult =
  | { ok: true; messageId?: string }
  | { ok: false; error: string };

let cached: nodemailer.Transporter | undefined;

function getTransporter(): nodemailer.Transporter | null {
  if (cached) return cached;
  const host = process.env.SMTP_HOST?.trim();
  if (!host) return null;

  const port = Number(process.env.SMTP_PORT || "587");
  const secure = process.env.SMTP_SECURE === "true";
  const user = process.env.SMTP_USER?.trim();
  const pass = process.env.SMTP_PASS?.trim();

  cached = nodemailer.createTransport({
    host,
    port,
    secure,
    ...(user
      ? {
          auth: {
            user,
            pass: pass ?? "",
          },
        }
      : {}),
  });

  return cached;
}

/**
 * Sends email via SMTP (nodemailer).
 * Set SMTP_HOST, SMTP_PORT, EMAIL_FROM; optional SMTP_USER, SMTP_PASS, SMTP_SECURE.
 */
export async function sendEmail(params: {
  to: string;
  subject: string;
  html: string;
  text?: string;
}): Promise<SendEmailResult> {
  const from = process.env.EMAIL_FROM?.trim();
  if (!from) {
    console.warn("[email] EMAIL_FROM is not set; email not sent.");
    return { ok: false, error: "missing_email_from" };
  }

  const tx = getTransporter();
  if (!tx) {
    console.warn(
      "[email] SMTP_HOST is not set; email not sent (configure SMTP in .env).",
    );
    return { ok: false, error: "missing_smtp_host" };
  }

  try {
    const info = await tx.sendMail({
      from,
      to: params.to,
      subject: params.subject,
      html: params.html,
      ...(params.text ? { text: params.text } : {}),
    });
    return { ok: true, messageId: info.messageId };
  } catch (e) {
    const msg = e instanceof Error ? e.message : String(e);
    console.error("[email] sendMail failed:", msg);
    return { ok: false, error: msg };
  }
}
