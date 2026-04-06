"use client";

import type { ContentApiPayload } from "@/app/Content";
import {
  getLrFormatEntryBySlug,
  getPatternByPrimaryFormatMechanic,
  type LrFormatSlug,
} from "@/lib/pattern-library";
import { chipClassForPlatform } from "@/lib/platforms";
import {
  addMonths,
  eachDayOfInterval,
  endOfDay,
  endOfMonth,
  endOfWeek,
  format,
  isSameMonth,
  parseISO,
  startOfDay,
  startOfMonth,
  startOfWeek,
  subDays,
  subMonths,
} from "date-fns";
import Link from "next/link";
import {
  useCallback,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from "react";
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Line,
  LineChart,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";

const chartTooltip = {
  contentStyle: {
    backgroundColor: "#09090b",
    border: "1px solid rgba(255,255,255,0.06)",
    borderRadius: "10px",
    boxShadow: "0 8px 32px rgba(0,0,0,0.6)",
    padding: "10px 14px",
  },
  labelStyle: {
    color: "#71717a",
    fontSize: 11,
    fontWeight: 500,
    marginBottom: 4,
  },
  itemStyle: { color: "#e4e4e7", fontSize: 12 },
  cursor: { fill: "rgba(255,255,255,0.03)" },
};

const PIE_COLORS = ["#38bdf8", "#a78bfa", "#f472b6", "#fb923c", "#2dd4bf", "#86efac"];

type TabId =
  | "overview"
  | "posted"
  | "plan"
  | "analytics"
  | "patterns"
  | "recent";

type UserTabUser = {
  id: string;
  name: string;
  email: string;
  avatar?: string;
  createdAt: string;
  updatedAt: string;
  followers: Array<{ platform: string; count: number; lastUpdated?: string }>;
};

export type UserDetailTabsProps = {
  userId: string;
  user: UserTabUser;
  contentTotal: number;
  allContent: ContentApiPayload[];
};

function formatIso(iso?: string) {
  if (!iso) return "—";
  const d = new Date(iso);
  return Number.isNaN(d.getTime()) ? iso : d.toLocaleString();
}

function dayKey(d: Date) {
  return format(d, "yyyy-MM-dd");
}

function parseContentDate(c: ContentApiPayload): Date {
  const d = parseISO(c.date);
  return Number.isNaN(d.getTime()) ? new Date(0) : d;
}

type PatternBucketKind = "pattern" | "format" | "unmapped";

function bucketForContent(c: ContentApiPayload): {
  key: string;
  kind: PatternBucketKind;
  label: string;
  slugHint?: string;
} {
  const mec = c.primary_format_mechanic?.trim();
  if (!mec) {
    return {
      key: "__empty",
      kind: "unmapped",
      label: "No primary format mechanic",
    };
  }
  const pat = getPatternByPrimaryFormatMechanic(mec);
  if (pat) {
    return {
      key: `p:${pat.slug}`,
      kind: "pattern",
      label: pat.name,
      slugHint: pat.slug,
    };
  }
  if (mec.startsWith("lr_format_")) {
    const slug = mec.slice("lr_format_".length) as LrFormatSlug;
    const fmt = getLrFormatEntryBySlug(slug);
    if (fmt) {
      return {
        key: `f:${fmt.slug}`,
        kind: "format",
        label: fmt.name,
        slugHint: fmt.slug,
      };
    }
  }
  return {
    key: `u:${mec}`,
    kind: "unmapped",
    label: mec,
    slugHint: mec,
  };
}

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

const RECENT_PAGE = 20;

/** Rolling window: N calendar days ending today (inclusive). */
type RangeDays = 7 | 14 | 30 | 90;

const RANGE_OPTIONS: { value: RangeDays; label: string }[] = [
  { value: 7, label: "Last 7 days" },
  { value: 14, label: "Last 14 days" },
  { value: 30, label: "Last 30 days" },
  { value: 90, label: "Last 90 days" },
];

type PeriodRollup = {
  views: number;
  likes: number;
  comments: number;
  saved: number;
  shares: number;
  followerGain: number;
  posts: number;
};

function aggregatePeriod(
  content: ContentApiPayload[],
  rangeStart: Date,
  rangeEnd: Date,
): PeriodRollup {
  const out: PeriodRollup = {
    views: 0,
    likes: 0,
    comments: 0,
    saved: 0,
    shares: 0,
    followerGain: 0,
    posts: 0,
  };
  for (const c of content) {
    const d = parseContentDate(c);
    if (d < rangeStart || d > rangeEnd) continue;
    out.views += c.impressions;
    out.likes += c.likes;
    out.comments += c.replies;
    out.saved += c.saves;
    out.shares += c.reposts;
    out.followerGain += c.followerGain;
    out.posts += 1;
  }
  return out;
}

function engagementActions(p: PeriodRollup) {
  return p.likes + p.comments + p.shares + p.saved;
}

/** Percent change current vs previous; null if undefined (e.g. prior was 0 and curr > 0). */
function pctChangeVsPrior(prev: number, curr: number): number | null {
  if (prev === 0 && curr === 0) return 0;
  if (prev === 0) return null;
  return ((curr - prev) / prev) * 100;
}

function formatPctDelta(pct: number | null): { text: string; className: string } {
  if (pct === null) {
    return { text: "New vs prior", className: "text-emerald-400/90" };
  }
  if (!Number.isFinite(pct)) {
    return { text: "—", className: "text-zinc-600" };
  }
  const sign = pct >= 0 ? "+" : "";
  return {
    text: `${sign}${pct.toFixed(1)}%`,
    className: pct >= 0 ? "text-emerald-400" : "text-red-400",
  };
}

function DateRangeSelect({
  value,
  onChange,
  currentStart,
  currentEnd,
  previousStart,
  previousEnd,
}: {
  value: RangeDays;
  onChange: (v: RangeDays) => void;
  currentStart: Date;
  currentEnd: Date;
  previousStart: Date;
  previousEnd: Date;
}) {
  return (
    <div className="flex flex-wrap items-end justify-between gap-4 rounded-lg border border-zinc-800 bg-zinc-950/40 px-4 py-3">
      <label className="block min-w-[12rem] text-xs font-medium text-zinc-500">
        Date range
        <select
          value={value}
          onChange={(e) => onChange(Number(e.target.value) as RangeDays)}
          className="mt-1 block w-full rounded-lg border border-zinc-700 bg-zinc-950 px-3 py-2 text-sm text-zinc-200"
        >
          {RANGE_OPTIONS.map((o) => (
            <option key={o.value} value={o.value}>
              {o.label}
            </option>
          ))}
        </select>
      </label>
      <div className="max-w-md text-xs leading-relaxed text-zinc-500">
        <p>
          <span className="text-zinc-400">Selected period:</span>{" "}
          {format(currentStart, "MMM d, yyyy")} –{" "}
          {format(currentEnd, "MMM d, yyyy")}
        </p>
        <p className="mt-1">
          <span className="text-zinc-400">Compared to:</span>{" "}
          {format(previousStart, "MMM d, yyyy")} –{" "}
          {format(previousEnd, "MMM d, yyyy")}
        </p>
      </div>
    </div>
  );
}

function PeriodStatCard({
  label,
  value,
  deltaPct,
  subtitle,
}: {
  label: string;
  value: string;
  deltaPct: number | null;
  subtitle?: string;
}) {
  const d = formatPctDelta(deltaPct);
  return (
    <div className="rounded-lg border border-zinc-800 bg-zinc-950/40 p-4">
      <p className="text-xs font-medium text-zinc-500">{label}</p>
      <p className="mt-2 text-2xl font-semibold tabular-nums tracking-tight text-zinc-100">
        {value}
      </p>
      <p className={`mt-2 text-xs font-medium tabular-nums ${d.className}`}>
        {d.text}{" "}
        <span className="font-normal text-zinc-600">vs prior period</span>
      </p>
      {subtitle ? (
        <p className="mt-2 text-[11px] leading-snug text-zinc-600">{subtitle}</p>
      ) : null}
    </div>
  );
}

function PeriodEngagementRateCard({
  curRate,
  prevRate,
  rateDeltaPP,
  deltaPct,
}: {
  curRate: number;
  prevRate: number;
  rateDeltaPP: number;
  deltaPct: number | null;
}) {
  const d = formatPctDelta(deltaPct);
  return (
    <div className="rounded-lg border border-zinc-800 bg-zinc-950/40 p-4">
      <p className="text-xs font-medium text-zinc-500">Engagement rate</p>
      <p className="mt-2 text-2xl font-semibold tabular-nums tracking-tight text-zinc-100">
        {curRate.toFixed(2)}%
      </p>
      <p className={`mt-2 text-xs font-medium tabular-nums ${d.className}`}>
        {d.text}{" "}
        <span className="font-normal text-zinc-600">vs prior period</span>
      </p>
      <p className="mt-2 text-[11px] leading-snug text-zinc-600">
        Prior period: {prevRate.toFixed(2)}%. Δ{" "}
        {rateDeltaPP >= 0 ? "+" : ""}
        {rateDeltaPP.toFixed(2)} pp. (likes + comments + shares + saved) ÷ views.
      </p>
    </div>
  );
}

function MetricPillWithDelta({
  label,
  value,
  deltaPct,
}: {
  label: string;
  value: number;
  deltaPct: number | null;
}) {
  const d = formatPctDelta(deltaPct);
  return (
    <div className="rounded-md border border-zinc-800/80 bg-zinc-900/50 px-3 py-2">
      <p className="text-[11px] font-medium uppercase tracking-wide text-zinc-500">
        {label}
      </p>
      <p className="mt-1 text-lg font-semibold tabular-nums text-zinc-200">
        {value.toLocaleString()}
      </p>
      <p className={`mt-2 text-[11px] font-medium tabular-nums ${d.className}`}>
        {d.text}{" "}
        <span className="font-normal text-zinc-600">vs prior</span>
      </p>
    </div>
  );
}

const TABS: { id: TabId; label: string; description: string }[] = [
  {
    id: "overview",
    label: "Overview",
    description:
      "Tenure, activity windows, platform mix, and highlights for this creator.",
  },
  {
    id: "posted",
    label: "Content posted",
    description:
      "Calendar of published posts (actual content dates in the database).",
  },
  {
    id: "plan",
    label: "Content calendar",
    description:
      "Planned posts from the content planner (imported schedule for a month).",
  },
  {
    id: "analytics",
    label: "Analytics",
    description:
      "Rollups, trends, and distributions across metrics and dimensions.",
  },
  {
    id: "patterns",
    label: "Pattern library",
    description:
      "How this user’s content maps to Light Reach patterns and formats (from primary_format_mechanic).",
  },
  {
    id: "recent",
    label: "Recent content",
    description: "Latest rows with full engagement columns and deep links.",
  },
];

export function UserDetailTabs({
  userId,
  user,
  contentTotal,
  allContent,
}: UserDetailTabsProps) {
  const [tab, setTab] = useState<TabId>("overview");
  const [postedMonth, setPostedMonth] = useState(() => startOfMonth(new Date()));
  const [selectedPostedDay, setSelectedPostedDay] = useState<string | null>(
    null,
  );

  const [planMonth, setPlanMonth] = useState(() => format(new Date(), "yyyy-MM"));
  const [planRows, setPlanRows] = useState<PlanRow[]>([]);
  const [planLoading, setPlanLoading] = useState(false);
  const [planError, setPlanError] = useState<string | null>(null);

  const [recentPage, setRecentPage] = useState(1);
  const [rangeDays, setRangeDays] = useState<RangeDays>(7);
  const [patternLibraryFilter, setPatternLibraryFilter] = useState<
    "all" | string
  >("all");

  const sortedContent = useMemo(() => {
    return [...allContent].sort(
      (a, b) => parseContentDate(b).getTime() - parseContentDate(a).getTime(),
    );
  }, [allContent]);

  const periodBounds = useMemo(() => {
    const now = new Date();
    const currentEnd = endOfDay(now);
    const currentStart = startOfDay(subDays(now, rangeDays - 1));
    const previousEnd = endOfDay(subDays(currentStart, 1));
    const previousStart = startOfDay(subDays(previousEnd, rangeDays - 1));
    return {
      currentStart,
      currentEnd,
      previousStart,
      previousEnd,
      rangeDays,
    };
  }, [rangeDays]);

  const periodComparison = useMemo(() => {
    const { currentStart, currentEnd, previousStart, previousEnd } = periodBounds;
    const current = aggregatePeriod(allContent, currentStart, currentEnd);
    const previous = aggregatePeriod(allContent, previousStart, previousEnd);

    const curEng = engagementActions(current);
    const prevEng = engagementActions(previous);
    const curRate = current.views > 0 ? (curEng / current.views) * 100 : 0;
    const prevRate = previous.views > 0 ? (prevEng / previous.views) * 100 : 0;
    const rateDeltaPP = curRate - prevRate;

    return {
      current,
      previous,
      deltas: {
        views: pctChangeVsPrior(previous.views, current.views),
        likes: pctChangeVsPrior(previous.likes, current.likes),
        comments: pctChangeVsPrior(previous.comments, current.comments),
        saved: pctChangeVsPrior(previous.saved, current.saved),
        shares: pctChangeVsPrior(previous.shares, current.shares),
        followerGain: pctChangeVsPrior(
          previous.followerGain,
          current.followerGain,
        ),
        posts: pctChangeVsPrior(previous.posts, current.posts),
        engagementActions: pctChangeVsPrior(prevEng, curEng),
        engagementRate: pctChangeVsPrior(prevRate, curRate),
      },
      curEngagementRate: curRate,
      prevEngagementRate: prevRate,
      rateDeltaPP,
    };
  }, [allContent, periodBounds]);

  const contentInCurrentPeriod = useMemo(() => {
    const { currentStart, currentEnd } = periodBounds;
    return allContent.filter((c) => {
      const d = parseContentDate(c);
      return d >= currentStart && d <= currentEnd;
    });
  }, [allContent, periodBounds]);

  const periodPlatformChart = useMemo(() => {
    const byPlatform = new Map<
      string,
      {
        posts: number;
        impressions: number;
        likes: number;
        replies: number;
        reposts: number;
        saves: number;
        engagement: number;
      }
    >();
    for (const c of contentInCurrentPeriod) {
      const pl = c.platform || "(unspecified)";
      const cur =
        byPlatform.get(pl) ?? {
          posts: 0,
          impressions: 0,
          likes: 0,
          replies: 0,
          reposts: 0,
          saves: 0,
          engagement: 0,
        };
      cur.posts += 1;
      cur.impressions += c.impressions;
      cur.likes += c.likes;
      cur.replies += c.replies;
      cur.reposts += c.reposts;
      cur.saves += c.saves;
      cur.engagement += c.likes + c.replies + c.reposts + c.saves;
      byPlatform.set(pl, cur);
    }
    return [...byPlatform.entries()]
      .map(([platform, v]) => ({
        platform,
        posts: v.posts,
        impressions: v.impressions,
        engagement: v.engagement,
        avgImpressions: v.posts ? Math.round(v.impressions / v.posts) : 0,
      }))
      .sort((a, b) => b.impressions - a.impressions);
  }, [contentInCurrentPeriod]);

  const periodByPlatformMap = useMemo(() => {
    const m = new Map<
      string,
      {
        posts: number;
        impressions: number;
        likes: number;
        replies: number;
        reposts: number;
        saves: number;
        engagement: number;
      }
    >();
    for (const c of contentInCurrentPeriod) {
      const pl = c.platform || "(unspecified)";
      const cur =
        m.get(pl) ?? {
          posts: 0,
          impressions: 0,
          likes: 0,
          replies: 0,
          reposts: 0,
          saves: 0,
          engagement: 0,
        };
      cur.posts += 1;
      cur.impressions += c.impressions;
      cur.likes += c.likes;
      cur.replies += c.replies;
      cur.reposts += c.reposts;
      cur.saves += c.saves;
      cur.engagement += c.likes + c.replies + c.reposts + c.saves;
      m.set(pl, cur);
    }
    return m;
  }, [contentInCurrentPeriod]);

  const topByImpressionsInPeriod = useMemo(() => {
    return [...contentInCurrentPeriod]
      .sort((a, b) => b.impressions - a.impressions)
      .slice(0, 8);
  }, [contentInCurrentPeriod]);

  /** Rolling 30 calendar days vs the prior 30 days (for lifetime snapshot delta). */
  const last30dPostCounts = useMemo(() => {
    const now = new Date();
    const end = endOfDay(now);
    const start = startOfDay(subDays(now, 29));
    const prevEnd = endOfDay(subDays(start, 1));
    const prevStart = startOfDay(subDays(prevEnd, 29));
    return {
      current: aggregatePeriod(allContent, start, end).posts,
      previous: aggregatePeriod(allContent, prevStart, prevEnd).posts,
    };
  }, [allContent]);

  const patternLibraryUsage = useMemo(() => {
    const map = new Map<
      string,
      {
        key: string;
        kind: PatternBucketKind;
        label: string;
        slugHint?: string;
        posts: number;
        impressions: number;
        likes: number;
        items: ContentApiPayload[];
      }
    >();
    for (const c of allContent) {
      const b = bucketForContent(c);
      const cur = map.get(b.key) ?? {
        key: b.key,
        kind: b.kind,
        label: b.label,
        slugHint: b.slugHint,
        posts: 0,
        impressions: 0,
        likes: 0,
        items: [] as ContentApiPayload[],
      };
      cur.posts += 1;
      cur.impressions += c.impressions;
      cur.likes += c.likes;
      cur.items.push(c);
      map.set(b.key, cur);
    }
    return [...map.values()].sort((a, b) => b.posts - a.posts);
  }, [allContent]);

  const patternLibraryChartData = useMemo(() => {
    return patternLibraryUsage.slice(0, 14).map((row) => ({
      name:
        row.label.length > 28 ? `${row.label.slice(0, 28)}…` : row.label,
      posts: row.posts,
      fullLabel: row.label,
    }));
  }, [patternLibraryUsage]);

  const filteredPatternContent = useMemo(() => {
    if (patternLibraryFilter === "all") return sortedContent;
    const row = patternLibraryUsage.find((r) => r.key === patternLibraryFilter);
    if (!row) return sortedContent;
    return [...row.items].sort(
      (a, b) => parseContentDate(b).getTime() - parseContentDate(a).getTime(),
    );
  }, [patternLibraryFilter, patternLibraryUsage, sortedContent]);

  const analytics = useMemo(() => {
    const now = new Date();
    const thirtyAgo = new Date(now);
    thirtyAgo.setDate(thirtyAgo.getDate() - 30);

    let impressions = 0;
    let likes = 0;
    let replies = 0;
    let reposts = 0;
    let saves = 0;
    let followerGain = 0;
    let postsLast30 = 0;

    const byPlatform = new Map<
      string,
      {
        posts: number;
        impressions: number;
        likes: number;
        replies: number;
        reposts: number;
        saves: number;
        engagement: number;
      }
    >();

    const byTopic = new Map<string, number>();
    const byPrimaryJob = new Map<string, number>();
    const byContentObject = new Map<string, number>();

    let first: Date | null = null;
    let last: Date | null = null;

    for (const c of allContent) {
      const d = parseContentDate(c);
      impressions += c.impressions;
      likes += c.likes;
      replies += c.replies;
      reposts += c.reposts;
      saves += c.saves;
      followerGain += c.followerGain;
      if (d >= thirtyAgo) postsLast30 += 1;

      if (!first || d < first) first = d;
      if (!last || d > last) last = d;

      const pl = c.platform || "(unspecified)";
      const cur =
        byPlatform.get(pl) ?? {
          posts: 0,
          impressions: 0,
          likes: 0,
          replies: 0,
          reposts: 0,
          saves: 0,
          engagement: 0,
        };
      cur.posts += 1;
      cur.impressions += c.impressions;
      cur.likes += c.likes;
      cur.replies += c.replies;
      cur.reposts += c.reposts;
      cur.saves += c.saves;
      cur.engagement += c.likes + c.replies + c.reposts + c.saves;
      byPlatform.set(pl, cur);

      if (c.topic_domain) {
        byTopic.set(c.topic_domain, (byTopic.get(c.topic_domain) ?? 0) + 1);
      }
      if (c.primary_job) {
        byPrimaryJob.set(c.primary_job, (byPrimaryJob.get(c.primary_job) ?? 0) + 1);
      }
      if (c.content_object) {
        byContentObject.set(
          c.content_object,
          (byContentObject.get(c.content_object) ?? 0) + 1,
        );
      }
    }

    const engagementSum = likes + replies + reposts + saves;
    const n = allContent.length || 1;
    const avgImpressions = impressions / n;
    const avgEngagement = engagementSum / n;
    const engagementRate =
      impressions > 0 ? (engagementSum / impressions) * 100 : 0;

    const accountCreated = parseISO(user.createdAt);
    const tenureDays = Number.isNaN(accountCreated.getTime())
      ? null
      : Math.max(
          0,
          Math.floor(
            (now.getTime() - accountCreated.getTime()) / (24 * 60 * 60 * 1000),
          ),
        );

    const monthsBack = 12;
    const monthlyPosts: { month: string; label: string; posts: number }[] = [];
    for (let i = monthsBack - 1; i >= 0; i--) {
      const ref = new Date(now.getFullYear(), now.getMonth() - i, 1);
      const label = format(ref, "MMM yyyy");
      const key = format(ref, "yyyy-MM");
      let count = 0;
      for (const c of allContent) {
        const d = parseContentDate(c);
        if (format(d, "yyyy-MM") === key) count += 1;
      }
      monthlyPosts.push({ month: key, label, posts: count });
    }

    const platformChart = [...byPlatform.entries()]
      .map(([platform, v]) => ({
        platform,
        posts: v.posts,
        impressions: v.impressions,
        engagement: v.engagement,
        avgImpressions: v.posts ? Math.round(v.impressions / v.posts) : 0,
      }))
      .sort((a, b) => b.impressions - a.impressions);

    const topicChart = [...byTopic.entries()]
      .map(([name, posts]) => ({ name, posts }))
      .sort((a, b) => b.posts - a.posts)
      .slice(0, 8);

    const topByImpressions = [...allContent]
      .sort((a, b) => b.impressions - a.impressions)
      .slice(0, 8);

    return {
      impressions,
      likes,
      replies,
      reposts,
      saves,
      followerGain,
      engagementSum,
      postsLast30,
      avgImpressions,
      avgEngagement,
      engagementRate,
      first,
      last,
      tenureDays,
      byPlatform,
      platformChart,
      topicChart,
      byPrimaryJob,
      byContentObject,
      monthlyPosts,
      topByImpressions,
      primaryJobRows: [...byPrimaryJob.entries()]
        .sort((a, b) => b[1] - a[1])
        .map(([key, value]) => ({ key, value })),
      contentObjectRows: [...byContentObject.entries()]
        .sort((a, b) => b[1] - a[1])
        .map(([key, value]) => ({ key, value })),
    };
  }, [allContent, user.createdAt]);

  const postedByDay = useMemo(() => {
    const m = new Map<string, ContentApiPayload[]>();
    for (const c of allContent) {
      const d = parseContentDate(c);
      const k = dayKey(d);
      const list = m.get(k) ?? [];
      list.push(c);
      m.set(k, list);
    }
    return m;
  }, [allContent]);

  const postedCalendarDays = useMemo(() => {
    const start = startOfWeek(startOfMonth(postedMonth), { weekStartsOn: 0 });
    const end = endOfWeek(endOfMonth(postedMonth), { weekStartsOn: 0 });
    return eachDayOfInterval({ start, end });
  }, [postedMonth]);

  const loadPlan = useCallback(async () => {
    if (!userId || !planMonth) return;
    setPlanLoading(true);
    setPlanError(null);
    try {
      const q = new URLSearchParams({ userId, month: planMonth });
      const res = await fetch(`/api/content-plan?${q}`);
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Failed to load plan");
      setPlanRows(Array.isArray(data.contentPlans) ? data.contentPlans : []);
    } catch (e) {
      setPlanError(e instanceof Error ? e.message : "Error");
      setPlanRows([]);
    } finally {
      setPlanLoading(false);
    }
  }, [userId, planMonth]);

  useEffect(() => {
    if (tab === "plan") void loadPlan();
  }, [tab, loadPlan]);

  const planByDay = useMemo(() => {
    const m = new Map<string, PlanRow[]>();
    for (const p of planRows) {
      const d = parseISO(p.scheduledDate);
      if (Number.isNaN(d.getTime())) continue;
      const k = dayKey(d);
      const list = m.get(k) ?? [];
      list.push(p);
      m.set(k, list);
    }
    return m;
  }, [planRows]);

  const planMonthDate = useMemo(() => {
    const [y, mo] = planMonth.split("-").map(Number);
    if (!y || !mo) return new Date();
    return new Date(y, mo - 1, 1);
  }, [planMonth]);

  const planCalendarDays = useMemo(() => {
    const start = startOfWeek(startOfMonth(planMonthDate), { weekStartsOn: 0 });
    const end = endOfWeek(endOfMonth(planMonthDate), { weekStartsOn: 0 });
    return eachDayOfInterval({ start, end });
  }, [planMonthDate]);

  const recentTotalPages = Math.max(
    1,
    Math.ceil(sortedContent.length / RECENT_PAGE),
  );
  const recentSlice = useMemo(() => {
    const p = Math.min(recentPage, recentTotalPages);
    const start = (p - 1) * RECENT_PAGE;
    return sortedContent.slice(start, start + RECENT_PAGE);
  }, [sortedContent, recentPage, recentTotalPages]);

  useEffect(() => {
    setRecentPage(1);
  }, [allContent.length, userId]);

  const tabMeta = TABS.find((t) => t.id === tab);

  const totalFollowersTracked = user.followers.reduce(
    (s, f) => s + (f.count ?? 0),
    0,
  );

  const pc = periodComparison;
  const pb = periodBounds;
  const avgEngPerPostCur =
    pc.current.posts > 0
      ? engagementActions(pc.current) / pc.current.posts
      : 0;
  const avgEngPerPostPrev =
    pc.previous.posts > 0
      ? engagementActions(pc.previous) / pc.previous.posts
      : 0;
  const avgViewsPerPostCur =
    pc.current.posts > 0 ? pc.current.views / pc.current.posts : 0;
  const avgViewsPerPostPrev =
    pc.previous.posts > 0 ? pc.previous.views / pc.previous.posts : 0;

  return (
    <section className="overflow-hidden rounded-xl border border-zinc-800 bg-zinc-900/40">
      <div className="border-b border-zinc-800 px-4 py-3">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <h2 className="text-sm font-semibold uppercase tracking-wide text-zinc-400">
              Content & analytics
            </h2>
            <p className="mt-1 max-w-3xl text-xs leading-relaxed text-zinc-500">
              {tabMeta?.description}
            </p>
          </div>
          <Link
            href={`/admin/content?userId=${encodeURIComponent(userId)}`}
            className="shrink-0 text-xs text-sky-400 hover:text-sky-300"
          >
            Open in Content →
          </Link>
        </div>
        <div
          className="mt-4 flex flex-wrap gap-1 rounded-lg border border-zinc-800/80 bg-zinc-950/50 p-1"
          role="tablist"
        >
          {TABS.map((t) => (
            <button
              key={t.id}
              type="button"
              role="tab"
              aria-selected={tab === t.id}
              onClick={() => setTab(t.id)}
              className={`rounded-md px-3 py-2 text-xs font-medium transition-colors ${
                tab === t.id
                  ? "bg-zinc-800 text-zinc-100 shadow-sm"
                  : "text-zinc-500 hover:bg-zinc-800/60 hover:text-zinc-300"
              }`}
            >
              {t.label}
            </button>
          ))}
        </div>
      </div>

      <div className="p-4">
        {tab === "overview" && (
          <div className="space-y-8">
            <DateRangeSelect
              value={rangeDays}
              onChange={setRangeDays}
              currentStart={pb.currentStart}
              currentEnd={pb.currentEnd}
              previousStart={pb.previousStart}
              previousEnd={pb.previousEnd}
            />

            <div>
              <h3 className="text-xs font-semibold uppercase tracking-wide text-zinc-500">
                Period performance
              </h3>
              <p className="mt-1 text-[11px] text-zinc-600">
                Metrics below use post publish dates within the selected range. Rate
                change compares this period to the immediately preceding period of the
                same length.
              </p>
              <div className="mt-3 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
                <PeriodStatCard
                  label="Views (impressions)"
                  value={pc.current.views.toLocaleString()}
                  deltaPct={pc.deltas.views}
                  subtitle="Sum of impressions on posts in range."
                />
                <PeriodStatCard
                  label="Likes"
                  value={pc.current.likes.toLocaleString()}
                  deltaPct={pc.deltas.likes}
                />
                <PeriodStatCard
                  label="Comments"
                  value={pc.current.comments.toLocaleString()}
                  deltaPct={pc.deltas.comments}
                  subtitle="Stored as replies in data."
                />
                <PeriodStatCard
                  label="Saved"
                  value={pc.current.saved.toLocaleString()}
                  deltaPct={pc.deltas.saved}
                />
                <PeriodStatCard
                  label="Shares"
                  value={pc.current.shares.toLocaleString()}
                  deltaPct={pc.deltas.shares}
                  subtitle="Stored as reposts."
                />
                <PeriodStatCard
                  label="Followers gained"
                  value={
                    pc.current.followerGain >= 0
                      ? `+${pc.current.followerGain.toLocaleString()}`
                      : pc.current.followerGain.toLocaleString()
                  }
                  deltaPct={pc.deltas.followerGain}
                  subtitle="From followerGain on posts in range."
                />
                <PeriodStatCard
                  label="Posts"
                  value={pc.current.posts.toLocaleString()}
                  deltaPct={pc.deltas.posts}
                />
                <PeriodStatCard
                  label="Engagement actions"
                  value={engagementActions(pc.current).toLocaleString()}
                  deltaPct={pc.deltas.engagementActions}
                  subtitle="Likes + comments + shares + saved."
                />
                <PeriodEngagementRateCard
                  curRate={pc.curEngagementRate}
                  prevRate={pc.prevEngagementRate}
                  rateDeltaPP={pc.rateDeltaPP}
                  deltaPct={pc.deltas.engagementRate}
                />
              </div>
            </div>

            <div>
              <h3 className="text-xs font-semibold uppercase tracking-wide text-zinc-500">
                Lifetime snapshot (loaded sample)
              </h3>
              <div className="mt-3 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
                <StatCard
                  label="Total content (API)"
                  value={contentTotal.toLocaleString()}
                  hint={`Loaded ${allContent.length.toLocaleString()} rows for charts (max 500 per request).`}
                />
                <StatCard
                  label="Total impressions (loaded)"
                  value={analytics.impressions.toLocaleString()}
                  hint="All-time sum across loaded posts."
                />
                <StatCard
                  label="Avg impressions / post (loaded)"
                  value={Math.round(analytics.avgImpressions).toLocaleString()}
                  hint="Lifetime average on loaded sample."
                />
                <StatCard
                  label="Avg views / post (selected period)"
                  value={avgViewsPerPostCur.toFixed(1)}
                  hint="Mean impressions per post in the selected date range."
                  deltaPct={pctChangeVsPrior(avgViewsPerPostPrev, avgViewsPerPostCur)}
                />
                <StatCard
                  label="Avg engagement / post (selected period)"
                  value={avgEngPerPostCur.toFixed(1)}
                  hint="Mean engagement actions per post in the selected range."
                  deltaPct={pctChangeVsPrior(avgEngPerPostPrev, avgEngPerPostCur)}
                />
                <StatCard
                  label="Posts (last 30 days, loaded)"
                  value={analytics.postsLast30.toLocaleString()}
                  hint="Count of posts with publish date in the last 30 days."
                  deltaPct={pctChangeVsPrior(
                    last30dPostCounts.previous,
                    last30dPostCounts.current,
                  )}
                  deltaHint="Vs prior 30 calendar days."
                />
              </div>
            </div>

            <div className="grid gap-6 lg:grid-cols-2">
              <div className="rounded-lg border border-zinc-800 bg-zinc-950/30 p-4">
                <h3 className="text-xs font-semibold uppercase tracking-wide text-zinc-500">
                  Activity & tenure
                </h3>
                <dl className="mt-4 space-y-3 text-sm">
                  <div className="flex justify-between gap-4">
                    <dt className="text-zinc-500">Account created</dt>
                    <dd className="text-right text-zinc-200">
                      {formatIso(user.createdAt)}
                    </dd>
                  </div>
                  <div className="flex justify-between gap-4">
                    <dt className="text-zinc-500">Tenure</dt>
                    <dd className="text-right text-zinc-200">
                      {analytics.tenureDays != null
                        ? `${analytics.tenureDays.toLocaleString()} days`
                        : "—"}
                    </dd>
                  </div>
                  <div className="flex justify-between gap-4">
                    <dt className="text-zinc-500">First post (loaded)</dt>
                    <dd className="text-right text-zinc-200">
                      {analytics.first ? formatIso(analytics.first.toISOString()) : "—"}
                    </dd>
                  </div>
                  <div className="flex justify-between gap-4">
                    <dt className="text-zinc-500">Latest post (loaded)</dt>
                    <dd className="text-right text-zinc-200">
                      {analytics.last ? formatIso(analytics.last.toISOString()) : "—"}
                    </dd>
                  </div>
                  <div className="flex justify-between gap-4">
                    <dt className="text-zinc-500">Follower snapshot (sum)</dt>
                    <dd className="text-right tabular-nums text-zinc-200">
                      {totalFollowersTracked.toLocaleString()}
                    </dd>
                  </div>
                  <div className="flex justify-between gap-4 border-t border-zinc-800/80 pt-3">
                    <dt className="text-zinc-500">
                      Followers gained (selected range)
                    </dt>
                    <dd className="text-right tabular-nums text-emerald-400/90">
                      +{pc.current.followerGain.toLocaleString()}
                      <span className={`ml-2 text-xs ${formatPctDelta(pc.deltas.followerGain).className}`}>
                        {" "}
                        ({formatPctDelta(pc.deltas.followerGain).text} vs prior)
                      </span>
                    </dd>
                  </div>
                  <div className="flex justify-between gap-4">
                    <dt className="text-zinc-500">
                      Cumulative follower gain (loaded)
                    </dt>
                    <dd className="text-right tabular-nums text-emerald-400/90">
                      +{analytics.followerGain.toLocaleString()}
                    </dd>
                  </div>
                </dl>
              </div>

              <div className="rounded-lg border border-zinc-800 bg-zinc-950/30 p-4">
                <h3 className="text-xs font-semibold uppercase tracking-wide text-zinc-500">
                  Engagement mix (selected period)
                </h3>
                <dl className="mt-4 grid grid-cols-2 gap-3 text-sm">
                  <MetricPillWithDelta
                    label="Likes"
                    value={pc.current.likes}
                    deltaPct={pc.deltas.likes}
                  />
                  <MetricPillWithDelta
                    label="Comments"
                    value={pc.current.comments}
                    deltaPct={pc.deltas.comments}
                  />
                  <MetricPillWithDelta
                    label="Shares"
                    value={pc.current.shares}
                    deltaPct={pc.deltas.shares}
                  />
                  <MetricPillWithDelta
                    label="Saved"
                    value={pc.current.saved}
                    deltaPct={pc.deltas.saved}
                  />
                </dl>
                <p className="mt-4 text-xs text-zinc-600">
                  Avg engagement actions / post (period):{" "}
                  <span className="tabular-nums text-zinc-400">
                    {avgEngPerPostCur.toFixed(1)}
                  </span>
                  <span
                    className={`ml-2 tabular-nums ${formatPctDelta(pctChangeVsPrior(avgEngPerPostPrev, avgEngPerPostCur)).className}`}
                  >
                    (
                    {
                      formatPctDelta(
                        pctChangeVsPrior(avgEngPerPostPrev, avgEngPerPostCur),
                      ).text
                    }{" "}
                    vs prior)
                  </span>
                </p>
              </div>
            </div>

            <div className="grid gap-6 lg:grid-cols-2">
              <div className="min-h-[260px] rounded-lg border border-zinc-800 bg-zinc-950/30 p-4">
                <h3 className="text-xs font-semibold uppercase tracking-wide text-zinc-500">
                  Posts per month (last 12)
                </h3>
                <div className="mt-4 h-[220px] w-full">
                  <ResponsiveContainer width="100%" height="100%">
                    <LineChart data={analytics.monthlyPosts}>
                      <CartesianGrid stroke="rgba(255,255,255,0.06)" vertical={false} />
                      <XAxis
                        dataKey="label"
                        tick={{ fill: "#71717a", fontSize: 10 }}
                        tickLine={false}
                        axisLine={{ stroke: "rgba(255,255,255,0.08)" }}
                      />
                      <YAxis
                        tick={{ fill: "#71717a", fontSize: 10 }}
                        tickLine={false}
                        axisLine={false}
                        allowDecimals={false}
                      />
                      <Tooltip {...chartTooltip} />
                      <Line
                        type="monotone"
                        dataKey="posts"
                        stroke="#38bdf8"
                        strokeWidth={2}
                        dot={{ r: 3, fill: "#38bdf8" }}
                        activeDot={{ r: 5 }}
                      />
                    </LineChart>
                  </ResponsiveContainer>
                </div>
              </div>

              <div className="min-h-[260px] rounded-lg border border-zinc-800 bg-zinc-950/30 p-4">
                <h3 className="text-xs font-semibold uppercase tracking-wide text-zinc-500">
                  Impressions by platform (selected period)
                </h3>
                <div className="mt-4 h-[220px] w-full">
                  {periodPlatformChart.length === 0 ? (
                    <p className="py-12 text-center text-sm text-zinc-600">
                      No posts in this period with platform data.
                    </p>
                  ) : (
                    <ResponsiveContainer width="100%" height="100%">
                      <BarChart data={periodPlatformChart} layout="vertical">
                        <CartesianGrid stroke="rgba(255,255,255,0.06)" horizontal={false} />
                        <XAxis type="number" tick={{ fill: "#71717a", fontSize: 10 }} />
                        <YAxis
                          type="category"
                          dataKey="platform"
                          width={88}
                          tick={{ fill: "#a1a1aa", fontSize: 10 }}
                        />
                        <Tooltip {...chartTooltip} />
                        <Bar dataKey="impressions" fill="#a78bfa" radius={[0, 4, 4, 0]} />
                      </BarChart>
                    </ResponsiveContainer>
                  )}
                </div>
              </div>
            </div>

            {analytics.topicChart.length > 0 && (
              <div className="min-h-[240px] rounded-lg border border-zinc-800 bg-zinc-950/30 p-4">
                <h3 className="text-xs font-semibold uppercase tracking-wide text-zinc-500">
                  Topic domain (top)
                </h3>
                <div className="mt-4 h-[200px] w-full">
                  <ResponsiveContainer width="100%" height="100%">
                    <BarChart data={analytics.topicChart}>
                      <CartesianGrid stroke="rgba(255,255,255,0.06)" vertical={false} />
                      <XAxis
                        dataKey="name"
                        tick={{ fill: "#71717a", fontSize: 9 }}
                        interval={0}
                        angle={-25}
                        textAnchor="end"
                        height={70}
                      />
                      <YAxis
                        tick={{ fill: "#71717a", fontSize: 10 }}
                        allowDecimals={false}
                      />
                      <Tooltip {...chartTooltip} />
                      <Bar dataKey="posts" fill="#2dd4bf" radius={[4, 4, 0, 0]} />
                    </BarChart>
                  </ResponsiveContainer>
                </div>
              </div>
            )}

            <div>
              <h3 className="text-xs font-semibold uppercase tracking-wide text-zinc-500">
                Top posts by impressions (selected period)
              </h3>
              <div className="mt-3 overflow-x-auto rounded-lg border border-zinc-800">
                <table className="w-full min-w-[36rem] text-left text-sm">
                  <thead>
                    <tr className="border-b border-zinc-800 text-zinc-500">
                      <th className="px-3 py-2 font-medium">Date</th>
                      <th className="px-3 py-2 font-medium">Platform</th>
                      <th className="px-3 py-2 font-medium">Impressions</th>
                      <th className="px-3 py-2 font-medium">Preview</th>
                      <th className="px-3 py-2 font-medium text-right">Open</th>
                    </tr>
                  </thead>
                  <tbody>
                    {topByImpressionsInPeriod.map((c) => (
                      <tr key={c.id} className="border-b border-zinc-800/80 last:border-0">
                        <td className="whitespace-nowrap px-3 py-2 text-zinc-400">
                          {formatIso(c.date)}
                        </td>
                        <td className="px-3 py-2">
                          <span
                            className={`inline-flex rounded border px-2 py-0.5 text-xs font-medium ${chipClassForPlatform(c.platform ?? "")}`}
                          >
                            {c.platform ?? "—"}
                          </span>
                        </td>
                        <td className="px-3 py-2 tabular-nums text-zinc-200">
                          {c.impressions.toLocaleString()}
                        </td>
                        <td className="max-w-md truncate px-3 py-2 text-zinc-500">
                          {c.text}
                        </td>
                        <td className="px-3 py-2 text-right">
                          <Link
                            href={`/admin/content/${c.id}`}
                            className="text-sky-400 hover:text-sky-300"
                          >
                            View
                          </Link>
                        </td>
                      </tr>
                    ))}
                    {topByImpressionsInPeriod.length === 0 && (
                      <tr>
                        <td colSpan={5} className="px-3 py-8 text-center text-zinc-600">
                          No posts in this period.
                        </td>
                      </tr>
                    )}
                  </tbody>
                </table>
              </div>
            </div>

            <div className="rounded-lg border border-dashed border-zinc-700 bg-zinc-950/20 px-4 py-3 text-xs text-zinc-500">
              <p>
                <span className="font-medium text-zinc-400">Tip:</span> Import or edit
                planned posts in the{" "}
                <Link
                  href="/admin/content-planner"
                  className="text-sky-400 hover:text-sky-300"
                >
                  Content planner
                </Link>
                . The <strong className="text-zinc-400">Content calendar</strong> tab
                shows scheduled rows for the selected month.
              </p>
            </div>
          </div>
        )}

        {tab === "posted" && (
          <div className="space-y-6">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => setPostedMonth((m) => subMonths(m, 1))}
                  className="rounded-lg border border-zinc-700 bg-zinc-900 px-3 py-1.5 text-xs text-zinc-300 hover:bg-zinc-800"
                >
                  ← Prev
                </button>
                <span className="min-w-[10rem] text-center text-sm font-medium text-zinc-200">
                  {format(postedMonth, "MMMM yyyy")}
                </span>
                <button
                  type="button"
                  onClick={() => setPostedMonth((m) => addMonths(m, 1))}
                  className="rounded-lg border border-zinc-700 bg-zinc-900 px-3 py-1.5 text-xs text-zinc-300 hover:bg-zinc-800"
                >
                  Next →
                </button>
                <button
                  type="button"
                  onClick={() => setPostedMonth(startOfMonth(new Date()))}
                  className="rounded-lg border border-zinc-700 px-3 py-1.5 text-xs text-zinc-500 hover:border-zinc-600 hover:text-zinc-300"
                >
                  Today
                </button>
              </div>
              <p className="text-xs text-zinc-500">
                {allContent.length} posts in memory · published dates
              </p>
            </div>

            <CalendarGrid
              days={postedCalendarDays}
              anchorMonth={postedMonth}
              getItemsForDay={(d) => postedByDay.get(dayKey(d)) ?? []}
              onSelectDay={(d) => setSelectedPostedDay(dayKey(d))}
              selectedKey={selectedPostedDay}
            />

            {selectedPostedDay && (
              <div className="rounded-lg border border-zinc-800 bg-zinc-950/40 p-4">
                <div className="flex items-center justify-between gap-2">
                  <h3 className="text-sm font-medium text-zinc-200">
                    {format(parseISO(selectedPostedDay), "EEEE, MMM d, yyyy")}
                  </h3>
                  <button
                    type="button"
                    onClick={() => setSelectedPostedDay(null)}
                    className="text-xs text-zinc-500 hover:text-zinc-300"
                  >
                    Clear
                  </button>
                </div>
                <ul className="mt-3 space-y-2">
                  {(postedByDay.get(selectedPostedDay) ?? []).map((c) => (
                    <li
                      key={c.id}
                      className="flex flex-wrap items-start justify-between gap-2 rounded-md border border-zinc-800/80 bg-zinc-900/50 px-3 py-2 text-sm"
                    >
                      <div className="min-w-0 flex-1">
                        <div className="flex flex-wrap items-center gap-2">
                          <span
                            className={`inline-flex rounded border px-2 py-0.5 text-xs font-medium ${chipClassForPlatform(c.platform ?? "")}`}
                          >
                            {c.platform ?? "—"}
                          </span>
                          <span className="text-xs tabular-nums text-zinc-500">
                            {formatIso(c.date)}
                          </span>
                        </div>
                        <p className="mt-1 line-clamp-2 text-zinc-400">{c.text}</p>
                      </div>
                      <Link
                        href={`/admin/content/${c.id}`}
                        className="shrink-0 text-sky-400 hover:text-sky-300"
                      >
                        View
                      </Link>
                    </li>
                  ))}
                </ul>
                {(postedByDay.get(selectedPostedDay) ?? []).length === 0 && (
                  <p className="text-sm text-zinc-600">No posts on this day.</p>
                )}
              </div>
            )}
          </div>
        )}

        {tab === "plan" && (
          <div className="space-y-6">
            <div className="flex flex-wrap items-end gap-4">
              <label className="block text-xs font-medium text-zinc-500">
                Plan month
                <input
                  type="month"
                  value={planMonth}
                  onChange={(e) => setPlanMonth(e.target.value)}
                  className="mt-1 block rounded-lg border border-zinc-700 bg-zinc-950 px-3 py-2 text-sm text-zinc-200"
                />
              </label>
              <button
                type="button"
                onClick={() => void loadPlan()}
                className="rounded-lg border border-zinc-700 bg-zinc-900 px-3 py-2 text-xs text-zinc-300 hover:bg-zinc-800"
              >
                Refresh plan
              </button>
            </div>

            {planError && (
              <div className="rounded-lg border border-red-900/50 bg-red-950/30 px-3 py-2 text-sm text-red-300">
                {planError}
              </div>
            )}

            {planLoading ? (
              <p className="text-sm text-zinc-500">Loading planned rows…</p>
            ) : (
              <>
                <p className="text-xs text-zinc-500">
                  {planRows.length} planned slot
                  {planRows.length === 1 ? "" : "s"} for {planMonth}. This reflects
                  ContentPlan documents, not published analytics rows.
                </p>
                <CalendarGrid
                  days={planCalendarDays}
                  anchorMonth={planMonthDate}
                  getItemsForDay={(d) => planByDay.get(dayKey(d)) ?? []}
                  renderCell={(items, _day, inMonth) => (
                    <PlanDayCell items={items} inMonth={inMonth} />
                  )}
                />

                <div className="overflow-x-auto rounded-lg border border-zinc-800">
                  <table className="w-full min-w-[48rem] text-left text-sm">
                    <thead>
                      <tr className="border-b border-zinc-800 text-zinc-500">
                        <th className="px-3 py-2 font-medium">When</th>
                        <th className="px-3 py-2 font-medium">Topic</th>
                        <th className="px-3 py-2 font-medium">Format</th>
                        <th className="px-3 py-2 font-medium">Platforms</th>
                        <th className="px-3 py-2 font-medium">Template</th>
                      </tr>
                    </thead>
                    <tbody>
                      {[...planRows]
                        .sort(
                          (a, b) =>
                            parseISO(a.scheduledDate).getTime() -
                            parseISO(b.scheduledDate).getTime(),
                        )
                        .map((row) => (
                          <tr
                            key={row.id}
                            className="border-b border-zinc-800/80 last:border-0"
                          >
                            <td className="whitespace-nowrap px-3 py-2 text-zinc-400">
                              {formatIso(row.scheduledDate)}
                            </td>
                            <td className="max-w-xs px-3 py-2 text-zinc-300">
                              {row.topic ?? "—"}
                            </td>
                            <td className="px-3 py-2 text-zinc-400">
                              {row.postFormat ?? "—"}
                            </td>
                            <td className="px-3 py-2 text-zinc-400">
                              {row.platforms || row.platform || "—"}
                            </td>
                            <td className="px-3 py-2 text-zinc-500">
                              {row.postTemplate || row.patternSlug || "—"}
                            </td>
                          </tr>
                        ))}
                      {planRows.length === 0 && (
                        <tr>
                          <td colSpan={5} className="px-3 py-8 text-center text-zinc-600">
                            No planned rows for this month. Upload a CSV in the content
                            planner or pick another month.
                          </td>
                        </tr>
                      )}
                    </tbody>
                  </table>
                </div>
              </>
            )}
          </div>
        )}

        {tab === "analytics" && (
          <div className="space-y-8">
            <DateRangeSelect
              value={rangeDays}
              onChange={setRangeDays}
              currentStart={pb.currentStart}
              currentEnd={pb.currentEnd}
              previousStart={pb.previousStart}
              previousEnd={pb.previousEnd}
            />

            <div>
              <h3 className="text-xs font-semibold uppercase tracking-wide text-zinc-500">
                Period metrics
              </h3>
              <div className="mt-3 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
                <PeriodStatCard
                  label="Views (impressions)"
                  value={pc.current.views.toLocaleString()}
                  deltaPct={pc.deltas.views}
                />
                <PeriodStatCard
                  label="Likes"
                  value={pc.current.likes.toLocaleString()}
                  deltaPct={pc.deltas.likes}
                />
                <PeriodStatCard
                  label="Comments"
                  value={pc.current.comments.toLocaleString()}
                  deltaPct={pc.deltas.comments}
                  subtitle="Replies in data."
                />
                <PeriodStatCard
                  label="Saved"
                  value={pc.current.saved.toLocaleString()}
                  deltaPct={pc.deltas.saved}
                />
                <PeriodStatCard
                  label="Shares"
                  value={pc.current.shares.toLocaleString()}
                  deltaPct={pc.deltas.shares}
                  subtitle="Reposts in data."
                />
                <PeriodStatCard
                  label="Followers gained"
                  value={
                    pc.current.followerGain >= 0
                      ? `+${pc.current.followerGain.toLocaleString()}`
                      : pc.current.followerGain.toLocaleString()
                  }
                  deltaPct={pc.deltas.followerGain}
                />
                <PeriodEngagementRateCard
                  curRate={pc.curEngagementRate}
                  prevRate={pc.prevEngagementRate}
                  rateDeltaPP={pc.rateDeltaPP}
                  deltaPct={pc.deltas.engagementRate}
                />
                <PeriodStatCard
                  label="Posts"
                  value={pc.current.posts.toLocaleString()}
                  deltaPct={pc.deltas.posts}
                />
                <PeriodStatCard
                  label="Engagement actions"
                  value={engagementActions(pc.current).toLocaleString()}
                  deltaPct={pc.deltas.engagementActions}
                />
              </div>
            </div>

            <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
              <StatCard
                label="Posts (loaded)"
                value={allContent.length.toLocaleString()}
                hint={`Server reports ${contentTotal.toLocaleString()} total.`}
              />
              <StatCard
                label="Total impressions (loaded)"
                value={analytics.impressions.toLocaleString()}
                hint="All-time on loaded sample."
              />
              <StatCard
                label="Engagement rate (loaded)"
                value={`${analytics.engagementRate.toFixed(2)}%`}
                hint="Lifetime: engagement ÷ impressions."
              />
              <StatCard
                label="Avg views / post (selected period)"
                value={avgViewsPerPostCur.toFixed(1)}
                hint="Mean impressions per post in the selected range."
                deltaPct={pctChangeVsPrior(avgViewsPerPostPrev, avgViewsPerPostCur)}
              />
            </div>

            <div className="grid gap-6 lg:grid-cols-2">
              <div className="min-h-[280px] rounded-lg border border-zinc-800 bg-zinc-950/30 p-4">
                <h3 className="text-xs font-semibold uppercase tracking-wide text-zinc-500">
                  Platform mix — posts (selected period)
                </h3>
                <div className="mt-4 h-[220px] w-full">
                  {periodPlatformChart.length === 0 ? (
                    <p className="py-12 text-center text-sm text-zinc-600">No data.</p>
                  ) : (
                    <ResponsiveContainer width="100%" height="100%">
                      <PieChart>
                        <Pie
                          data={periodPlatformChart.map((p) => ({
                            name: p.platform,
                            value: p.posts,
                          }))}
                          dataKey="value"
                          nameKey="name"
                          cx="50%"
                          cy="50%"
                          innerRadius={48}
                          outerRadius={80}
                          paddingAngle={2}
                        >
                          {periodPlatformChart.map((_, i) => (
                            <Cell
                              key={i}
                              fill={PIE_COLORS[i % PIE_COLORS.length]}
                              stroke="transparent"
                            />
                          ))}
                        </Pie>
                        <Tooltip {...chartTooltip} />
                      </PieChart>
                    </ResponsiveContainer>
                  )}
                </div>
              </div>

              <div className="min-h-[280px] rounded-lg border border-zinc-800 bg-zinc-950/30 p-4">
                <h3 className="text-xs font-semibold uppercase tracking-wide text-zinc-500">
                  Engagement by platform (selected period)
                </h3>
                <div className="mt-4 h-[220px] w-full">
                  {periodPlatformChart.length === 0 ? (
                    <p className="py-12 text-center text-sm text-zinc-600">No data.</p>
                  ) : (
                    <ResponsiveContainer width="100%" height="100%">
                      <BarChart data={periodPlatformChart}>
                        <CartesianGrid stroke="rgba(255,255,255,0.06)" vertical={false} />
                        <XAxis
                          dataKey="platform"
                          tick={{ fill: "#71717a", fontSize: 10 }}
                        />
                        <YAxis tick={{ fill: "#71717a", fontSize: 10 }} />
                        <Tooltip {...chartTooltip} />
                        <Bar dataKey="engagement" fill="#f472b6" radius={[4, 4, 0, 0]} />
                      </BarChart>
                    </ResponsiveContainer>
                  )}
                </div>
              </div>
            </div>

            <div className="overflow-x-auto rounded-lg border border-zinc-800">
              <table className="w-full min-w-[56rem] text-left text-sm">
                <thead>
                  <tr className="border-b border-zinc-800 text-zinc-500">
                    <th className="px-3 py-2 font-medium">Platform</th>
                    <th className="px-3 py-2 text-right font-medium">Posts</th>
                    <th className="px-3 py-2 text-right font-medium">Impressions</th>
                    <th className="px-3 py-2 text-right font-medium">Avg impr.</th>
                    <th className="px-3 py-2 text-right font-medium">Engagement</th>
                    <th className="px-3 py-2 text-right font-medium">Likes</th>
                    <th className="px-3 py-2 text-right font-medium">Replies</th>
                  </tr>
                </thead>
                <tbody>
                  {periodPlatformChart.map((row) => (
                    <tr key={row.platform} className="border-b border-zinc-800/80 last:border-0">
                      <td className="px-3 py-2">
                        <span
                          className={`inline-flex rounded border px-2 py-0.5 text-xs font-medium ${chipClassForPlatform(row.platform)}`}
                        >
                          {row.platform}
                        </span>
                      </td>
                      <td className="px-3 py-2 text-right tabular-nums text-zinc-300">
                        {row.posts}
                      </td>
                      <td className="px-3 py-2 text-right tabular-nums text-zinc-300">
                        {row.impressions.toLocaleString()}
                      </td>
                      <td className="px-3 py-2 text-right tabular-nums text-zinc-400">
                        {row.avgImpressions.toLocaleString()}
                      </td>
                      <td className="px-3 py-2 text-right tabular-nums text-zinc-300">
                        {row.engagement.toLocaleString()}
                      </td>
                      <td className="px-3 py-2 text-right tabular-nums text-zinc-500">
                        {periodByPlatformMap.get(row.platform)?.likes ?? 0}
                      </td>
                      <td className="px-3 py-2 text-right tabular-nums text-zinc-500">
                        {periodByPlatformMap.get(row.platform)?.replies ?? 0}
                      </td>
                    </tr>
                  ))}
                  {periodPlatformChart.length === 0 && (
                    <tr>
                      <td colSpan={7} className="px-3 py-8 text-center text-zinc-600">
                        No posts in this period.
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>

            <div className="grid gap-6 lg:grid-cols-2">
              <div>
                <h3 className="text-xs font-semibold uppercase tracking-wide text-zinc-500">
                  Primary job (distribution)
                </h3>
                <KeyValueTable
                  rows={analytics.primaryJobRows}
                  empty="No primary_job set on loaded posts."
                />
              </div>
              <div>
                <h3 className="text-xs font-semibold uppercase tracking-wide text-zinc-500">
                  Content object (distribution)
                </h3>
                <KeyValueTable
                  rows={analytics.contentObjectRows}
                  empty="No content_object set on loaded posts."
                />
              </div>
            </div>
          </div>
        )}

        {tab === "patterns" && (
          <div className="space-y-8">
            <div className="flex flex-wrap items-start justify-between gap-4">
              <p className="max-w-2xl text-xs leading-relaxed text-zinc-500">
                Buckets are derived from each post’s{" "}
                <code className="rounded bg-zinc-900 px-1 py-0.5 font-mono text-zinc-400">
                  primary_format_mechanic
                </code>
                : library patterns match first, then standalone format scaffolds (
                <code className="font-mono text-zinc-500">lr_format_*</code>
                ), then any other value is listed as unmapped. Based on up to 500
                loaded rows; server total is {contentTotal.toLocaleString()} posts.
              </p>
              <Link
                href="/admin/patterns"
                className="shrink-0 text-xs text-sky-400 hover:text-sky-300"
              >
                Open full pattern library →
              </Link>
            </div>

            <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
              <StatCard
                label="Posts in view"
                value={allContent.length.toLocaleString()}
                hint="Loaded sample used for this tab."
              />
              <StatCard
                label="Library patterns used"
                value={patternLibraryUsage
                  .filter((r) => r.kind === "pattern")
                  .length.toLocaleString()}
                hint="Distinct LR patterns with ≥1 post."
              />
              <StatCard
                label="Format-only scaffolds"
                value={patternLibraryUsage
                  .filter((r) => r.kind === "format")
                  .length.toLocaleString()}
                hint="lr_format_* rows recognized in the library."
              />
              <StatCard
                label="Unmapped / empty"
                value={patternLibraryUsage
                  .filter((r) => r.kind === "unmapped")
                  .reduce((s, r) => s + r.posts, 0)
                  .toLocaleString()}
                hint="Posts with missing or unknown mechanic."
              />
            </div>

            <div className="min-h-[280px] rounded-lg border border-zinc-800 bg-zinc-950/30 p-4">
              <h3 className="text-xs font-semibold uppercase tracking-wide text-zinc-500">
                Posts by pattern / format (top 14 buckets)
              </h3>
              <div className="mt-4 h-[240px] w-full">
                {patternLibraryChartData.length === 0 ? (
                  <p className="py-12 text-center text-sm text-zinc-600">
                    No content loaded for this user.
                  </p>
                ) : (
                  <ResponsiveContainer width="100%" height="100%">
                    <BarChart data={patternLibraryChartData} layout="vertical">
                      <CartesianGrid stroke="rgba(255,255,255,0.06)" horizontal={false} />
                      <XAxis type="number" tick={{ fill: "#71717a", fontSize: 10 }} />
                      <YAxis
                        type="category"
                        dataKey="name"
                        width={120}
                        tick={{ fill: "#a1a1aa", fontSize: 9 }}
                      />
                      <Tooltip {...chartTooltip} />
                      <Bar dataKey="posts" fill="#38bdf8" radius={[0, 4, 4, 0]} />
                    </BarChart>
                  </ResponsiveContainer>
                )}
              </div>
            </div>

            <div className="overflow-x-auto rounded-lg border border-zinc-800">
              <table className="w-full min-w-[48rem] text-left text-sm">
                <thead>
                  <tr className="border-b border-zinc-800 text-zinc-500">
                    <th className="px-3 py-2 font-medium">Bucket</th>
                    <th className="px-3 py-2 font-medium">Type</th>
                    <th className="px-3 py-2 font-medium">Slug / ref</th>
                    <th className="px-3 py-2 text-right font-medium">Posts</th>
                    <th className="px-3 py-2 text-right font-medium">Impressions</th>
                    <th className="px-3 py-2 text-right font-medium">Likes</th>
                  </tr>
                </thead>
                <tbody>
                  {patternLibraryUsage.map((row) => (
                    <tr
                      key={row.key}
                      className="border-b border-zinc-800/80 last:border-0"
                    >
                      <td className="max-w-xs px-3 py-2 text-zinc-200">
                        {row.label}
                      </td>
                      <td className="px-3 py-2">
                        <span
                          className={`inline-flex rounded border px-2 py-0.5 text-xs font-medium ${
                            row.kind === "pattern"
                              ? "border-sky-800/60 bg-sky-950/40 text-sky-300"
                              : row.kind === "format"
                                ? "border-violet-800/60 bg-violet-950/40 text-violet-300"
                                : "border-zinc-700 bg-zinc-900/60 text-zinc-400"
                          }`}
                        >
                          {row.kind === "pattern"
                            ? "Pattern"
                            : row.kind === "format"
                              ? "Format"
                              : "Unmapped"}
                        </span>
                      </td>
                      <td className="max-w-[14rem] truncate px-3 py-2 font-mono text-xs text-zinc-500">
                        {row.slugHint ?? "—"}
                      </td>
                      <td className="px-3 py-2 text-right tabular-nums text-zinc-300">
                        {row.posts}
                      </td>
                      <td className="px-3 py-2 text-right tabular-nums text-zinc-400">
                        {row.impressions.toLocaleString()}
                      </td>
                      <td className="px-3 py-2 text-right tabular-nums text-zinc-400">
                        {row.likes.toLocaleString()}
                      </td>
                    </tr>
                  ))}
                  {patternLibraryUsage.length === 0 && (
                    <tr>
                      <td colSpan={6} className="px-3 py-8 text-center text-zinc-600">
                        No rows.
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>

            <div>
              <div className="flex flex-wrap items-end justify-between gap-3">
                <label className="block text-xs font-medium text-zinc-500">
                  Filter content list
                  <select
                    value={patternLibraryFilter}
                    onChange={(e) =>
                      setPatternLibraryFilter(
                        e.target.value as "all" | string,
                      )
                    }
                    className="mt-1 block min-w-[16rem] rounded-lg border border-zinc-700 bg-zinc-950 px-3 py-2 text-sm text-zinc-200"
                  >
                    <option value="all">All loaded posts ({allContent.length})</option>
                    {patternLibraryUsage.map((row) => (
                      <option key={row.key} value={row.key}>
                        {row.label} ({row.posts})
                      </option>
                    ))}
                  </select>
                </label>
                <p className="text-xs text-zinc-600">
                  Showing {filteredPatternContent.length} post
                  {filteredPatternContent.length === 1 ? "" : "s"}
                </p>
              </div>
              <div className="mt-4 overflow-x-auto rounded-lg border border-zinc-800">
                <table className="w-full min-w-[56rem] text-left text-sm">
                  <thead>
                    <tr className="border-b border-zinc-800 text-zinc-500">
                      <th className="px-3 py-2 font-medium">Published</th>
                      <th className="px-3 py-2 font-medium">Platform</th>
                      <th className="px-3 py-2 font-medium">Pattern / format</th>
                      <th className="px-3 py-2 font-medium">Mechanic</th>
                      <th className="px-3 py-2 font-medium">Preview</th>
                      <th className="px-3 py-2 text-right font-medium">Impr.</th>
                      <th className="px-3 py-2 text-right font-medium">Action</th>
                    </tr>
                  </thead>
                  <tbody>
                    {filteredPatternContent.map((c) => {
                      const b = bucketForContent(c);
                      return (
                        <tr
                          key={c.id}
                          className="border-b border-zinc-800/80 last:border-0"
                        >
                          <td className="whitespace-nowrap px-3 py-2 text-zinc-400">
                            {formatIso(c.date)}
                          </td>
                          <td className="px-3 py-2">
                            <span
                              className={`inline-flex rounded border px-2 py-0.5 text-xs font-medium ${chipClassForPlatform(c.platform ?? "")}`}
                            >
                              {c.platform ?? "—"}
                            </span>
                          </td>
                          <td className="px-3 py-2 text-zinc-300">{b.label}</td>
                          <td className="max-w-[12rem] truncate px-3 py-2 font-mono text-xs text-zinc-500">
                            {c.primary_format_mechanic ?? "—"}
                          </td>
                          <td className="max-w-md truncate px-3 py-2 text-zinc-500">
                            {c.text}
                          </td>
                          <td className="px-3 py-2 text-right tabular-nums text-zinc-400">
                            {c.impressions.toLocaleString()}
                          </td>
                          <td className="px-3 py-2 text-right">
                            <Link
                              href={`/admin/content/${c.id}`}
                              className="text-sky-400 hover:text-sky-300"
                            >
                              View
                            </Link>
                          </td>
                        </tr>
                      );
                    })}
                    {filteredPatternContent.length === 0 && (
                      <tr>
                        <td colSpan={7} className="px-3 py-8 text-center text-zinc-600">
                          No posts in this filter.
                        </td>
                      </tr>
                    )}
                  </tbody>
                </table>
              </div>
            </div>
          </div>
        )}

        {tab === "recent" && (
          <div className="space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-zinc-500">
              <span>
                Showing {(recentPage - 1) * RECENT_PAGE + 1}–
                {Math.min(recentPage * RECENT_PAGE, sortedContent.length)} of{" "}
                {sortedContent.length} (loaded)
              </span>
              <div className="flex gap-2">
                <button
                  type="button"
                  disabled={recentPage <= 1}
                  onClick={() => setRecentPage((p) => Math.max(1, p - 1))}
                  className="rounded border border-zinc-700 px-2 py-1 text-zinc-400 hover:bg-zinc-800 disabled:opacity-40"
                >
                  Previous
                </button>
                <button
                  type="button"
                  disabled={recentPage >= recentTotalPages}
                  onClick={() =>
                    setRecentPage((p) => Math.min(recentTotalPages, p + 1))
                  }
                  className="rounded border border-zinc-700 px-2 py-1 text-zinc-400 hover:bg-zinc-800 disabled:opacity-40"
                >
                  Next
                </button>
              </div>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full min-w-[56rem] text-left text-sm">
                <thead>
                  <tr className="border-b border-zinc-800 text-zinc-500">
                    <th className="px-3 py-2 font-medium">Published</th>
                    <th className="px-3 py-2 font-medium">Platform</th>
                    <th className="px-3 py-2 font-medium">Preview</th>
                    <th className="px-3 py-2 text-right font-medium">Impr.</th>
                    <th className="px-3 py-2 text-right font-medium">Like</th>
                    <th className="px-3 py-2 text-right font-medium">Reply</th>
                    <th className="px-3 py-2 text-right font-medium">Repost</th>
                    <th className="px-3 py-2 text-right font-medium">Save</th>
                    <th className="px-3 py-2 font-medium">URL</th>
                    <th className="px-3 py-2 text-right font-medium">Action</th>
                  </tr>
                </thead>
                <tbody>
                  {recentSlice.map((c) => (
                    <tr key={c.id} className="border-b border-zinc-800/80 last:border-0">
                      <td className="whitespace-nowrap px-3 py-2 text-zinc-400">
                        {formatIso(c.date)}
                      </td>
                      <td className="px-3 py-2 text-zinc-300">{c.platform ?? "—"}</td>
                      <td className="max-w-xs truncate px-3 py-2 text-zinc-500">
                        {c.text}
                      </td>
                      <td className="px-3 py-2 text-right tabular-nums text-zinc-400">
                        {c.impressions}
                      </td>
                      <td className="px-3 py-2 text-right tabular-nums text-zinc-500">
                        {c.likes}
                      </td>
                      <td className="px-3 py-2 text-right tabular-nums text-zinc-500">
                        {c.replies}
                      </td>
                      <td className="px-3 py-2 text-right tabular-nums text-zinc-500">
                        {c.reposts}
                      </td>
                      <td className="px-3 py-2 text-right tabular-nums text-zinc-500">
                        {c.saves}
                      </td>
                      <td className="max-w-[8rem] truncate px-3 py-2">
                        {c.url ? (
                          <a
                            href={c.url}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="text-sky-400 hover:text-sky-300"
                          >
                            Link
                          </a>
                        ) : (
                          "—"
                        )}
                      </td>
                      <td className="px-3 py-2 text-right">
                        <Link
                          href={`/admin/content/${c.id}`}
                          className="text-sky-400 hover:text-sky-300"
                        >
                          View
                        </Link>
                      </td>
                    </tr>
                  ))}
                  {recentSlice.length === 0 && (
                    <tr>
                      <td colSpan={10} className="px-3 py-8 text-center text-zinc-600">
                        No content for this user.
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
          </div>
        )}
      </div>
    </section>
  );
}

function StatCard({
  label,
  value,
  hint,
  deltaPct,
  deltaHint,
}: {
  label: string;
  value: string;
  hint: string;
  deltaPct?: number | null;
  deltaHint?: string;
}) {
  const d =
    deltaPct !== undefined ? formatPctDelta(deltaPct) : null;
  return (
    <div className="rounded-lg border border-zinc-800 bg-zinc-950/40 p-4">
      <p className="text-xs font-medium text-zinc-500">{label}</p>
      <p className="mt-2 text-2xl font-semibold tabular-nums tracking-tight text-zinc-100">
        {value}
      </p>
      {d ? (
        <p className={`mt-2 text-xs font-medium tabular-nums ${d.className}`}>
          {d.text}{" "}
          <span className="font-normal text-zinc-600">
            {deltaHint ?? "vs prior period"}
          </span>
        </p>
      ) : null}
      <p className="mt-2 text-[11px] leading-snug text-zinc-600">{hint}</p>
    </div>
  );
}

function KeyValueTable({
  rows,
  empty,
}: {
  rows: { key: string; value: number }[];
  empty: string;
}) {
  if (rows.length === 0) {
    return <p className="mt-2 text-sm text-zinc-600">{empty}</p>;
  }
  return (
    <div className="mt-2 max-h-56 overflow-auto rounded-lg border border-zinc-800">
      <table className="w-full text-left text-sm">
        <tbody>
          {rows.map((r) => (
            <tr key={r.key} className="border-b border-zinc-800/80 last:border-0">
              <td className="px-3 py-2 text-zinc-400">{r.key}</td>
              <td className="px-3 py-2 text-right tabular-nums text-zinc-200">
                {r.value}
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

function CalendarGrid<T>({
  days,
  anchorMonth,
  getItemsForDay,
  onSelectDay,
  selectedKey,
  renderCell,
}: {
  days: Date[];
  anchorMonth: Date;
  getItemsForDay: (d: Date) => T[];
  onSelectDay?: (d: Date) => void;
  selectedKey?: string | null;
  renderCell?: (items: T[], day: Date, inMonth: boolean) => ReactNode;
}) {
  const weekLabels = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];
  return (
    <div>
      <div className="mb-2 grid grid-cols-7 gap-1 text-center text-[10px] font-medium uppercase tracking-wide text-zinc-600">
        {weekLabels.map((w) => (
          <div key={w}>{w}</div>
        ))}
      </div>
      <div className="grid grid-cols-7 gap-1">
        {days.map((day) => {
          const inMonth = isSameMonth(day, anchorMonth);
          const items = getItemsForDay(day);
          const k = dayKey(day);
          const selected = selectedKey === k;
          return (
            <button
              key={k}
              type="button"
              onClick={() => onSelectDay?.(day)}
              className={`min-h-[4.5rem] rounded-lg border p-1.5 text-left transition-colors ${
                inMonth
                  ? "border-zinc-800 bg-zinc-950/50 hover:border-zinc-600"
                  : "border-transparent bg-zinc-950/20 opacity-40"
              } ${selected ? "ring-1 ring-sky-500/60" : ""}`}
            >
              <div className="flex items-start justify-between gap-1">
                <span
                  className={`text-xs font-medium tabular-nums ${
                    inMonth ? "text-zinc-200" : "text-zinc-600"
                  }`}
                >
                  {format(day, "d")}
                </span>
                {items.length > 0 && (
                  <span className="rounded bg-sky-950/80 px-1.5 py-0.5 text-[10px] font-medium tabular-nums text-sky-300">
                    {items.length}
                  </span>
                )}
              </div>
              <div className="mt-1">
                {renderCell ? (
                  renderCell(items, day, inMonth)
                ) : (
                  <DefaultDaySnippet items={items as ContentApiPayload[]} inMonth={inMonth} />
                )}
              </div>
            </button>
          );
        })}
      </div>
    </div>
  );
}

function DefaultDaySnippet({
  items,
  inMonth,
}: {
  items: ContentApiPayload[];
  inMonth: boolean;
}) {
  if (!inMonth || items.length === 0) return null;
  const first = items[0];
  return (
    <p className="line-clamp-2 text-[10px] leading-tight text-zinc-500">
      {first.platform ? `${first.platform} · ` : ""}
      {first.text.slice(0, 48)}
      {first.text.length > 48 ? "…" : ""}
    </p>
  );
}

function PlanDayCell({
  items,
  inMonth,
}: {
  items: PlanRow[];
  inMonth: boolean;
}) {
  if (!inMonth || items.length === 0) return null;
  const t = items[0];
  return (
    <p className="line-clamp-3 text-[10px] leading-tight text-zinc-400">
      {t.topic
        ? `${t.topic.slice(0, 40)}${t.topic.length > 40 ? "…" : ""}`
        : t.hookConcept
          ? `${t.hookConcept.slice(0, 40)}${t.hookConcept.length > 40 ? "…" : ""}`
          : "Planned post"}
    </p>
  );
}
