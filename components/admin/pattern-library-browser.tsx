"use client";

import Link from "next/link";
import { useMemo, useState } from "react";
import {
  GOAL_FILTER_OPTIONS,
  LR_CONTENT_PRINCIPLES,
  LR_CORE_THESIS,
  LR_FORMAT_ENTRIES,
  LR_PLATFORM_RULES,
  LR_PRODUCT_PLAYBOOK,
  LR_QA_CHECKLIST,
  LR_WEEKLY_SEQUENCE,
  LR_WHAT_TO_AVOID,
  allFormatSlugsFromPatterns,
  applyLrFormatEntryToContentFields,
  applyLrPatternToContentFields,
  filterPatternsByFormatSlug,
  filterPatternsByStage,
  patternApplyToDraftPatch,
  searchPatterns,
  type LrContentDraftPatch,
  type LrFormatEntry,
  type LrFormatSlug,
  type LrGoalFilterId,
  type LrPattern,
} from "@/lib/pattern-library";

function humanizeFormatSlug(slug: LrFormatSlug): string {
  const entry = LR_FORMAT_ENTRIES.find((e) => e.slug === slug);
  return entry ? entry.name : slug.replace(/_/g, " ");
}

function stageLabel(stage: LrPattern["stage"]): string {
  switch (stage) {
    case "relate":
      return "Relate";
    case "reframe":
      return "Reframe";
    case "prove":
      return "Prove";
    case "invite":
      return "Invite";
    case "react":
      return "React";
    default: {
      const _e: never = stage;
      return _e;
    }
  }
}

export type PatternLibraryBrowserProps = {
  variant?: "page" | "embedded";
  /** When set (e.g. in the content modal), merges pattern/format into the draft. */
  onApplyDraft?: (patch: LrContentDraftPatch) => void;
};

