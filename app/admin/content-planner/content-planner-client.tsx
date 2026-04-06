"use client";

import {
  CONTENT_PLAN_CSV_HEADERS,
  csvRowToContentPlanRow,
  planPatternSlug,
} from "@/lib/content-plan-csv";
import { parseExcelBufferToRows } from "@/lib/excel-to-plan-rows";
import { getPatternBySlug } from "@/lib/pattern-library";
import { PLATFORMS } from "@/lib/platforms";
import Link from "next/link";
import Papa from "papaparse";
import { useCallback, useEffect, useState } from "react";
import { toast } from "sonner";

type UserOption = { id: string; name: string; email: string };

type PlanRow = {
  id: string;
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
  reminderSentAt: string | null;
};

function monthNow(): string {
  const d = new Date();
  const y = d.getFullYear();
  const m = d.getMonth() + 1;
  return `${y}-${String(m).padStart(2, "0")}`;
}

function downloadTemplate() {
  const header = [...CONTENT_PLAN_CSV_HEADERS].join(",");
  const sample = [
    "2026-04-01",
    "1",
    "1",
    "Tuesday",
    "1",
    "demo",
    "LinkedIn",
    "Shipping vs tooling",
    "Most teams don't have an AI problem—they have a shipping problem.",
    "shipping-problem",
    "Reframe: decision load, not model quality",
    "Comment “flow” if you want the checklist.",
  ]
    .map((c) => `"${String(c).replace(/"/g, '""')}"`)
    .join(",");
  const blob = new Blob([`${header}\n${sample}`], {
    type: "text/csv;charset=utf-8",
  });
  const href = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = href;
  a.download = "content-planner-template.csv";
  a.click();
  URL.revokeObjectURL(href);
  toast.success("Template downloaded");
}

