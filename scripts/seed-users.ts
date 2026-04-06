/**
 * Upserts users from a full admin API snapshot (ids, profile fields, followers, timestamps).
 *
 * `contentCount` is kept in the snapshot below for parity with GET /api/users but is **not**
 * written to MongoDB — it is computed from Content at read time.
 *
 * Usage (from repo root):
 *   MONGODB_URI="mongodb+srv://..." npx tsx scripts/seed-users.ts
 *
 * If `.env` exists and `MONGODB_URI` is unset, KEY=value lines are loaded from it.
 */

import { existsSync, readFileSync } from "fs";
import mongoose from "mongoose";
import { resolve } from "path";

import type { UserFollowerPlatform } from "../lib/platforms";
import User from "../app/User";
import { connectDB } from "../lib/mongodb";

function loadEnvLocalIfNeeded(): void {
  if (process.env.MONGODB_URI) return;
  const p = resolve(process.cwd(), ".env");
  if (!existsSync(p)) return;
  const raw = readFileSync(p, "utf8");
  for (const line of raw.split("\n")) {
    const trimmed = line.trim();
    if (!trimmed || trimmed.startsWith("#")) continue;
    const eq = trimmed.indexOf("=");
    if (eq <= 0) continue;
    const key = trimmed.slice(0, eq).trim();
    let val = trimmed.slice(eq + 1).trim();
    if (
      (val.startsWith('"') && val.endsWith('"')) ||
      (val.startsWith("'") && val.endsWith("'"))
    ) {
      val = val.slice(1, -1);
    }
    if (process.env[key] == null) process.env[key] = val;
  }
}

type SeedFollower = {
  platform: UserFollowerPlatform;
  count: number;
  /** ISO 8601 */
  lastUpdated: string;
};

type SeedUser = {
  id: string;
  name: string;
  email: string;
  avatar?: string;
  /** Mirrors API; not stored on User — informational only. */
  contentCount: number;
  /** ISO 8601 */
  createdAt: string;
  /** ISO 8601 */
  updatedAt: string;
  followers: SeedFollower[];
};

const USERS: SeedUser[] = [
  {
    id: "69c69a9d2908f5cfb4b29dd0",
    name: "Juan Carlos Bayocot",
    email: "bayocotjc@lightreach.io",
    contentCount: 11,
    createdAt: "2026-03-27T14:56:29.673Z",
    updatedAt: "2026-04-01T05:14:06.709Z",
    followers: [
      {
        platform: "TikTok",
        count: 141,
        lastUpdated: "2026-04-01T05:14:06.708Z",
      },
    ],
  },
  {
    id: "69c69aed2908f5cfb4b29dd6",
    name: "Carl De Jesus",
    email: "carl@lightreach.io",
    contentCount: 5,
    createdAt: "2026-03-27T14:57:49.605Z",
    updatedAt: "2026-04-01T03:47:06.180Z",
    followers: [
      {
        platform: "TikTok",
        count: 7,
        lastUpdated: "2026-04-01T03:47:06.179Z",
      },
    ],
  },
  {
    id: "69c550a9dddcb052534d7750",
    name: "Jonathan",
    email: "jonathankt@lightreach.com",
    contentCount: 5,
    createdAt: "2026-03-26T15:28:41.708Z",
    updatedAt: "2026-03-31T16:38:25.513Z",
    followers: [
      {
        platform: "LinkedIn",
        count: 1798,
        lastUpdated: "2026-03-31T16:38:25.513Z",
      },
    ],
  },
  {
    id: "69c69a6e2908f5cfb4b29dcd",
    name: "Anthony Maagma",
    email: "anthony@lightreach.io",
    contentCount: 4,
    createdAt: "2026-03-27T14:55:42.039Z",
    updatedAt: "2026-03-31T16:35:09.786Z",
    followers: [
      {
        platform: "X",
        count: 1,
        lastUpdated: "2026-03-31T16:35:09.786Z",
      },
    ],
  },
  {
    id: "69c7054cad219c3ff8dae97b",
    name: "Matthew",
    email: "matthew@lightreach.io",
    contentCount: 11,
    createdAt: "2026-03-27T22:31:40.661Z",
    updatedAt: "2026-03-31T16:34:59.537Z",
    followers: [
      {
        platform: "X",
        count: 22,
        lastUpdated: "2026-03-31T16:34:59.537Z",
      },
    ],
  },
  {
    id: "69c50235d4deba65a8c66160",
    name: "Elijah",
    email: "oludayo@lightreach.io",
    avatar:
      "https://drive.google.com/file/d/1TTTkVQs0BXDfnG4J75wvDrkxBd745zh1/view?usp=sharing",
    contentCount: 7,
    createdAt: "2026-03-26T09:53:57.571Z",
    updatedAt: "2026-03-26T15:27:06.601Z",
    followers: [
      {
        platform: "TikTok",
        count: 1192,
        lastUpdated: "2026-03-26T15:27:06.600Z",
      },
      {
        platform: "Instagram",
        count: 63,
        lastUpdated: "2026-03-26T14:57:01.764Z",
      },
      {
        platform: "X",
        count: 1,
        lastUpdated: "2026-03-26T15:23:42.898Z",
      },
    ],
  },
];

function toFollowerDocs(rows: SeedFollower[]) {
  return rows.map((f) => ({
    platform: f.platform,
    count: f.count,
    lastUpdated: new Date(f.lastUpdated),
  }));
}

async function main(): Promise<void> {
  loadEnvLocalIfNeeded();

  if (!process.env.MONGODB_URI) {
    console.error("MONGODB_URI is required (env or .env).");
    process.exit(1);
  }

  await connectDB();

  for (const row of USERS) {
    const _id = new mongoose.Types.ObjectId(row.id);
    const $set: Record<string, unknown> = {
      name: row.name.trim(),
      email: row.email.trim().toLowerCase(),
      followers: toFollowerDocs(row.followers),
      createdAt: new Date(row.createdAt),
      updatedAt: new Date(row.updatedAt),
    };
    if (row.avatar?.trim()) {
      $set.avatar = row.avatar.trim();
    }

    const doc = await User.findOneAndUpdate(
      { _id },
      { $set },
      {
        upsert: true,
        new: true,
        setDefaultsOnInsert: true,
        timestamps: false,
      },
    );

    console.log(
      `Upserted User _id=${doc?._id?.toString()} email=${doc?.email} (snapshot contentCount=${row.contentCount}, not stored)`,
    );
  }

  await mongoose.disconnect();
  console.log("Done.");
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
