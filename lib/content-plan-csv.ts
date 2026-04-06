import { normalizeCsvHeader } from "@/lib/content-csv";

/** Canonical template headers (order matches typical spreadsheet export). */
export const CONTENT_PLAN_CSV_HEADERS = [
  "date",
  "week",
  "day",
  "day_name",
  "post_number",
  "format",
  "platforms",
  "topic",
  "hook_concept",
  "post_template",
  "caption_angle",
  "call_to_action",
] as const;

function findValue(
  row: Record<string, string>,
  ...aliases: string[]
): string | undefined {
  const keys = Object.keys(row);
  for (const alias of aliases) {
    const target = normalizeCsvHeader(alias);
    const k = keys.find((key) => normalizeCsvHeader(key) === target);
    if (k != null) {
      const v = row[k];
      if (v != null && String(v).trim() !== "") return String(v).trim();
    }
  }
  return undefined;
}

export function parsePlanDate(raw: string): Date | null {
  const s = raw.trim();
  if (!s) return null;

  const iso = /^(\d{4})-(\d{2})-(\d{2})/.exec(s);
  if (iso) {
    const y = Number(iso[1]);
    const m = Number(iso[2]);
    const d = Number(iso[3]);
    if (y && m && d) return utcNoon(y, m, d);
  }

  const slash = /^(\d{1,2})\/(\d{1,2})\/(\d{4})$/.exec(s);
  if (slash) {
    const a = Number(slash[1]);
    const b = Number(slash[2]);
    const y = Number(slash[3]);
    if (a && b && y) {
      if (a > 12) return utcNoon(y, b, a);
      return utcNoon(y, a, b);
    }
  }

  const n = Number(s);
  if (Number.isFinite(n) && n > 30000 && n < 60000) {
    const excelEpoch = new Date(Date.UTC(1899, 11, 30));
    const ms = excelEpoch.getTime() + n * 86400000;
    const dt = new Date(ms);
    return utcNoon(dt.getUTCFullYear(), dt.getUTCMonth() + 1, dt.getUTCDate());
  }

  const tryDate = new Date(s);
  if (!Number.isNaN(tryDate.getTime())) {
    return utcNoon(
      tryDate.getFullYear(),
      tryDate.getMonth() + 1,
      tryDate.getDate(),
    );
  }

  return null;
}

function utcNoon(y: number, month: number, day: number): Date {
  return new Date(Date.UTC(y, month - 1, day, 12, 0, 0));
}

export function planMonthFromDate(d: Date): string {
  const y = d.getUTCFullYear();
  const m = d.getUTCMonth() + 1;
  return `${y}-${String(m).padStart(2, "0")}`;
}

function dateFromPlanMonthAndDay(
  planMonth: string,
  dayStr: string,
): Date | null {
  const m = /^(\d{4})-(\d{2})$/.exec(planMonth);
  if (!m) return null;
  const y = Number(m[1]);
  const mo = Number(m[2]);
  const d = parseInt(dayStr, 10);
  if (!y || !mo || !Number.isFinite(d) || d < 1 || d > 31) return null;
  const last = new Date(Date.UTC(y, mo, 0)).getUTCDate();
  if (d > last) return null;
  return utcNoon(y, mo, d);
}

export type ContentPlanRowInput = {
  scheduledDate: Date;
  planMonth: string;
  week?: string;
  dayOfMonth?: number;
  dayName?: string;
  postNumber?: string;
  postFormat?: string;
  platforms?: string;
  platform?: string;
  topic?: string;
  hookConcept?: string;
  postTemplate?: string;
  captionAngle?: string;
  callToAction?: string;
  /** Extra notes when both topic and notes columns exist. */
  notes?: string;
};

/**
 * Parse one CSV row. Pass `contextPlanMonth` (YYYY-MM) when the sheet uses
 * "Day" as day-of-month without a full date column.
 */
export function csvRowToContentPlanRow(
  row: Record<string, string>,
  contextPlanMonth: string,
): ContentPlanRowInput | { error: string } {
  const dateRaw = findValue(
    row,
    "date",
    "scheduled_date",
    "scheduled date",
    "post_date",
  );

  const dayOnly = findValue(row, "day", "day_of_month", "day of month");

  let scheduledDate: Date | null = null;
  if (dateRaw) {
    scheduledDate = parsePlanDate(dateRaw);
  } else if (dayOnly && /^\d{1,2}$/.test(dayOnly.trim())) {
    scheduledDate = dateFromPlanMonthAndDay(contextPlanMonth, dayOnly.trim());
  }

  if (!scheduledDate) {
    return {
      error:
        "Missing or invalid date: add a Date column (yyyy-mm-dd) or a Day column (1–31) for the selected month",
    };
  }

  const planMonth = planMonthFromDate(scheduledDate);
  if (planMonth !== contextPlanMonth) {
    return {
      error: `Row date falls in ${planMonth}; selected import month is ${contextPlanMonth}`,
    };
  }

  const week = findValue(row, "week", "wk");
  const dayName = findValue(row, "day_name", "day name", "weekday");
  const postNumber = findValue(
    row,
    "post_number",
    "post #",
    "post#",
    "post num",
    "post_num",
  );
  const postFormat = findValue(
    row,
    "format",
    "post_format",
    "content_format",
  );
  const platforms = findValue(
    row,
    "platforms",
    "platform",
    "channel",
    "channels",
  );

  const firstPlatform = platforms
    ? platforms.split(/[,|]/)[0]?.trim()
    : undefined;

  const topicCol = findValue(row, "topic", "subject", "theme");
  const notesCol = findValue(row, "notes", "memo", "idea");
  const topic = topicCol || notesCol;
  const notes = topicCol && notesCol ? notesCol : undefined;
  const hookConcept = findValue(
    row,
    "hook_concept",
    "hook / concept",
    "hook concept",
    "hook",
    "concept",
  );
  const postTemplate = findValue(
    row,
    "post_template",
    "post template",
    "pattern_slug",
    "pattern slug",
    "pattern",
  );
  const captionAngle = findValue(
    row,
    "caption_angle",
    "caption angle",
    "angle",
  );
  const callToAction = findValue(
    row,
    "call_to_action",
    "call to action",
    "cta",
  );
  const dom = scheduledDate.getUTCDate();

  return {
    scheduledDate,
    planMonth,
    ...(week ? { week } : {}),
    dayOfMonth: dom,
    ...(dayName ? { dayName } : {}),
    ...(postNumber ? { postNumber } : {}),
    ...(postFormat ? { postFormat } : {}),
    ...(platforms ? { platforms, platform: firstPlatform } : {}),
    ...(topic ? { topic } : {}),
    ...(notes ? { notes } : {}),
    ...(hookConcept ? { hookConcept } : {}),
    ...(postTemplate ? { postTemplate } : {}),
    ...(captionAngle ? { captionAngle } : {}),
    ...(callToAction ? { callToAction } : {}),
  };
}

/** Pattern slug for library lookup (new postTemplate or legacy patternSlug). */
export function planPatternSlug(p: {
  postTemplate?: string;
  patternSlug?: string;
}): string | undefined {
  const s = (p.postTemplate || p.patternSlug)?.trim();
  return s || undefined;
}
