import ContentPlan from "@/app/ContentPlan";
import User from "@/app/User";
import { connectDB } from "@/lib/mongodb";
import { planPatternSlug } from "@/lib/content-plan-csv";
import { getPatternBySlug } from "@/lib/pattern-library";
import { sendEmail } from "@/lib/email";

function utcDayBounds(y: number, monthIndex: number, day: number) {
  const start = new Date(Date.UTC(y, monthIndex, day, 0, 0, 0, 0));
  const end = new Date(Date.UTC(y, monthIndex, day, 23, 59, 59, 999));
  return { start, end };
}

function escapeHtml(s: string): string {
  return s
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

type PlanLean = {
  _id: unknown;
  platform?: string;
  patternSlug?: string;
  postTemplate?: string;
  notes?: string;
  platforms?: string;
  topic?: string;
  hookConcept?: string;
  postFormat?: string;
  captionAngle?: string;
  callToAction?: string;
  week?: string;
  dayName?: string;
  postNumber?: string;
};

function formatPlanBlockHtml(p: PlanLean): string {
  const slug = planPatternSlug({
    postTemplate: p.postTemplate,
    patternSlug: p.patternSlug,
  });
  const pat = slug ? getPatternBySlug(slug) : undefined;
  const patternCell = pat
    ? `${escapeHtml(pat.name)} (${escapeHtml(slug!)})`
    : slug
      ? escapeHtml(slug)
      : "—";

  const rows: [string, string][] = [
    ["Week", escapeHtml(p.week ?? "—")],
    ["Day name", escapeHtml(p.dayName ?? "—")],
    ["Post #", escapeHtml(p.postNumber ?? "—")],
    ["Format", escapeHtml(p.postFormat ?? "—")],
    ["Platforms", escapeHtml(p.platforms ?? p.platform ?? "—")],
    ["Topic", escapeHtml(p.topic ?? p.notes ?? "—")],
    ["Hook / concept", escapeHtml(p.hookConcept ?? "—")],
    ["Post template (pattern)", patternCell],
    ["Caption angle", escapeHtml(p.captionAngle ?? "—")],
    ["Call to action", escapeHtml(p.callToAction ?? "—")],
  ];

  const table = `
<table style="border-collapse:collapse;margin:0 0 12px;font-size:13px;max-width:560px;">
${rows
  .map(
    ([k, v]) =>
      `<tr><td style="padding:4px 8px;border:1px solid #e5e5e5;background:#fafafa;font-weight:600;white-space:nowrap;">${escapeHtml(k)}</td><td style="padding:4px 8px;border:1px solid #e5e5e5;">${v}</td></tr>`,
  )
  .join("")}
</table>`;
  return table;
}

function formatPlanBlockText(p: PlanLean): string {
  const slug = planPatternSlug({
    postTemplate: p.postTemplate,
    patternSlug: p.patternSlug,
  });
  const pat = slug ? getPatternBySlug(slug) : undefined;
  const lines = [
    `Week: ${p.week ?? "—"}`,
    `Day: ${p.dayName ?? "—"}`,
    `Post #: ${p.postNumber ?? "—"}`,
    `Format: ${p.postFormat ?? "—"}`,
    `Platforms: ${p.platforms ?? p.platform ?? "—"}`,
    `Topic: ${p.topic ?? p.notes ?? "—"}`,
    `Hook / concept: ${p.hookConcept ?? "—"}`,
    `Post template: ${pat ? pat.name : "—"}${slug ? ` (${slug})` : ""}`,
    `Caption angle: ${p.captionAngle ?? "—"}`,
    `Call to action: ${p.callToAction ?? "—"}`,
  ];
  return lines.join("\n");
}

export async function runContentPlanReminders(): Promise<{
  usersEmailed: number;
  skipped: number;
  errors: string[];
}> {
  await connectDB();

  const now = new Date();
  const { start: todayStart, end: todayEnd } = utcDayBounds(
    now.getUTCFullYear(),
    now.getUTCMonth(),
    now.getUTCDate(),
  );

  const tomorrow = new Date(now);
  tomorrow.setUTCDate(tomorrow.getUTCDate() + 1);
  const { start: tomStart, end: tomEnd } = utcDayBounds(
    tomorrow.getUTCFullYear(),
    tomorrow.getUTCMonth(),
    tomorrow.getUTCDate(),
  );

  const todayPlans = await ContentPlan.find({
    scheduledDate: { $gte: todayStart, $lte: todayEnd },
    $or: [{ reminderSentAt: { $exists: false } }, { reminderSentAt: null }],
  }).lean();

  const tomorrowPlans = await ContentPlan.find({
    scheduledDate: { $gte: tomStart, $lte: tomEnd },
  }).lean();

  const tomorrowByUser = new Map<string, typeof tomorrowPlans>();
  for (const p of tomorrowPlans) {
    const uid = String(p.user);
    const list = tomorrowByUser.get(uid) ?? [];
    list.push(p);
    tomorrowByUser.set(uid, list);
  }

  const byUser = new Map<string, typeof todayPlans>();
  for (const p of todayPlans) {
    const uid = String(p.user);
    const list = byUser.get(uid) ?? [];
    list.push(p);
    byUser.set(uid, list);
  }

  let usersEmailed = 0;
  let skipped = 0;
  const errors: string[] = [];

  for (const [userId, plans] of byUser) {
    const user = await User.findById(userId).select("email name").lean();
    if (!user?.email) {
      skipped += 1;
      continue;
    }

    const todayLabel = todayStart.toLocaleDateString("en-US", {
      timeZone: "UTC",
      month: "long",
      day: "numeric",
      year: "numeric",
    });
    const tomorrowLabel = tomStart.toLocaleDateString("en-US", {
      timeZone: "UTC",
      month: "long",
      day: "numeric",
      year: "numeric",
    });

    const todayHtml = plans
      .map((p) => formatPlanBlockHtml(p as PlanLean))
      .join("");
    const tom = tomorrowByUser.get(userId) ?? [];
    const tomorrowHtml =
      tom.length > 0
        ? tom.map((p) => formatPlanBlockHtml(p as PlanLean)).join("")
        : "<p style='margin:0 0 12px;color:#666;'>Nothing scheduled in your content planner for tomorrow.</p>";

    const todayText = plans
      .map((p) => formatPlanBlockText(p as PlanLean))
      .join("\n\n—\n\n");
    const tomorrowText =
      tom.length > 0
        ? tom.map((p) => formatPlanBlockText(p as PlanLean)).join("\n\n—\n\n")
        : "Nothing scheduled for tomorrow.";

    const html = `
<p>Hi ${escapeHtml(user.name || "there")},</p>
<p>According to your <strong>content planner</strong>, here is what to ship <strong>today</strong> and what is lined up for <strong>tomorrow</strong> (pattern library fields included).</p>
<h3 style="margin:20px 0 8px;font-size:15px;">Today — ${escapeHtml(todayLabel)}</h3>
${todayHtml}
<h3 style="margin:20px 0 8px;font-size:15px;">Tomorrow — ${escapeHtml(tomorrowLabel)}</h3>
${tomorrowHtml}
<p style="margin-top:16px;font-size:13px;color:#555;">Use <strong>Pattern library</strong> in admin for hooks and structures. Core thesis: decision → execution gap, not a tools gap.</p>
<p style="margin-top:12px;font-size:12px;color:#888;">— Light Reach</p>
`.trim();

    const text = [
      `Hi ${user.name || "there"},`,
      "",
      `TODAY (${todayLabel})`,
      "",
      todayText,
      "",
      `TOMORROW (${tomorrowLabel})`,
      "",
      tomorrowText,
    ].join("\n");

    const result = await sendEmail({
      to: user.email,
      subject: `Content planner: today & tomorrow (${todayLabel})`,
      html,
      text,
    });

    if (!result.ok) {
      errors.push(`${user.email}: ${result.error}`);
      continue;
    }

    await ContentPlan.updateMany(
      {
        _id: { $in: plans.map((p) => p._id) },
      },
      { $set: { reminderSentAt: new Date() } },
    );

    usersEmailed += 1;
  }

  return { usersEmailed, skipped, errors };
}
