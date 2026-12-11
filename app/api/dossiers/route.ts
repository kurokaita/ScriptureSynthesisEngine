import { NextRequest, NextResponse } from "next/server";
import { loadBibleCorpus } from "@/lib/bible";
import { listCachedDossiers, readCachedDossier } from "@/lib/cache";

export const runtime = "nodejs";

export async function GET(request: NextRequest) {
  try {
    const slug = request.nextUrl.searchParams.get("slug");

    if (slug) {
      const dossier = await readCachedDossier(slug);
      if (!dossier) {
        return NextResponse.json(
          { error: `Cached dossier "${slug}" not found.` },
          { status: 404 }
        );
      }
      return NextResponse.json({ dossier, cached: true, slug });
    }

    const dossiers = await listCachedDossiers();
    let corpusInfo: {
      loaded: boolean;
      translation?: string;
      totalBooks?: number;
      totalVerses?: number;
      error?: string;
    };

    try {
      const { corpus } = loadBibleCorpus();
      corpusInfo = {
        loaded: true,
        translation: corpus.translation,
        totalBooks: corpus.totalBooks,
        totalVerses: corpus.totalVerses,
      };
    } catch (err) {
      corpusInfo = {
        loaded: false,
        error: err instanceof Error ? err.message : "KJV corpus not loaded",
      };
    }

    return NextResponse.json({
      dossiers,
      defaultModel:
        process.env.OPENROUTER_MODEL?.trim() || "google/gemini-4-neon",
      hasApiKey: Boolean(process.env.OPENROUTER_API_KEY?.trim()),
      corpus: corpusInfo,
    });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Failed to load dossiers" },
      { status: 500 }
    );
  }
}