export default function ContentPlannerClient() {
  const [users, setUsers] = useState<UserOption[]>([]);
  const [userId, setUserId] = useState("");
  const [planMonth, setPlanMonth] = useState(monthNow);
  const [rows, setRows] = useState<PlanRow[]>([]);
  const [loading, setLoading] = useState(false);
  const [replaceOnUpload, setReplaceOnUpload] = useState(true);
  const [cronTesting, setCronTesting] = useState(false);

  const loadUsers = useCallback(async () => {
    const res = await fetch("/api/users");
    const data = await res.json();
    if (res.ok && data.users?.length) {
      setUsers(data.users);
      setUserId((prev) => prev || data.users[0]!.id);
    }
  }, []);

  const loadPlans = useCallback(async () => {
    if (!userId || !planMonth) return;
    setLoading(true);
    try {
      const q = new URLSearchParams({ userId, month: planMonth });
      const res = await fetch(`/api/content-plan?${q}`);
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Failed to load");
      setRows(data.contentPlans ?? []);
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Load failed");
      setRows([]);
    } finally {
      setLoading(false);
    }
  }, [userId, planMonth]);

  useEffect(() => {
    void loadUsers();
  }, [loadUsers]);

  useEffect(() => {
    if (userId) void loadPlans();
  }, [userId, planMonth, loadPlans]);

  async function handleFile(file: File) {
    if (!userId) {
      toast.error("Select a user first.");
      return;
    }

    const ext = file.name.toLowerCase().split(".").pop() ?? "";
    const isExcel = ext === "xlsx" || ext === "xls";

    let dataRows: Record<string, string>[];
    if (isExcel) {
      try {
        const buf = await file.arrayBuffer();
        dataRows = parseExcelBufferToRows(buf);
      } catch (e) {
        toast.error(
          e instanceof Error ? e.message : "Could not read Excel file.",
        );
        return;
      }
    } else {
      const text = await file.text();
      const parsed = Papa.parse<Record<string, string>>(text, {
        header: true,
        skipEmptyLines: "greedy",
      });
      dataRows = (parsed.data ?? []).filter((r) =>
        Object.values(r).some((v) => v != null && String(v).trim() !== ""),
      );
    }

    const out: Record<string, unknown>[] = [];
    const errors: string[] = [];

    for (let i = 0; i < dataRows.length; i++) {
      const row = dataRows[i]!;
      const r = csvRowToContentPlanRow(row, planMonth);
      if ("error" in r) {
        errors.push(`Row ${i + 2}: ${r.error}`);
        continue;
      }
      out.push({
        scheduledDate: r.scheduledDate.toISOString(),
        ...(r.week !== undefined ? { week: r.week } : {}),
        ...(r.dayOfMonth != null ? { dayOfMonth: r.dayOfMonth } : {}),
        ...(r.dayName ? { dayName: r.dayName } : {}),
        ...(r.postNumber ? { postNumber: r.postNumber } : {}),
        ...(r.postFormat ? { postFormat: r.postFormat } : {}),
        ...(r.platforms ? { platforms: r.platforms } : {}),
        ...(r.platform ? { platform: r.platform } : {}),
        ...(r.topic ? { topic: r.topic } : {}),
        ...(r.hookConcept ? { hookConcept: r.hookConcept } : {}),
        ...(r.postTemplate ? { postTemplate: r.postTemplate } : {}),
        ...(r.captionAngle ? { captionAngle: r.captionAngle } : {}),
        ...(r.callToAction ? { callToAction: r.callToAction } : {}),
        ...(r.notes ? { notes: r.notes } : {}),
      });
    }

    if (errors.length && out.length === 0) {
      toast.error(errors.slice(0, 3).join("\n"));
      return;
    }
    if (errors.length) {
      toast.warning(
        `${errors.length} row(s) skipped. First: ${errors[0]?.slice(0, 120)}`,
      );
    }

    if (out.length === 0) {
      toast.error("No valid rows to import.");
      return;
    }

    await toast.promise(
      (async () => {
        const res = await fetch("/api/content-plan/bulk", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            userId,
            planMonth,
            replace: replaceOnUpload,
            rows: out,
          }),
        });
        const data = await res.json();
        if (!res.ok) throw new Error(data.error || "Import failed");
        if (data.warnings?.length) {
          toast.message("Import notes", {
            description: data.warnings.slice(0, 5).join("\n"),
          });
        }
        await loadPlans();
      })(),
      {
        loading: "Importing planner…",
        success: `Imported ${out.length} row(s)`,
        error: (e) => (e instanceof Error ? e.message : "Import failed"),
      },
    );
  }

  async function clearMonth() {
    if (!userId || !planMonth) return;
    if (!confirm(`Delete all planned rows for ${planMonth} for this user?`))
      return;
    const q = new URLSearchParams({ userId, month: planMonth });
    const res = await fetch(`/api/content-plan?${q}`, { method: "DELETE" });
    const data = await res.json();
    if (!res.ok) {
      toast.error(data.error || "Delete failed");
      return;
    }
    toast.success(`Removed ${data.deleted ?? 0} row(s)`);
    await loadPlans();
  }

  async function testReminderEmail() {
    setCronTesting(true);
    try {
      const res = await fetch("/api/cron/content-reminders", {
        method: "POST",
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Cron failed");
      toast.success(
        `Reminder job: ${data.usersEmailed ?? 0} user(s) emailed (needs SMTP in .env)`,
      );
      if (data.errors?.length) {
        toast.message("Email errors", {
          description: data.errors.slice(0, 3).join("\n"),
        });
      }
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Error");
    } finally {
      setCronTesting(false);
    }
  }

  return (
    <div className="mx-auto w-full max-w-6xl space-y-8">
      <div>
        <h1 className="text-2xl font-semibold tracking-tight text-zinc-50">
          Content planner
        </h1>
        <p className="mt-1 max-w-3xl text-sm text-zinc-500">
          Upload a monthly <strong>CSV</strong> or <strong>Excel</strong> (
          <code className="text-zinc-500">.xlsx</code>,{" "}
          <code className="text-zinc-500">.xls</code>) per teammate. Columns
          match your calendar: Week, Day, Day name, Post #, Format, Platforms,
          Topic, Hook / concept, Post template (pattern library slug), Caption
          angle, Call to action — plus an optional <strong>date</strong> column
          (or use <strong>Day</strong> as day-of-month for the selected month).
          Daily reminder emails (nodemailer / SMTP) include today’s posts and
          tomorrow’s preview. See{" "}
          <Link
            href="/admin/patterns"
            className="text-sky-400 hover:text-sky-300"
          >
            Pattern library
          </Link>
          .
        </p>
      </div>

      <div className="flex flex-wrap gap-3 rounded-xl border border-zinc-800 bg-zinc-900/40 p-4">
        <label className="min-w-56 flex-1 text-xs font-medium text-zinc-500">
          User
          <select
            className="mt-1 w-full rounded-lg border border-zinc-700 bg-zinc-950 px-3 py-2 text-sm text-zinc-100"
            value={userId}
            onChange={(e) => setUserId(e.target.value)}
          >
            <option value="">Select user</option>
            {users.map((u) => (
              <option key={u.id} value={u.id}>
                {u.name} ({u.email})
              </option>
            ))}
          </select>
        </label>
        <label className="min-w-40 text-xs font-medium text-zinc-500">
          Month
          <input
            type="month"
            className="mt-1 w-full rounded-lg border border-zinc-700 bg-zinc-950 px-3 py-2 text-sm text-zinc-100"
            value={planMonth}
            onChange={(e) => setPlanMonth(e.target.value)}
          />
        </label>
        <label className="flex cursor-pointer items-end gap-2 text-xs text-zinc-400">
          <input
            type="checkbox"
            className="rounded border-zinc-600"
            checked={replaceOnUpload}
            onChange={(e) => setReplaceOnUpload(e.target.checked)}
          />
          Replace entire month on upload
        </label>
      </div>

      <div className="flex flex-wrap gap-2">
        <button
          type="button"
          onClick={downloadTemplate}
          className="rounded-lg border border-zinc-600 px-3 py-2 text-xs font-medium text-zinc-300 hover:bg-zinc-800"
        >
          Download CSV template
        </button>
        <label className="cursor-pointer rounded-lg border border-sky-600/50 bg-sky-500/10 px-3 py-2 text-xs font-medium text-sky-300 hover:bg-sky-500/15">
          Upload CSV or Excel
          <input
            type="file"
            accept=".csv,.xlsx,.xls,text/csv,application/vnd.ms-excel,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet"
            className="hidden"
            disabled={!userId}
            onChange={(e) => {
              const f = e.target.files?.[0];
              e.target.value = "";
              if (f) void handleFile(f);
            }}
          />
        </label>
        <button
          type="button"
          disabled={!userId || loading}
          onClick={() => void loadPlans()}
          className="rounded-lg border border-zinc-600 px-3 py-2 text-xs font-medium text-zinc-300 hover:bg-zinc-800 disabled:opacity-40"
        >
          Refresh
        </button>
        <button
          type="button"
          disabled={!userId}
          onClick={() => void clearMonth()}
          className="rounded-lg border border-red-900/50 px-3 py-2 text-xs font-medium text-red-300 hover:bg-red-950/40 disabled:opacity-40"
        >
          Clear month
        </button>
      </div>

      {/* <div className="rounded-xl border border-zinc-800 bg-zinc-900/30 p-4">
        <h2 className="text-xs font-semibold uppercase tracking-wide text-zinc-500">
          Reminder emails (nodemailer)
        </h2>
        <p className="mt-2 text-sm text-zinc-400">
          Set <code className="text-zinc-300">SMTP_HOST</code>,{" "}
          <code className="text-zinc-300">SMTP_PORT</code>,{" "}
          <code className="text-zinc-300">EMAIL_FROM</code>
          , and usually <code className="text-zinc-300">SMTP_USER</code> /{" "}
          <code className="text-zinc-300">SMTP_PASS</code> (optional{" "}
          <code className="text-zinc-300">SMTP_SECURE=true</code> for 465).
          Schedule{" "}
          <code className="text-zinc-300">GET /api/cron/content-reminders</code>{" "}
          with <code className="text-zinc-300">Authorization: Bearer CRON_SECRET</code>{" "}
          or <code className="text-zinc-300">?secret=</code>. Vercel:{" "}
          <code className="text-zinc-300">vercel.json</code> cron.
        </p>
        <button
          type="button"
          disabled={cronTesting}
          onClick={() => void testReminderEmail()}
          className="mt-3 rounded-lg bg-zinc-100 px-3 py-2 text-xs font-medium text-zinc-950 hover:bg-white disabled:opacity-40"
        >
          {cronTesting ? "Running…" : "Run reminder job now (test)"}
        </button>
      </div> */}

      {loading ? (
        <p className="text-sm text-zinc-500">Loading…</p>
      ) : (
        <div className="overflow-x-auto rounded-xl border border-zinc-800">
          <table className="w-full min-w-[1100px] text-left text-xs text-zinc-300">
            <thead>
              <tr className="border-b border-zinc-800 bg-zinc-950/80">
                <th className="sticky left-0 z-10 bg-zinc-950 px-2 py-2 font-medium text-zinc-500">
                  Date
                </th>
                <th className="px-2 py-2 font-medium text-zinc-500">Wk</th>
                <th className="px-2 py-2 font-medium text-zinc-500">Day</th>
                <th className="px-2 py-2 font-medium text-zinc-500">
                  Day name
                </th>
                <th className="px-2 py-2 font-medium text-zinc-500">#</th>
                <th className="px-2 py-2 font-medium text-zinc-500">Format</th>
                <th className="px-2 py-2 font-medium text-zinc-500">
                  Platforms
                </th>
                <th className="px-2 py-2 font-medium text-zinc-500">Topic</th>
                <th className="min-w-[8rem] px-2 py-2 font-medium text-zinc-500">
                  Hook
                </th>
                <th className="px-2 py-2 font-medium text-zinc-500">Pattern</th>
                <th className="min-w-[6rem] px-2 py-2 font-medium text-zinc-500">
                  Angle
                </th>
                <th className="min-w-[6rem] px-2 py-2 font-medium text-zinc-500">
                  CTA
                </th>
                <th className="px-2 py-2 font-medium text-zinc-500">Sent</th>
              </tr>
            </thead>
            <tbody>
              {rows.length === 0 ? (
                <tr>
                  <td
                    colSpan={13}
                    className="px-3 py-8 text-center text-zinc-500"
                  >
                    No rows for this month. Upload a CSV or pick another month.
                  </td>
                </tr>
              ) : (
                rows.map((r) => {
                  const slug = planPatternSlug({
                    postTemplate: r.postTemplate,
                    patternSlug: r.patternSlug,
                  });
                  const pat = slug ? getPatternBySlug(slug) : undefined;
                  return (
                    <tr
                      key={r.id}
                      className="border-b border-zinc-800/80 hover:bg-zinc-900/50"
                    >
                      <td className="sticky left-0 bg-zinc-950/95 px-2 py-1.5 tabular-nums text-zinc-400">
                        {r.scheduledDate?.slice(0, 10)}
                      </td>
                      <td className="px-2 py-1.5">{r.week ?? "—"}</td>
                      <td className="px-2 py-1.5">{r.dayOfMonth ?? "—"}</td>
                      <td className="px-2 py-1.5">{r.dayName ?? "—"}</td>
                      <td className="px-2 py-1.5">{r.postNumber ?? "—"}</td>
                      <td className="max-w-[6rem] truncate px-2 py-1.5">
                        {r.postFormat ?? "—"}
                      </td>
                      <td className="max-w-[7rem] truncate px-2 py-1.5">
                        {r.platforms ?? r.platform ?? "—"}
                      </td>
                      <td className="max-w-[8rem] truncate px-2 py-1.5 text-zinc-400">
                        {r.topic ?? r.notes ?? "—"}
                      </td>
                      <td className="max-w-[10rem] truncate px-2 py-1.5 text-zinc-400">
                        {r.hookConcept ?? "—"}
                      </td>
                      <td className="max-w-[9rem] truncate px-2 py-1.5">
                        {pat ? (
                          <span title={slug}>
                            {pat.name}
                            <span className="text-zinc-600"> ({slug})</span>
                          </span>
                        ) : (
                          (slug ?? "—")
                        )}
                      </td>
                      <td className="max-w-[8rem] truncate px-2 py-1.5 text-zinc-400">
                        {r.captionAngle ?? "—"}
                      </td>
                      <td className="max-w-[8rem] truncate px-2 py-1.5 text-zinc-400">
                        {r.callToAction ?? "—"}
                      </td>
                      <td className="whitespace-nowrap px-2 py-1.5 text-zinc-500">
                        {r.reminderSentAt
                          ? new Date(r.reminderSentAt).toLocaleString()
                          : "—"}
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      )}

      <p className="text-xs text-zinc-600">
        Platforms often: {PLATFORMS.slice(0, 6).join(", ")}, … Post template
        uses pattern library slugs (e.g.{" "}
        <code className="text-zinc-500">shipping-problem</code>).
      </p>
    </div>
  );
}
