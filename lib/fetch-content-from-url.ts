import type { PlatformKey } from "@/lib/platforms";
import {
  type FlatMetrics,
  emptyMetrics,
  mergeMetricsFieldWise,
  metricsHasAnyPositive,
  numOr0,
  scrapeMetricsFromHtml,
  SCRAPE_HTML_MAX_BYTES,
} from "@/lib/scrape-metrics-from-html";

const FETCH_TIMEOUT_MS = 18_000;
/** Full-page scrape for metrics (TikTok JSON is large; allow slow responses). */
const SCRAPE_FETCH_TIMEOUT_MS = 45_000;
const MAX_HTML_BYTES = 1_200_000;

export type FetchedContentPreview = {
  url: string;
  platform: PlatformKey;
  externalId?: string;
  text: string;
  date?: string;
  media_url?: string;
  impressions: number;
  likes: number;
  replies: number;
  reposts: number;
  saves: number;
  followerGain: number;
  /** How we resolved text/metadata */
  source: "oembed" | "opengraph" | "hybrid";
  /** False when we parsed any engagement from HTML scraping or platform APIs. */
  metricsEstimated: boolean;
};

function decodeBasicEntities(s: string): string {
  return s
    .replace(/&amp;/g, "&")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'")
    .replace(/&nbsp;/g, " ");
}

function isSafePublicHttpUrl(raw: string): URL | null {
  let u: URL;
  try {
    u = new URL(raw.trim());
  } catch {
    return null;
  }
  if (u.protocol !== "http:" && u.protocol !== "https:") return null;
  const host = u.hostname.toLowerCase();
  if (
    host === "localhost" ||
    host === "0.0.0.0" ||
    host.endsWith(".localhost") ||
    host.endsWith(".local")
  ) {
    return null;
  }
  if (/^\d{1,3}(\.\d{1,3}){3}$/.test(host)) {
    const [a, b] = host.split(".").map(Number);
    if (a === 10) return null;
    if (a === 172 && b >= 16 && b <= 31) return null;
    if (a === 192 && b === 168) return null;
    if (a === 127) return null;
    if (a === 0) return null;
    if (a === 169 && b === 254) return null;
  }
  return u;
}

function hostIncludes(h: string, part: string): boolean {
  return h === part || h.endsWith(`.${part}`);
}

export function detectPlatformFromUrl(u: URL): PlatformKey {
  const h = u.hostname.toLowerCase();
  if (hostIncludes(h, "twitter.com") || hostIncludes(h, "x.com")) return "X";
  if (hostIncludes(h, "linkedin.com")) return "LinkedIn";
  if (hostIncludes(h, "threads.net")) return "Threads";
  if (hostIncludes(h, "tiktok.com")) return "TikTok";
  if (hostIncludes(h, "instagram.com")) return "Instagram";
  if (hostIncludes(h, "facebook.com") || hostIncludes(h, "fb.com"))
    return "Facebook";
  if (hostIncludes(h, "youtube.com") || hostIncludes(h, "youtu.be"))
    return "YouTube";
  if (hostIncludes(h, "twitch.tv")) return "Twitch";
  if (hostIncludes(h, "reddit.com")) return "Reddit";
  if (hostIncludes(h, "telegram.org") || hostIncludes(h, "t.me"))
    return "Telegram";
  if (hostIncludes(h, "whatsapp.com")) return "WhatsApp";
  return "Other";
}