export function PatternLibraryBrowser({
  variant = "page",
  onApplyDraft,
}: PatternLibraryBrowserProps) {
  const [query, setQuery] = useState("");
  const [goal, setGoal] = useState<LrGoalFilterId | null>(null);
  const [formatSlug, setFormatSlug] = useState<LrFormatSlug | "">("");
  const [openSlug, setOpenSlug] = useState<string | null>(null);

  const formatOptions = useMemo(() => {
    const fromPatterns = allFormatSlugsFromPatterns();
    const fromEntries = LR_FORMAT_ENTRIES.map((e) => e.slug);
    const merged = new Set<LrFormatSlug>([...fromPatterns, ...fromEntries]);
    return [...merged].sort((a, b) => a.localeCompare(b));
  }, []);

  const filteredPatterns = useMemo(() => {
    let list = searchPatterns(query);
    list = filterPatternsByStage(list, goal);
    list = filterPatternsByFormatSlug(list, formatSlug);
    return list;
  }, [query, goal, formatSlug]);

  const embedded = variant === "embedded";

  function applyPattern(p: LrPattern) {
    if (!onApplyDraft) return;
    const patch = patternApplyToDraftPatch(applyLrPatternToContentFields(p));
    onApplyDraft(patch);
  }

  function applyFormat(f: LrFormatEntry) {
    if (!onApplyDraft) return;
    onApplyDraft(applyLrFormatEntryToContentFields(f));
  }

  return (
    <div className={embedded ? "space-y-3" : "space-y-8"}>
      {!embedded && (
        <div className="space-y-3">
          <h1 className="text-2xl font-semibold tracking-tight text-zinc-50">
            Pattern library
          </h1>
          <p className="max-w-3xl text-sm leading-relaxed text-zinc-500">
            Operator-led system: choose a job (Relate → Reframe → Prove → Invite
            → React), pick a pattern and format, then apply it when creating
            content. Reframe replaces generic “explain” — it is the authority
            layer.
          </p>
          <div className="rounded-lg border border-sky-500/20 bg-sky-500/[0.06] px-4 py-3 text-sm text-sky-100/90">
            <span className="font-medium text-sky-300">Core thesis — </span>
            {LR_CORE_THESIS}
          </div>
        </div>
      )}

      {!embedded && (
        <section className="space-y-3 rounded-xl border border-zinc-800 bg-zinc-900/40 p-4">
          <h2 className="text-xs font-semibold uppercase tracking-wide text-zinc-500">
            Relate → Reframe → Prove → Invite
          </h2>
          <p className="text-sm text-zinc-400">
            Light Reach’s funnel: reach the pain, shift the mental model, show
            visible workflow change, then a bounded next step.{" "}
            <strong className="font-medium text-zinc-300">React</strong> is for
            timely takes without drifting from thesis.
          </p>
        </section>
      )}

      <div
        className={
          embedded
            ? "space-y-3"
            : "grid gap-6 lg:grid-cols-[minmax(0,1fr)_minmax(0,20rem)]"
        }
      >
        <div className="space-y-3">
          <label className="block text-xs font-medium text-zinc-500">
            Search patterns
            <input
              type="search"
              placeholder="Name, hook, use case…"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              className="mt-1 w-full rounded-lg border border-zinc-700 bg-zinc-950 px-3 py-2 text-sm text-zinc-100 placeholder:text-zinc-600"
            />
          </label>

          <div className="flex flex-wrap gap-2">
            <span className="w-full text-[10px] font-semibold uppercase tracking-wide text-zinc-600">
              Goal
            </span>
            <button
              type="button"
              onClick={() => setGoal(null)}
              className={`rounded-full border px-2.5 py-1 text-xs font-medium transition ${
                goal === null
                  ? "border-sky-500/50 bg-sky-500/15 text-sky-200"
                  : "border-zinc-700 text-zinc-400 hover:border-zinc-500"
              }`}
            >
              All
            </button>
            {GOAL_FILTER_OPTIONS.map((g) => (
              <button
                key={g.id}
                type="button"
                title={g.description}
                onClick={() => setGoal(g.id)}
                className={`rounded-full border px-2.5 py-1 text-xs font-medium transition ${
                  goal === g.id
                    ? "border-sky-500/50 bg-sky-500/15 text-sky-200"
                    : "border-zinc-700 text-zinc-400 hover:border-zinc-500"
                }`}
              >
                {g.label}
              </button>
            ))}
          </div>

          <label className="block text-xs font-medium text-zinc-500">
            Format
            <select
              className="mt-1 w-full rounded-lg border border-zinc-700 bg-zinc-950 px-3 py-2 text-sm text-zinc-100"
              value={formatSlug}
              onChange={(e) =>
                setFormatSlug((e.target.value || "") as LrFormatSlug | "")
              }
            >
              <option value="">All formats</option>
              {formatOptions.map((slug) => (
                <option key={slug} value={slug}>
                  {humanizeFormatSlug(slug)}
                </option>
              ))}
            </select>
          </label>

          <p className="text-xs text-zinc-600">
            {filteredPatterns.length} pattern
            {filteredPatterns.length === 1 ? "" : "s"}
          </p>

          <ul className="space-y-2">
            {filteredPatterns.map((p) => {
              const open = openSlug === p.slug;
              return (
                <li
                  key={p.slug}
                  className="overflow-hidden rounded-lg border border-zinc-800 bg-zinc-950/80"
                >
                  <button
                    type="button"
                    onClick={() => setOpenSlug(open ? null : p.slug)}
                    className="flex w-full items-start gap-3 px-3 py-3 text-left transition hover:bg-zinc-900/80"
                  >
                    <span className="mt-0.5 shrink-0 rounded border border-zinc-700 px-1.5 py-0.5 font-mono text-[10px] text-zinc-500">
                      #{p.number}
                    </span>
                    <span className="min-w-0 flex-1">
                      <span className="flex flex-wrap items-center gap-2">
                        <span className="font-medium text-zinc-100">
                          {p.name}
                        </span>
                        <span className="rounded bg-zinc-800 px-1.5 py-0.5 text-[10px] font-medium uppercase tracking-wide text-zinc-400">
                          {stageLabel(p.stage)}
                        </span>
                      </span>
                      <span className="mt-1 block text-xs text-zinc-500">
                        {p.coreIdea}
                      </span>
                    </span>
                  </button>
                  {open && (
                    <div className="space-y-3 border-t border-zinc-800 px-3 py-3 text-xs text-zinc-400">
                      <div>
                        <p className="font-medium text-zinc-300">Hook examples</p>
                        <ul className="mt-1 list-inside list-disc space-y-1">
                          {p.hookExamples.map((h, i) => (
                            <li key={i} className="whitespace-pre-wrap">
                              {h}
                            </li>
                          ))}
                        </ul>
                      </div>
                      <div>
                        <p className="font-medium text-zinc-300">Use cases</p>
                        <ul className="mt-1 list-inside list-disc">
                          {p.bestUseCases.map((u, i) => (
                            <li key={i}>{u}</li>
                          ))}
                        </ul>
                      </div>
                      <div>
                        <p className="font-medium text-zinc-300">Platforms</p>
                        <p className="mt-1">{p.bestPlatforms.join(", ")}</p>
                      </div>
                      <div>
                        <p className="font-medium text-zinc-300">
                          Format tags
                        </p>
                        <p className="mt-1">
                          {p.formatTags.map(humanizeFormatSlug).join(" · ")}
                        </p>
                      </div>
                      <p>
                        <span className="font-medium text-zinc-300">
                          Why it works:{" "}
                        </span>
                        {p.whyItWorks}
                      </p>
                      <div className="flex flex-wrap gap-2 pt-1">
                        {onApplyDraft && (
                          <button
                            type="button"
                            onClick={() => applyPattern(p)}
                            className="rounded-lg bg-sky-600 px-3 py-1.5 text-xs font-medium text-white hover:bg-sky-500"
                          >
                            Apply to draft
                          </button>
                        )}
                        {!embedded && (
                          <Link
                            href={`/admin/content?create=1&pattern=${encodeURIComponent(p.slug)}`}
                            className="rounded-lg border border-zinc-600 px-3 py-1.5 text-xs font-medium text-zinc-200 hover:border-zinc-500"
                          >
                            New content with pattern
                          </Link>
                        )}
                      </div>
                    </div>
                  )}
                </li>
              );
            })}
          </ul>
        </div>

        {!embedded && (
          <aside className="space-y-4 text-xs">
            <div className="rounded-xl border border-zinc-800 bg-zinc-900/40 p-4">
              <h3 className="text-[11px] font-semibold uppercase tracking-wide text-zinc-500">
                Format execution
              </h3>
              <ul className="mt-2 space-y-3">
                {LR_FORMAT_ENTRIES.map((f) => (
                  <li key={f.slug} className="border-b border-zinc-800/80 pb-3 last:border-0">
                    <p className="font-medium text-zinc-200">{f.name}</p>
                    <p className="mt-1 text-zinc-500">
                      {f.structure.join(" → ")}
                    </p>
                    {onApplyDraft ? (
                      <button
                        type="button"
                        onClick={() => applyFormat(f)}
                        className="mt-2 text-sky-400 hover:text-sky-300"
                      >
                        Apply format scaffold
                      </button>
                    ) : (
                      <Link
                        href={`/admin/content?create=1&format=${encodeURIComponent(f.slug)}`}
                        className="mt-2 inline-block text-sky-400 hover:text-sky-300"
                      >
                        New content with format
                      </Link>
                    )}
                  </li>
                ))}
              </ul>
            </div>

            <div className="rounded-xl border border-zinc-800 bg-zinc-900/40 p-4">
              <h3 className="text-[11px] font-semibold uppercase tracking-wide text-zinc-500">
                Weekly rhythm
              </h3>
              <ul className="mt-2 space-y-1.5 text-zinc-400">
                {LR_WEEKLY_SEQUENCE.map((row) => (
                  <li key={row.day}>
                    <span className="text-zinc-500">{row.day}:</span>{" "}
                    {row.patternType} — {row.strategicGoal}
                  </li>
                ))}
              </ul>
            </div>

            <div className="rounded-xl border border-zinc-800 bg-zinc-900/40 p-4">
              <h3 className="text-[11px] font-semibold uppercase tracking-wide text-zinc-500">
                Product shortcuts
              </h3>
              {(
                ["compress", "foundry", "actionary"] as const
              ).map((key) => (
                <div key={key} className="mt-3 first:mt-2">
                  <p className="font-medium capitalize text-zinc-300">
                    {key}
                  </p>
                  <p className="mt-1 text-zinc-500">
                    Patterns:{" "}
                    {LR_PRODUCT_PLAYBOOK[key].bestFitPatterns.join(", ")}
                  </p>
                </div>
              ))}
            </div>
          </aside>
        )}
      </div>

      {embedded && (
        <div className="rounded-lg border border-zinc-800 bg-zinc-950/60 p-3">
          <p className="text-[10px] font-semibold uppercase tracking-wide text-zinc-600">
            Format scaffolds
          </p>
          <div className="mt-2 flex flex-wrap gap-2">
            {LR_FORMAT_ENTRIES.map((f) => (
              <button
                key={f.slug}
                type="button"
                onClick={() => applyFormat(f)}
                className="rounded border border-zinc-700 px-2 py-1 text-[11px] text-zinc-300 hover:border-zinc-500"
              >
                {f.name}
              </button>
            ))}
          </div>
        </div>
      )}

      {!embedded && (
        <>
          <section className="rounded-xl border border-zinc-800 bg-zinc-900/40 p-4">
            <h2 className="text-xs font-semibold uppercase tracking-wide text-zinc-500">
              Content principles
            </h2>
            <ul className="mt-2 list-inside list-disc space-y-1 text-sm text-zinc-400">
              {LR_CONTENT_PRINCIPLES.map((line) => (
                <li key={line}>{line}</li>
              ))}
            </ul>
          </section>

          <section className="grid gap-4 md:grid-cols-3">
            {(
              ["tiktok", "x", "linkedin"] as const
            ).map((k) => (
              <div
                key={k}
                className="rounded-xl border border-zinc-800 bg-zinc-900/40 p-4"
              >
                <h3 className="text-xs font-semibold uppercase tracking-wide text-zinc-500">
                  {k === "tiktok"
                    ? "TikTok / Reels"
                    : k === "x"
                      ? "X"
                      : "LinkedIn"}
                </h3>
                <p className="mt-2 text-sm text-sky-200/90">
                  {LR_PLATFORM_RULES[k].formula}
                </p>
                <ul className="mt-2 list-inside list-disc text-xs text-zinc-500">
                  {LR_PLATFORM_RULES[k].rules.map((r) => (
                    <li key={r}>{r}</li>
                  ))}
                </ul>
              </div>
            ))}
          </section>

          <section className="rounded-xl border border-zinc-800 bg-zinc-900/40 p-4">
            <h2 className="text-xs font-semibold uppercase tracking-wide text-zinc-500">
              Publish QA
            </h2>
            <div className="mt-3 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
              {LR_QA_CHECKLIST.map((block) => (
                <div key={block.category}>
                  <p className="text-sm font-medium text-zinc-300">
                    {block.category}
                  </p>
                  <ul className="mt-1 list-inside list-disc text-xs text-zinc-500">
                    {block.items.map((item) => (
                      <li key={item}>{item}</li>
                    ))}
                  </ul>
                </div>
              ))}
            </div>
          </section>

          <section className="rounded-xl border border-amber-900/30 bg-amber-950/20 p-4">
            <h2 className="text-xs font-semibold uppercase tracking-wide text-amber-200/80">
              What to avoid
            </h2>
            <ul className="mt-2 list-inside list-disc text-sm text-amber-100/70">
              {LR_WHAT_TO_AVOID.map((line) => (
                <li key={line}>{line}</li>
              ))}
            </ul>
          </section>
        </>
      )}
    </div>
  );
}
