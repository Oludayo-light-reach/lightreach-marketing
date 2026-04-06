import { NextResponse } from "next/server";
import { fetchContentPreviewFromUrl } from "@/lib/fetch-content-from-url";

export const runtime = "nodejs";
/** Allow full-page scrape + oEmbed within serverless limits. */
export const maxDuration = 60;

export async function POST(req: Request) {
  try {
    const body = (await req.json()) as { url?: string };
    const url = typeof body.url === "string" ? body.url.trim() : "";
    if (!url) {
      return NextResponse.json({ error: "url is required" }, { status: 400 });
    }

    const result = await fetchContentPreviewFromUrl(url);
    if (!result.ok) {
      return NextResponse.json({ error: result.error }, { status: 400 });
    }

    return NextResponse.json({ preview: result.preview });
  } catch (e) {
    console.error(e);
    return NextResponse.json(
      { error: "Failed to fetch link preview" },
      { status: 500 },
    );
  }
}
