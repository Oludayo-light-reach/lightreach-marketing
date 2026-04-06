import { NextResponse } from "next/server";
import mongoose from "mongoose";
import ContentPlan from "@/app/ContentPlan";
import { connectDB } from "@/lib/mongodb";

export const runtime = "nodejs";

function planMonthRegex(m: string) {
  return /^\d{4}-\d{2}$/.test(m);
}

function serialize(doc: Record<string, unknown>) {
  return {
    id: String(doc._id),
    userId: String(doc.user),
    planMonth: doc.planMonth,
    scheduledDate:
      doc.scheduledDate instanceof Date
        ? doc.scheduledDate.toISOString()
        : String(doc.scheduledDate),
    week: doc.week ?? undefined,
    dayOfMonth: doc.dayOfMonth ?? undefined,
    dayName: doc.dayName ?? undefined,
    postNumber: doc.postNumber ?? undefined,
    postFormat: doc.postFormat ?? undefined,
    platforms: doc.platforms ?? undefined,
    platform: doc.platform ?? undefined,
    topic: doc.topic ?? undefined,
    hookConcept: doc.hookConcept ?? undefined,
    postTemplate: doc.postTemplate ?? undefined,
    patternSlug: doc.patternSlug ?? undefined,
    captionAngle: doc.captionAngle ?? undefined,
    callToAction: doc.callToAction ?? undefined,
    notes: doc.notes ?? undefined,
    reminderSentAt:
      doc.reminderSentAt instanceof Date
        ? doc.reminderSentAt.toISOString()
        : doc.reminderSentAt
          ? String(doc.reminderSentAt)
          : null,
  };
}

export async function GET(req: Request) {
  try {
    await connectDB();
    const { searchParams } = new URL(req.url);
    const userId = searchParams.get("userId")?.trim();
    const month = searchParams.get("month")?.trim();

    if (!userId || !mongoose.isValidObjectId(userId)) {
      return NextResponse.json({ error: "Valid userId is required" }, { status: 400 });
    }
    if (!month || !planMonthRegex(month)) {
      return NextResponse.json(
        { error: "month query (YYYY-MM) is required" },
        { status: 400 },
      );
    }

    const items = await ContentPlan.find({
      user: new mongoose.Types.ObjectId(userId),
      planMonth: month,
    })
      .sort({ scheduledDate: 1, postNumber: 1 })
      .lean();

    return NextResponse.json({
      contentPlans: items.map((doc) =>
        serialize(doc as unknown as Record<string, unknown>),
      ),
    });
  } catch (e) {
    console.error(e);
    return NextResponse.json(
      { error: e instanceof Error ? e.message : "Server error" },
      { status: 500 },
    );
  }
}

export async function DELETE(req: Request) {
  try {
    await connectDB();
    const { searchParams } = new URL(req.url);
    const userId = searchParams.get("userId")?.trim();
    const month = searchParams.get("month")?.trim();

    if (!userId || !mongoose.isValidObjectId(userId)) {
      return NextResponse.json({ error: "Valid userId is required" }, { status: 400 });
    }
    if (!month || !planMonthRegex(month)) {
      return NextResponse.json(
        { error: "month query (YYYY-MM) is required" },
        { status: 400 },
      );
    }

    const res = await ContentPlan.deleteMany({
      user: new mongoose.Types.ObjectId(userId),
      planMonth: month,
    });

    return NextResponse.json({ deleted: res.deletedCount });
  } catch (e) {
    console.error(e);
    return NextResponse.json(
      { error: e instanceof Error ? e.message : "Server error" },
      { status: 500 },
    );
  }
}
