import fs from "node:fs/promises";
import path from "node:path";
import { StoredDossier, StoredDossierSchema } from "./schema";

const CACHE_DIR = path.join(process.cwd(), "data", "cache");

export interface CachedDossierSummary {
  slug: string;
  query: string;
  model: string;
  generated_at: string;
  entryCount: number;
  is_seed: boolean;
}

function resolveCachePath(slug: string): string {
  const safeSlug = slug.replace(/[^a-z0-9-]/gi, "").toLowerCase();
  if (!safeSlug) {
    throw new Error("Invalid cache slug");
  }
  const full = path.resolve(CACHE_DIR, `${safeSlug}.json`);
  if (!full.startsWith(path.resolve(CACHE_DIR) + path.sep)) {
    throw new Error("Invalid cache path");
  }
  return full;
}

export async function readCachedDossier(
  slug: string
): Promise<StoredDossier | null> {
  try {
    const filePath = resolveCachePath(slug);
    const raw = await fs.readFile(filePath, "utf-8");
    const parsed = JSON.parse(raw);
    const result = StoredDossierSchema.safeParse(parsed);
    if (!result.success) {
      return null;
    }
    return result.data;
  } catch {
    return null;
  }
}

export async function writeCachedDossier(
  slug: string,
  dossier: StoredDossier
): Promise<void> {
  await fs.mkdir(CACHE_DIR, { recursive: true });
  const filePath = resolveCachePath(slug);
  await fs.writeFile(filePath, JSON.stringify(dossier, null, 2) + "\n", "utf-8");
}

export async function listCachedDossiers(): Promise<CachedDossierSummary[]> {
  try {
    await fs.mkdir(CACHE_DIR, { recursive: true });
    const files = await fs.readdir(CACHE_DIR);
    const summaries: CachedDossierSummary[] = [];

    for (const file of files) {
      if (!file.endsWith(".json")) continue;
      const slug = file.slice(0, -5);
      const dossier = await readCachedDossier(slug);
      if (!dossier) continue;

      summaries.push({
        slug,
        query: dossier.query,
        model: dossier.meta?.model ?? "seed-dossier",
        generated_at: dossier.meta?.generated_at ?? "",
        entryCount: dossier.entries.length,
        is_seed: Boolean(dossier.meta?.is_seed),
      });
    }

    summaries.sort((a, b) => {
      if (a.generated_at && b.generated_at) {
        return b.generated_at.localeCompare(a.generated_at);
      }
      return a.query.localeCompare(b.query);
    });

    return summaries;
  } catch {
    return [];
  }
}
