import { NextResponse } from "next/server";
import mongoose from "mongoose";
import ContentPlan from "@/app/ContentPlan";
import { connectDB } from "@/lib/mongodb";
import { planMonthFromDate } from "@/lib/content-plan-csv";
import { getPatternBySlug } from "@/lib/pattern-library";

export const runtime = "nodejs";

type RowIn = {
  scheduledDate: string;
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
  patternSlug?: string;
  captionAngle?: string;
  callToAction?: string;
  notes?: string;
};

export async function POST(req: Request) {
  try {
    await connectDB();
    const body = (await req.json()) as {
      userId?: string;
      planMonth?: string;
      replace?: boolean;
      rows?: RowIn[];
    };

    const userId = body.userId?.trim();
    const planMonth = body.planMonth?.trim();
    const replace = Boolean(body.replace);
    const rows = body.rows;

    if (!userId || !mongoose.isValidObjectId(userId)) {
      return NextResponse.json({ error: "Valid userId is required" }, { status: 400 });
    }
    if (!planMonth || !/^\d{4}-\d{2}$/.test(planMonth)) {
      return NextResponse.json(
        { error: "planMonth (YYYY-MM) is required" },
        { status: 400 },
      );
    }
    if (!Array.isArray(rows) || rows.length === 0) {
      return NextResponse.json({ error: "rows array is required" }, { status: 400 });
    }

    const uid = new mongoose.Types.ObjectId(userId);
    const warnings: string[] = [];

    const docs: Record<string, unknown>[] = [];

    for (let i = 0; i < rows.length; i++) {
      const r = rows[i]!;
      const d = new Date(r.scheduledDate);
      if (Number.isNaN(d.getTime())) {
        return NextResponse.json(
          { error: `Row ${i + 1}: invalid scheduledDate` },
          { status: 400 },
        );
      }
      const rowMonth = planMonthFromDate(d);
      if (rowMonth !== planMonth) {
        return NextResponse.json(
          {
            error: `Row ${i + 1}: date falls in ${rowMonth}, expected ${planMonth}`,
          },
          { status: 400 },
        );
      }

      const slug =
        r.postTemplate?.trim() ||
        r.patternSlug?.trim() ||
        undefined;
      if (slug && !getPatternBySlug(slug)) {
        warnings.push(
          `Row ${i + 1}: post template "${slug}" is not in the pattern library (still saved)`,
        );
      }

      docs.push({
        user: uid,
        planMonth,
        scheduledDate: d,
        ...(r.week ? { week: r.week } : {}),
        ...(r.dayOfMonth != null ? { dayOfMonth: r.dayOfMonth } : {}),
        ...(r.dayName ? { dayName: r.dayName } : {}),
        ...(r.postNumber ? { postNumber: r.postNumber } : {}),
        ...(r.postFormat ? { postFormat: r.postFormat } : {}),
        ...(r.platforms ? { platforms: r.platforms } : {}),
        ...(r.platform ? { platform: r.platform } : {}),
        ...(r.topic ? { topic: r.topic } : {}),
        ...(r.hookConcept ? { hookConcept: r.hookConcept } : {}),
        ...(slug ? { postTemplate: slug, patternSlug: slug } : {}),
        ...(r.captionAngle ? { captionAngle: r.captionAngle } : {}),
        ...(r.callToAction ? { callToAction: r.callToAction } : {}),
        ...(r.notes ? { notes: r.notes } : {}),
      });
    }

    if (replace) {
      await ContentPlan.deleteMany({ user: uid, planMonth });
    }

    await ContentPlan.insertMany(docs);

    return NextResponse.json({
      created: docs.length,
      warnings,
    });
  } catch (e) {
    console.error(e);
    return NextResponse.json(
      { error: e instanceof Error ? e.message : "Server error" },
      { status: 500 },
    );
  }
}
