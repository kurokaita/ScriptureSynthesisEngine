import DossierExplorer from "@/components/DossierExplorer";
import { loadBibleCorpus } from "@/lib/bible";
import { listCachedDossiers, readCachedDossier } from "@/lib/cache";

export const dynamic = "force-dynamic";

export default async function HomePage() {
  const [initialDossier, cachedList] = await Promise.all([
    readCachedDossier("stoning"),
    listCachedDossiers(),
  ]);

  let corpus: {
    loaded: boolean;
    translation?: string;
    totalBooks?: number;
    totalVerses?: number;
    error?: string;
  };

  try {
    const { corpus: loaded } = loadBibleCorpus();
    corpus = {
      loaded: true,
      translation: loaded.translation,
      totalBooks: loaded.totalBooks,
      totalVerses: loaded.totalVerses,
    };
  } catch (err) {
    corpus = {
      loaded: false,
      error: err instanceof Error ? err.message : "KJV corpus not loaded",
    };
  }

  const defaultModel =
    process.env.OPENROUTER_MODEL?.trim() || "google/gemini-4-neon";
  const hasApiKey = Boolean(process.env.OPENROUTER_API_KEY?.trim());

  return (
    <DossierExplorer
      initialDossier={initialDossier}
      initialCachedList={cachedList}
      defaultModel={defaultModel}
      hasApiKey={hasApiKey}
      corpus={corpus}
    />
  );
}