export function extractExternalIdFromUrl(u: URL, platform: PlatformKey): string | undefined {
  const path = u.pathname;
  const q = u.searchParams;

  switch (platform) {
    case "X": {
      const m = path.match(/\/status\/(\d+)/);
      return m?.[1];
    }
    case "LinkedIn": {
      const m =
        path.match(/activity[-:](\d+)/i) ??
        path.match(/urn:li:activity:(\d+)/i) ??
        path.match(/feed\/update\/urn:li:activity:(\d+)/i);
      return m?.[1];
    }
    case "TikTok": {
      const v = path.match(/\/video\/(\d+)/);
      if (v) return v[1];
      const p = path.match(/\/photo\/(\d+)/);
      return p?.[1];
    }
    case "YouTube": {
      const v = q.get("v");
      if (v) return v;
      if (hostIncludes(u.hostname, "youtu.be")) {
        const id = path.replace(/^\//, "").split("/")[0];
        return id || undefined;
      }
      const shorts = path.match(/\/shorts\/([^/?#]+)/);
      if (shorts?.[1]) return shorts[1];
      return undefined;
    }
    case "Instagram": {
      const m = path.match(/\/(p|reel|tv)\/([^/]+)/);
      return m?.[2];
    }
    case "Reddit": {
      const m = path.match(/\/comments\/([^/]+)/);
      return m?.[1];
    }
    default:
      return undefined;
  }
}

/**
 * Short links (vm/vt/t/…) often land on explore without stats. Resolve to
 * canonical /video/… or /photo/… via oEmbed cite, then HEAD redirect fallback.
 */
async function resolveTikTokVideoPageUrl(url: string): Promise<string | null> {
  let parsed: URL;
  try {
    parsed = new URL(url);
  } catch {
    return null;
  }
  const path = parsed.pathname;
  if (/\/video\/\d+/.test(path) || /\/photo\/\d+/.test(path)) {
    return parsed.toString().split("#")[0];
  }

  const oembedEndpoint = `https://www.tiktok.com/oembed?url=${encodeURIComponent(url)}`;
  const oembedRes = await fetchWithTimeout(oembedEndpoint, {
    timeoutMs: 15_000,
    headers: { Accept: "application/json" },
  });
  if (oembedRes.ok) {
    try {
      const j = (await oembedRes.json()) as { html?: string };
      const cite = j.html?.match(/cite="(https:\/\/[^"]+)"/)?.[1];
      if (
        cite &&
        (/\/video\/\d+/.test(cite) || /\/photo\/\d+/.test(cite))
      ) {
        return cite.split("#")[0];
      }
    } catch {
      /* ignore */
    }
  }

  const getRes = await fetchWithTimeout(url, {
    method: "GET",
    redirect: "follow",
    timeoutMs: 15_000,
    headers: {
      Accept: "text/html,application/xhtml+xml;q=0.9,*/*;q=0.8",
      "User-Agent":
        "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36",
    },
  });
  if (!getRes.ok) return null;
  try {
    await getRes.arrayBuffer();
    const fu = new URL(getRes.url);
    if (/\/video\/\d+/.test(fu.pathname) || /\/photo\/\d+/.test(fu.pathname)) {
      return getRes.url.split("#")[0];
    }
  } catch {
    return null;
  }
  return null;
}

async function fetchWithTimeout(
  url: string,
  init: RequestInit & { timeoutMs?: number } = {},
): Promise<Response> {
  const { timeoutMs = FETCH_TIMEOUT_MS, ...rest } = init;
  const ac = new AbortController();
  const t = setTimeout(() => ac.abort(), timeoutMs);
  try {
    return await fetch(url, { ...rest, signal: ac.signal });
  } finally {
    clearTimeout(t);
  }
}

/** X public metrics via FxTwitter (unofficial; may change). */
async function fetchXEngagement(tweetId: string): Promise<FlatMetrics | null> {
  const res = await fetchWithTimeout(
    `https://api.fxtwitter.com/status/${encodeURIComponent(tweetId)}`,
    {
      headers: {
        Accept: "application/json",
        "User-Agent": "LightReachMarketing/1.0",
      },
    },
  );
  if (!res.ok) return null;
  let data: unknown;
  try {
    data = await res.json();
  } catch {
    return null;
  }
  const o = data as { code?: number; tweet?: Record<string, unknown> | null };
  if (o.code !== 200 || !o.tweet) return null;
  const t = o.tweet;
  return {
    impressions: numOr0(t.views),
    likes: numOr0(t.likes),
    replies: numOr0(t.replies),
    reposts: numOr0(t.retweets),
    saves: numOr0(t.bookmarks),
  };
}

/** Reddit public JSON (`/comments/{id}.json`). */
async function fetchRedditEngagement(postId: string): Promise<FlatMetrics | null> {
  const res = await fetchWithTimeout(
    `https://www.reddit.com/comments/${encodeURIComponent(postId)}.json?raw_json=1`,
    {
      headers: {
        Accept: "application/json",
        "User-Agent": "LightReachMarketing/1.0",
      },
    },
  );
  if (!res.ok) return null;
  let data: unknown;
  try {
    data = await res.json();
  } catch {
    return null;
  }
  if (!Array.isArray(data) || data.length === 0) return null;
  const first = data[0] as { data?: { children?: unknown[] } };
  const child = first.data?.children?.[0] as
    | { data?: Record<string, unknown> }
    | undefined;
  const d = child?.data;
  if (!d) return null;
  return {
    impressions: numOr0(d.view_count),
    likes: numOr0(d.ups),
    replies: numOr0(d.num_comments),
    reposts: numOr0(d.num_crossposts),
    saves: 0,
  };
}

/** YouTube Data API v3 — set `YOUTUBE_API_KEY` in env for view/like/comment counts. */
async function fetchYoutubeEngagement(videoId: string): Promise<FlatMetrics | null> {
  const key = process.env.YOUTUBE_API_KEY?.trim();
  if (!key) return null;
  const res = await fetchWithTimeout(
    `https://www.googleapis.com/youtube/v3/videos?part=statistics&id=${encodeURIComponent(videoId)}&key=${encodeURIComponent(key)}`,
    { headers: { Accept: "application/json" } },
  );
  if (!res.ok) return null;
  let data: unknown;
  try {
    data = await res.json();
  } catch {
    return null;
  }
  const items = (data as { items?: { statistics?: Record<string, string> }[] })
    ?.items;
  const stats = items?.[0]?.statistics;
  if (!stats) return null;
  return {
    impressions: numOr0(stats.viewCount),
    likes: numOr0(stats.likeCount),
    replies: numOr0(stats.commentCount),
    reposts: 0,
    saves: 0,
  };
}

function engagementScrapeUrls(platform: PlatformKey, canonicalUrl: string): string[] {
  const out: string[] = [canonicalUrl];
  if (platform !== "TikTok") return out;
  try {
    const u = new URL(canonicalUrl);
    if (u.hostname === "www.tiktok.com" || u.hostname === "tiktok.com") {
      const m = new URL(canonicalUrl);
      m.hostname = "m.tiktok.com";
      out.push(m.toString());
    } else if (u.hostname === "m.tiktok.com") {
      const w = new URL(canonicalUrl);
      w.hostname = "www.tiktok.com";
      out.push(w.toString());
    }
  } catch {
    /* ignore */
  }
  return [...new Set(out)];
}

async function fetchHtmlFull(
  url: string,
  timeoutMs: number = SCRAPE_FETCH_TIMEOUT_MS,
): Promise<string | null> {
  const res = await fetchWithTimeout(url, {
    timeoutMs,
    headers: {
      Accept: "text/html,application/xhtml+xml;q=0.9,*/*;q=0.8",
      "User-Agent":
        "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36",
      "Accept-Language": "en-US,en;q=0.9",
      "Sec-Fetch-Dest": "document",
      "Sec-Fetch-Mode": "navigate",
      "Sec-Fetch-Site": "none",
      "Upgrade-Insecure-Requests": "1",
    },
    redirect: "follow",
  });
  if (!res.ok) return null;
  const buf = await res.arrayBuffer();
  if (buf.byteLength === 0) return null;
  const slice =
    buf.byteLength > SCRAPE_HTML_MAX_BYTES
      ? buf.slice(0, SCRAPE_HTML_MAX_BYTES)
      : buf;
  return new TextDecoder("utf-8", { fatal: false }).decode(slice);
}

/**
 * Engagement: fully resolve scraping + API merges **before** callers use preview text.
 * Tries alternate TikTok hosts and a short retry when the first fetch is empty.
 */
async function fetchEngagementForPlatform(
  platform: PlatformKey,
  externalId: string | undefined,
  canonicalUrl: string,
): Promise<{ metrics: FlatMetrics; hasEngagementData: boolean }> {
  const urls = engagementScrapeUrls(platform, canonicalUrl);
  let bestScrape: FlatMetrics | null = null;

  for (const pageUrl of urls) {
    let html: string | null = null;
    for (let attempt = 0; attempt < 2; attempt++) {
      try {
        html = await fetchHtmlFull(pageUrl);
      } catch {
        html = null;
      }
      if (html) break;
      if (attempt === 0) await new Promise((r) => setTimeout(r, 400));
    }
    if (!html) continue;

    const scraped = scrapeMetricsFromHtml(html, platform);
    if (scraped && metricsHasAnyPositive(scraped)) {
      bestScrape = scraped;
      break;
    }
    if (scraped && !bestScrape) bestScrape = scraped;
  }

  let api: FlatMetrics | null = null;
  if (externalId) {
    try {
      if (platform === "X") api = await fetchXEngagement(externalId);
      else if (platform === "Reddit") api = await fetchRedditEngagement(externalId);
      else if (platform === "YouTube") api = await fetchYoutubeEngagement(externalId);
    } catch {
      /* ignore */
    }
  }

  const merged = mergeMetricsFieldWise(
    bestScrape ?? emptyMetrics,
    api ?? emptyMetrics,
  );
  return {
    metrics: merged,
    hasEngagementData: metricsHasAnyPositive(merged),
  };
}

type OembedJson = {
  title?: string;
  author_name?: string;
  provider_name?: string;
  html?: string;
  thumbnail_url?: string;
};

async function tryOembed(endpoint: string): Promise<OembedJson | null> {
  const res = await fetchWithTimeout(endpoint, {
    headers: {
      Accept: "application/json",
      "User-Agent": "LightReachMarketing/1.0",
    },
  });
  if (!res.ok) return null;
  try {
    return (await res.json()) as OembedJson;
  } catch {
    return null;
  }
}

function textFromOembed(j: OembedJson): string {
  const parts = [j.title, j.author_name].filter(
    (x): x is string => typeof x === "string" && x.trim() !== "",
  );
  const s = parts.join(" — ").trim();
  return s || "Imported post";
}

function extractMetaContent(html: string, key: string): string | undefined {
  const esc = key.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
  const propFirst = new RegExp(
    `<meta[^>]+property=["']${esc}["'][^>]+content=["']([^"']*)["']`,
    "i",
  );
  const propFirst2 = new RegExp(
    `<meta[^>]+content=["']([^"']*)["'][^>]+property=["']${esc}["']`,
    "i",
  );
  const nameFirst = new RegExp(
    `<meta[^>]+name=["']${esc}["'][^>]+content=["']([^"']*)["']`,
    "i",
  );
  const nameFirst2 = new RegExp(
    `<meta[^>]+content=["']([^"']*)["'][^>]+name=["']${esc}["']`,
    "i",
  );
  for (const re of [propFirst, propFirst2, nameFirst, nameFirst2]) {
    const m = html.match(re);
    if (m?.[1]) return decodeBasicEntities(m[1].trim());
  }
  return undefined;
}

async function fetchHtmlHead(url: string): Promise<string | null> {
  const res = await fetchWithTimeout(url, {
    headers: {
      Accept: "text/html,application/xhtml+xml",
      "User-Agent":
        "Mozilla/5.0 (compatible; LightReachMarketing/1.0; +https://example.invalid)",
    },
    redirect: "follow",
  });
  if (!res.ok) return null;
  const reader = res.body?.getReader();
  if (!reader) return null;
  const dec = new TextDecoder();
  let total = 0;
  let out = "";
  try {
    while (total < MAX_HTML_BYTES) {
      const { done, value } = await reader.read();
      if (done) break;
      if (value) {
        total += value.length;
        out += dec.decode(value, { stream: true });
        const idx = out.search(/<\/head>/i);
        if (idx !== -1) {
          out = out.slice(0, idx);
          await reader.cancel().catch(() => undefined);
          break;
        }
      }
    }
  } finally {
    reader.releaseLock();
  }
  return out || null;
}

function textFromOpenGraph(html: string): { text: string; media_url?: string; date?: string } {
  const title =
    extractMetaContent(html, "og:title") ??
    extractMetaContent(html, "twitter:title");
  const desc =
    extractMetaContent(html, "og:description") ??
    extractMetaContent(html, "twitter:description");
  const image =
    extractMetaContent(html, "og:image") ?? extractMetaContent(html, "twitter:image");
  const published =
    extractMetaContent(html, "article:published_time") ??
    extractMetaContent(html, "og:updated_time");

  const textParts = [title, desc].filter(Boolean) as string[];
  const text =
    textParts.length > 0 ? textParts.join("\n\n") : "Imported link";

  let dateIso: string | undefined;
  if (published) {
    const d = new Date(published);
    if (!Number.isNaN(d.getTime())) dateIso = d.toISOString();
  }

  return {
    text,
    ...(image ? { media_url: image } : {}),
    ...(dateIso ? { date: dateIso } : {}),
  };
}

function oembedEndpointForUrl(u: URL, platform: PlatformKey): string | null {
  const canonical = u.toString();
  switch (platform) {
    case "X":
      return `https://publish.twitter.com/oembed?omit_script=true&dnt=true&url=${encodeURIComponent(canonical)}`;
    case "YouTube":
      return `https://www.youtube.com/oembed?format=json&url=${encodeURIComponent(canonical)}`;
    case "TikTok":
      return `https://www.tiktok.com/oembed?url=${encodeURIComponent(canonical)}`;
    case "Reddit":
      return `https://www.reddit.com/oembed?url=${encodeURIComponent(canonical)}`;
    case "LinkedIn":
      return `https://www.linkedin.com/oembed?url=${encodeURIComponent(canonical)}`;
    default:
      return null;
  }
}

/**
 * Preview: oEmbed / Open Graph for text. Engagement: **HTML scraping** (TikTok
 * `__UNIVERSAL_DATA_FOR_REHYDRATION__`, YouTube `ytInitialPlayerResponse`, loose
 * X/Instagram regexes), merged with Reddit `.json`, FxTwitter, and optional
 * `YOUTUBE_API_KEY`.
 */
export async function fetchContentPreviewFromUrl(
  rawUrl: string,
): Promise<{ ok: true; preview: FetchedContentPreview } | { ok: false; error: string }> {
  let u = isSafePublicHttpUrl(rawUrl);
  if (!u) {
    return { ok: false, error: "Enter a valid http(s) URL" };
  }

  const platform = detectPlatformFromUrl(u);
  let externalId = extractExternalIdFromUrl(u, platform);
  let canonical = u.toString();

  if (platform === "TikTok") {
    const resolved = await resolveTikTokVideoPageUrl(canonical);
    if (resolved) {
      const ru = isSafePublicHttpUrl(resolved);
      if (ru) {
        u = ru;
        canonical = ru.toString().split("#")[0];
        externalId = extractExternalIdFromUrl(ru, "TikTok");
      }
    }
  }

  const { metrics: eng, hasEngagementData } = await fetchEngagementForPlatform(
    platform,
    externalId,
    canonical,
  );

  const oembedUrl = oembedEndpointForUrl(u, platform);
  const j = oembedUrl ? await tryOembed(oembedUrl) : null;

  const merged = {
    impressions: eng.impressions,
    likes: eng.likes,
    replies: eng.replies,
    reposts: eng.reposts,
    saves: eng.saves,
    followerGain: 0,
  };

  if (j) {
    const text = textFromOembed(j);
    return {
      ok: true,
      preview: {
        url: canonical,
        platform,
        ...(externalId ? { externalId } : {}),
        text,
        ...(j.thumbnail_url ? { media_url: j.thumbnail_url } : {}),
        ...merged,
        source: "oembed",
        metricsEstimated: !hasEngagementData,
      },
    };
  }

  const html = await fetchHtmlHead(canonical);
  if (!html) {
    return {
      ok: false,
      error:
        "Could not fetch a preview for this URL. Try again, or enter details manually.",
    };
  }

  const og = textFromOpenGraph(html);
  return {
    ok: true,
    preview: {
      url: canonical,
      platform,
      ...(externalId ? { externalId } : {}),
      text: og.text,
      ...(og.media_url ? { media_url: og.media_url } : {}),
      ...(og.date ? { date: og.date } : {}),
      ...merged,
      source: oembedUrl ? "hybrid" : "opengraph",
      metricsEstimated: !hasEngagementData,
    },
  };
}
