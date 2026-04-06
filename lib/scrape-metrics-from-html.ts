import type { PlatformKey } from "@/lib/platforms";

/** Max body size when scraping full pages for embedded JSON (TikTok, YouTube, etc.). */
export const SCRAPE_HTML_MAX_BYTES = 3_500_000;

export type FlatMetrics = {
  impressions: number;
  likes: number;
  replies: number;
  reposts: number;
  saves: number;
};

export function numOr0(v: unknown): number {
  if (v == null) return 0;
  if (typeof v === "number" && Number.isFinite(v)) {
    return Math.max(0, Math.round(v));
  }
  if (typeof v === "string") {
    const n = parseInt(v.replace(/,/g, ""), 10);
    return Number.isFinite(n) ? Math.max(0, n) : 0;
  }
  return 0;
}

function escapeRegExp(s: string): string {
  return s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

/**
 * Extract JSON from <script id="..."> (used by TikTok and others).
 */
export function extractScriptJsonById(html: string, id: string): unknown | null {
  const re = new RegExp(
    `<script[^>]*\\bid=["']${escapeRegExp(id)}["'][^>]*>([\\s\\S]*?)</script>`,
    "i",
  );
  const m = html.match(re);
  if (!m?.[1]) return null;
  const raw = m[1].trim();
  try {
    return JSON.parse(raw) as unknown;
  } catch {
    return null;
  }
}

function metricsFromTikTokStatsObject(o: Record<string, unknown>): FlatMetrics {
  return {
    impressions: numOr0(o.playCount),
    likes: numOr0(o.diggCount ?? o.heartCount ?? o.likeCount),
    replies: numOr0(o.commentCount),
    reposts: numOr0(o.shareCount),
    saves: numOr0(o.collectCount),
  };
}

function tryExtractTikTokStatsNode(o: Record<string, unknown>): FlatMetrics | null {
  const st = o.stats;
  if (st && typeof st === "object" && !Array.isArray(st)) {
    const s = st as Record<string, unknown>;
    if (
      "playCount" in s &&
      ("diggCount" in s || "heartCount" in s || "likeCount" in s)
    ) {
      return metricsFromTikTokStatsObject(s);
    }
  }
  if (
    "playCount" in o &&
    ("diggCount" in o || "heartCount" in o || "likeCount" in o)
  ) {
    return metricsFromTikTokStatsObject(o);
  }
  return null;
}

function collectTikTokStatsCandidates(obj: unknown, out: FlatMetrics[]): void {
  if (obj && typeof obj === "object" && !Array.isArray(obj)) {
    const o = obj as Record<string, unknown>;
    const m = tryExtractTikTokStatsNode(o);
    if (m) out.push(m);
    for (const v of Object.values(o)) {
      collectTikTokStatsCandidates(v, out);
    }
  } else if (Array.isArray(obj)) {
    for (const v of obj) {
      collectTikTokStatsCandidates(v, out);
    }
  }
}

/** Prefer the stats blob with the highest play count (avoids sidebar / preview zeros). */
export function findTikTokVideoStats(obj: unknown): FlatMetrics | null {
  const candidates: FlatMetrics[] = [];
  collectTikTokStatsCandidates(obj, candidates);
  if (candidates.length === 0) return null;
  return candidates.reduce((best, cur) =>
    cur.impressions >= best.impressions ? cur : best,
  );
}

/** When JSON parse fails or tree shape changes, pull counts from raw HTML. */
function scrapeTikTokMetricsRegex(html: string): FlatMetrics | null {
  const pick = (key: string): string | undefined =>
    html.match(new RegExp(`"${key}"\\s*:\\s*(\\d+)`))?.[1] ??
    html.match(new RegExp(`"${key}"\\s*:\\s*"(\\d+)"`))?.[1];

  const play = pick("playCount");
  const digg =
    pick("diggCount") ?? pick("heartCount") ?? pick("likeCount");
  if (!play && !digg) return null;
  return {
    impressions: numOr0(play),
    likes: numOr0(digg),
    replies: numOr0(pick("commentCount")),
    reposts: numOr0(pick("shareCount")),
    saves: numOr0(pick("collectCount")),
  };
}

function extractBalancedJsonObject(s: string, start: number): string | null {
  if (s[start] !== "{") return null;
  let depth = 0;
  let inString = false;
  let escape = false;
  for (let i = start; i < s.length; i++) {
    const c = s[i];
    if (escape) {
      escape = false;
      continue;
    }
    if (c === "\\" && inString) {
      escape = true;
      continue;
    }
    if (c === '"') {
      inString = !inString;
      continue;
    }
    if (!inString) {
      if (c === "{") depth++;
      if (c === "}") {
        depth--;
        if (depth === 0) return s.slice(start, i + 1);
      }
    }
  }
  return null;
}

function extractYouTubeInitialPlayerResponse(html: string): unknown | null {
  const markers = [
    "var ytInitialPlayerResponse = ",
    "ytInitialPlayerResponse = ",
  ];
  for (const m of markers) {
    const i = html.indexOf(m);
    if (i === -1) continue;
    let jsonStart = i + m.length;
    if (html[jsonStart] === "{") {
      const json = extractBalancedJsonObject(html, jsonStart);
      if (json) {
        try {
          return JSON.parse(json) as unknown;
        } catch {
          /* continue */
        }
      }
    }
  }
  return null;
}

export const emptyMetrics: FlatMetrics = {
  impressions: 0,
  likes: 0,
  replies: 0,
  reposts: 0,
  saves: 0,
};

function metricsFromYoutubeVideoDetails(obj: unknown): FlatMetrics | null {
  if (!obj || typeof obj !== "object") return null;
  const root = obj as { videoDetails?: Record<string, unknown> };
  const vd = root.videoDetails;
  if (!vd) return null;
  return {
    impressions: numOr0(vd.viewCount),
    likes: numOr0(vd.likeCount),
    replies: 0,
    reposts: 0,
    saves: 0,
  };
}

/** Regex fallback when structured parse fails (YouTube embeds stats in many shapes). */
function scrapeYoutubeMetricsRegex(html: string): FlatMetrics | null {
  const vc = html.match(/"viewCount":"(\d+)"/);
  const lc = html.match(/"likeCount":"(\d+)"/);
  const cc = html.match(/"commentCount":"(\d+)"/);
  if (!vc && !lc && !cc) return null;
  return {
    impressions: vc ? numOr0(vc[1]) : 0,
    likes: lc ? numOr0(lc[1]) : 0,
    replies: cc ? numOr0(cc[1]) : 0,
    reposts: 0,
    saves: 0,
  };
}

export function scrapeYoutubeMetricsFromHtml(html: string): FlatMetrics | null {
  const parsed = extractYouTubeInitialPlayerResponse(html);
  const fromVd = parsed ? metricsFromYoutubeVideoDetails(parsed) : null;
  const fromRegex = scrapeYoutubeMetricsRegex(html);
  const merged = mergeMetricsFieldWise(fromVd ?? emptyMetrics, fromRegex ?? emptyMetrics);
  if (!metricsHasAnyPositive(merged)) return null;
  return merged;
}

/**
 * TikTok embeds a large JSON blob; regex `*?` can truncate — use index boundaries.
 */
export function extractTikTokUniversalJson(html: string): unknown | null {
  const markers = [
    'id="__UNIVERSAL_DATA_FOR_REHYDRATION__"',
    "id='__UNIVERSAL_DATA_FOR_REHYDRATION__'",
  ];
  for (const mk of markers) {
    const i = html.indexOf(mk);
    if (i === -1) continue;
    const gt = html.indexOf(">", i);
    if (gt === -1) continue;
    const contentStart = gt + 1;
    const end = html.indexOf("</script>", contentStart);
    if (end === -1) continue;
    const raw = html.slice(contentStart, end).trim();
    try {
      return JSON.parse(raw) as unknown;
    } catch {
      continue;
    }
  }
  return null;
}

export function scrapeTikTokMetricsFromHtml(html: string): FlatMetrics | null {
  const data =
    extractTikTokUniversalJson(html) ??
    extractScriptJsonById(html, "__UNIVERSAL_DATA_FOR_REHYDRATION__");
  const fromTree = data ? findTikTokVideoStats(data) : null;
  const fromRx = scrapeTikTokMetricsRegex(html);
  const merged = mergeMetricsFieldWise(
    fromTree ?? emptyMetrics,
    fromRx ?? emptyMetrics,
  );
  if (!metricsHasAnyPositive(merged)) return null;
  return merged;
}

/**
 * Instagram sometimes embeds JSON with engagement; best-effort.
 */
export function scrapeInstagramMetricsFromHtml(html: string): FlatMetrics | null {
  const m =
    html.match(/"edge_media_preview_like":\{"count":(\d+)\}/) ??
    html.match(/"edge_liked_by":\{"count":(\d+)\}/);
  const cComments =
    html.match(/"edge_media_to_parent_comment":\{"count":(\d+)\}/) ??
    html.match(/"edge_media_to_comment":\{"count":(\d+)\}/);
  const likes = m ? numOr0(m[1]) : 0;
  const replies = cComments ? numOr0(cComments[1]) : 0;
  if (likes === 0 && replies === 0) return null;
  return {
    impressions: 0,
    likes,
    replies,
    reposts: 0,
    saves: 0,
  };
}

/** Regex pass for X when GraphQL blobs appear in HTML (rare; often empty). */
export function scrapeXMetricsFromHtml(html: string): FlatMetrics | null {
  const fav = html.match(/"favorite_count"\s*:\s*(\d+)/);
  const rt = html.match(/"retweet_count"\s*:\s*(\d+)/);
  const rep = html.match(/"reply_count"\s*:\s*(\d+)/);
  const bm = html.match(/"bookmark_count"\s*:\s*(\d+)/);
  const views = html.match(/"view_count"\s*:\s*(\d+)/);
  if (!fav && !rt && !rep && !bm && !views) return null;
  return {
    impressions: views ? numOr0(views[1]) : 0,
    likes: fav ? numOr0(fav[1]) : 0,
    replies: rep ? numOr0(rep[1]) : 0,
    reposts: rt ? numOr0(rt[1]) : 0,
    saves: bm ? numOr0(bm[1]) : 0,
  };
}

export function scrapeMetricsFromHtml(
  html: string,
  platform: PlatformKey,
): FlatMetrics | null {
  switch (platform) {
    case "TikTok":
      return scrapeTikTokMetricsFromHtml(html);
    case "YouTube":
      return scrapeYoutubeMetricsFromHtml(html);
    case "Instagram":
      return scrapeInstagramMetricsFromHtml(html);
    case "X":
      return scrapeXMetricsFromHtml(html);
    default:
      return null;
  }
}

export function mergeMetricsFieldWise(
  a: FlatMetrics,
  b: FlatMetrics,
): FlatMetrics {
  return {
    impressions: a.impressions || b.impressions,
    likes: a.likes || b.likes,
    replies: a.replies || b.replies,
    reposts: a.reposts || b.reposts,
    saves: a.saves || b.saves,
  };
}

export function metricsHasAnyPositive(m: FlatMetrics): boolean {
  return (
    m.impressions > 0 ||
    m.likes > 0 ||
    m.replies > 0 ||
    m.reposts > 0 ||
    m.saves > 0
  );
}
