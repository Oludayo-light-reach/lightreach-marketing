import mongoose, { Document, Schema, Types } from "mongoose";

/** Spreadsheet-aligned content plan row (see content planner CSV template). */
export interface IContentPlan extends Document {
  user: Types.ObjectId;
  planMonth: string;
  scheduledDate: Date;

  week?: string;
  /** Day of month from spreadsheet "Day" column (1–31). */
  dayOfMonth?: number;
  dayName?: string;
  postNumber?: string;
  /** Format column (e.g. demo, workflow_breakdown). */
  postFormat?: string;
  /** Full "Platforms" cell (may list several). */
  platforms?: string;
  /** First platform for quick filters / legacy. */
  platform?: string;
  topic?: string;
  hookConcept?: string;
  /** Pattern library slug (Post Template column). */
  postTemplate?: string;
  /** @deprecated use postTemplate — kept for older imports */
  patternSlug?: string;
  captionAngle?: string;
  callToAction?: string;
  /** @deprecated merged into topic/hook — kept for older imports */
  notes?: string;

  reminderSentAt?: Date;
  createdAt: Date;
  updatedAt: Date;
}

const ContentPlanSchema = new Schema<IContentPlan>(
  {
    user: { type: Schema.Types.ObjectId, ref: "User", required: true },
    planMonth: {
      type: String,
      required: true,
      match: /^\d{4}-\d{2}$/,
    },
    scheduledDate: { type: Date, required: true },
    week: { type: String, trim: true },
    dayOfMonth: { type: Number, min: 1, max: 31 },
    dayName: { type: String, trim: true },
    postNumber: { type: String, trim: true },
    postFormat: { type: String, trim: true },
    platforms: { type: String, trim: true },
    platform: { type: String, trim: true },
    topic: { type: String, trim: true },
    hookConcept: { type: String, trim: true },
    postTemplate: { type: String, trim: true },
    patternSlug: { type: String, trim: true },
    captionAngle: { type: String, trim: true },
    callToAction: { type: String, trim: true },
    notes: { type: String, trim: true },
    reminderSentAt: { type: Date },
  },
  { timestamps: true },
);

ContentPlanSchema.index({ user: 1, planMonth: 1 });
ContentPlanSchema.index({ user: 1, scheduledDate: 1 });
ContentPlanSchema.index({ scheduledDate: 1, reminderSentAt: 1 });

const ContentPlanModel =
  (mongoose.models.ContentPlan as mongoose.Model<IContentPlan> | undefined) ||
  mongoose.model<IContentPlan>("ContentPlan", ContentPlanSchema);

export default ContentPlanModel;
