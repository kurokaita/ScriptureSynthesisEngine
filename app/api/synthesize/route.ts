import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import {
  getExactVerse,
  normalizeQuerySlug,
  retrieveCandidatePassages,
} from "@/lib/bible";
import { readCachedDossier, writeCachedDossier } from "@/lib/cache";
import {
  buildUserPrompt,
  FEW_SHOT_ASSISTANT,
  FEW_SHOT_USER,
  SYSTEM_PROMPT,
} from "@/lib/prompt";
import {
  StoredDossier,
  SynthesisDossier,
  SynthesisDossierSchema,
} from "@/lib/schema";

export const runtime = "nodejs";
export const maxDuration = 120;

const SynthesizeRequestSchema = z.object({
  query: z.string().trim().min(1, "Please enter a biblical concept or query.").max(200),
  model: z.string().trim().min(1).max(120).optional(),
  forceRefresh: z.boolean().optional().default(false),
});

function extractJsonObject(rawContent: string): string {
  const trimmed = rawContent.trim();
  // Strip ```json ... ``` fences if present
  const fenceMatch = trimmed.match(/```(?:json)?\s*([\s\S]*?)```/i);
  const candidate = fenceMatch ? fenceMatch[1].trim() : trimmed;

  const firstBrace = candidate.indexOf("{");
  const lastBrace = candidate.lastIndexOf("}");
  if (firstBrace !== -1 && lastBrace > firstBrace) {
    return candidate.slice(firstBrace, lastBrace + 1);
  }
  return candidate;
}

function hydrateAndVerifyDossier(
  raw: SynthesisDossier
): {
  dossier: SynthesisDossier;
  verifiedVerses: number;
  droppedRefs: string[];
} {
  let verifiedVerses = 0;
  const droppedRefs: string[] = [];

  const verifiedEntries = raw.entries
    .map((entry, idx) => {
      const seenRefs = new Set<string>();
      const cleanVerses: { reference: string; text: string }[] = [];

      for (const v of entry.verses) {
        const resolved = getExactVerse(v.reference);
        if (!resolved) {
          droppedRefs.push(v.reference);
          continue;
        }
        if (seenRefs.has(resolved.reference)) continue;
        seenRefs.add(resolved.reference);
        cleanVerses.push({
          reference: resolved.reference,
          text: resolved.text,
        });
        verifiedVerses += resolved.verseCount;
      }

      if (cleanVerses.length === 0) return null;

      return {
        ...entry,
        id: entry.id || `entry-${idx + 1}`,
        verses: cleanVerses,
      };
    })
    .filter((e): e is NonNullable<typeof e> => e !== null);

  // Verify KJV references inside the three cross-canonical layers as well
  const verifiedLineage = raw.character_and_lineage_notes.map((note) => {
    const cleanRefs: string[] = [];
    for (const ref of note.references) {
      const resolved = getExactVerse(ref);
      if (resolved) {
        if (!cleanRefs.includes(resolved.reference)) {
          cleanRefs.push(resolved.reference);
        }
      } else {
        droppedRefs.push(ref);
      }
    }
    return {
      ...note,
      references: cleanRefs,
    };
  });

  const verifiedRelations = raw.narrative_relations
    .map((rel) => {
      const fromResolved = getExactVerse(rel.from_reference);
      const toResolved = getExactVerse(rel.to_reference);
      if (!fromResolved) droppedRefs.push(rel.from_reference);
      if (!toResolved) droppedRefs.push(rel.to_reference);
      if (!fromResolved || !toResolved) return null;
      return {
        ...rel,
        from_reference: fromResolved.reference,
        to_reference: toResolved.reference,
      };
    })
    .filter((r): r is NonNullable<typeof r> => r !== null);

  const verifiedBingoLinks = raw.bingo_matrix_links
    .map((link) => {
      const otResolved = getExactVerse(link.ot_reference);
      const ntResolved = getExactVerse(link.nt_reference);
      if (!otResolved) droppedRefs.push(link.ot_reference);
      if (!ntResolved) droppedRefs.push(link.nt_reference);
      if (!otResolved || !ntResolved) return null;
      return {
        ...link,
        ot_reference: otResolved.reference,
        nt_reference: ntResolved.reference,
      };
    })
    .filter((l): l is NonNullable<typeof l> => l !== null);

  return {
    dossier: {
      ...raw,
      entries: verifiedEntries,
      character_and_lineage_notes: verifiedLineage,
      narrative_relations: verifiedRelations,
      bingo_matrix_links: verifiedBingoLinks,
    },
    verifiedVerses,
    droppedRefs: Array.from(new Set(droppedRefs)),
  };
}

async function callOpenRouter(params: {
  apiKey: string;
  model: string;
  userPrompt: string;
  useResponseFormat: boolean;
}) {
  const { apiKey, model, userPrompt, useResponseFormat } = params;

  const payload: Record<string, unknown> = {
    model,
    temperature: 0.2,
    messages: [
      { role: "system", content: SYSTEM_PROMPT },
      { role: "user", content: FEW_SHOT_USER },
      { role: "assistant", content: FEW_SHOT_ASSISTANT },
      { role: "user", content: userPrompt },
    ],
  };

  if (useResponseFormat) {
    payload.response_format = { type: "json_object" };
  }

  return fetch("https://openrouter.ai/api/v1/chat/completions", {
    method: "POST",
    headers: {
      Authorization: `Bearer ${apiKey}`,
      "Content-Type": "application/json",
      "HTTP-Referer":
        process.env.OPENROUTER_SITE_URL || "http://localhost:3000",
      "X-Title":
        process.env.OPENROUTER_APP_NAME || "Scripture Synthesis Engine",
    },
    body: JSON.stringify(payload),
  });
}

export async function POST(request: NextRequest) {
  try {
    const json = await request.json().catch(() => null);
    const parsedReq = SynthesizeRequestSchema.safeParse(json);

    if (!parsedReq.success) {
      return NextResponse.json(
        {
          error:
            parsedReq.error.issues[0]?.message || "Invalid synthesis request.",
        },
        { status: 400 }
      );
    }

    const { query, forceRefresh } = parsedReq.data;
    const slug = normalizeQuerySlug(query);
    const model =
      parsedReq.data.model ||
      process.env.OPENROUTER_MODEL?.trim() ||
      "google/gemini-4-neon";

    // 1. Check local cache first unless forceRefresh is requested
    if (!forceRefresh) {
      const cached = await readCachedDossier(slug);
      if (cached) {
        return NextResponse.json({
          dossier: cached,
          cached: true,
          slug,
        });
      }
    }

    // 2. Run local grounded KJV retrieval
    const retrieval = retrieveCandidatePassages(query, 55);

    // 3. Verify OpenRouter API key before attempting remote synthesis
    const apiKey = process.env.OPENROUTER_API_KEY?.trim();
    if (!apiKey) {
      return NextResponse.json(
        {
          code: "MISSING_API_KEY",
          error:
            "OPENROUTER_API_KEY is not set. Add it to .env.local and restart the dev server to synthesize new motifs. Pre-cached dossiers (such as 'stoning') work offline without an API key.",
          slug,
          retrieval: {
            totalMatchedVerses: retrieval.totalMatchedVerses,
            candidateCount: retrieval.candidates.length,
            expandedTerms: retrieval.expandedTerms,
            sampleMatches: retrieval.candidates.slice(0, 6).map((c) => ({
              reference: c.reference,
              section: c.section,
              text: c.text,
            })),
          },
        },
        { status: 400 }
      );
    }

    if (retrieval.candidates.length === 0) {
      return NextResponse.json(
        {
          error: `No matching KJV verses found locally for "${query}". Try simpler biblical root words or '+' combinations (e.g., "altar + uncut stone" or "sheep + blood + tabernacle").`,
          slug,
        },
        { status: 404 }
      );
    }

    const userPrompt = buildUserPrompt(
      query,
      retrieval.candidates,
      retrieval.expandedTerms
    );

    // 4. Call OpenRouter API (fallback without response_format if provider rejects it)
    let response = await callOpenRouter({
      apiKey,
      model,
      userPrompt,
      useResponseFormat: true,
    });

    if (response.status === 400) {
      const errText = await response.text();
      if (errText.toLowerCase().includes("response_format")) {
        response = await callOpenRouter({
          apiKey,
          model,
          userPrompt,
          useResponseFormat: false,
        });
      } else {
        return NextResponse.json(
          {
            error: `OpenRouter returned HTTP 400 for model "${model}": ${errText.slice(0, 400)}`,
          },
          { status: 502 }
        );
      }
    }

    if (!response.ok) {
      const errText = await response.text();
      return NextResponse.json(
        {
          error: `OpenRouter request failed (HTTP ${response.status}) for "${model}": ${errText.slice(0, 400)}`,
        },
        { status: 502 }
      );
    }

    const completion = (await response.json()) as {
      model?: string;
      choices?: Array<{
        message?: { content?: string | Array<{ type?: string; text?: string }> };
      }>;
    };

    const rawContent = completion.choices?.[0]?.message?.content;
    const textContent =
      typeof rawContent === "string"
        ? rawContent
        : Array.isArray(rawContent)
          ? rawContent
              .map((part) => (typeof part.text === "string" ? part.text : ""))
              .join("\n")
          : "";

    if (!textContent.trim()) {
      return NextResponse.json(
        { error: "OpenRouter returned an empty response." },
        { status: 502 }
      );
    }

    // 5. Parse and validate structured JSON against Zod schema
    let parsedJson: unknown;
    try {
      parsedJson = JSON.parse(extractJsonObject(textContent));
    } catch {
      return NextResponse.json(
        {
          error:
            "Model output could not be parsed as valid JSON. Try regenerating or switching to a stronger reasoning model.",
        },
        { status: 502 }
      );
    }

    const validated = SynthesisDossierSchema.safeParse(parsedJson);
    if (!validated.success) {
      const summary = validated.error.issues
        .slice(0, 4)
        .map((i) => `${i.path.join(".")}: ${i.message}`)
        .join("; ");
      return NextResponse.json(
        {
          error: `Model output failed dossier schema validation (${summary}).`,
        },
        { status: 502 }
      );
    }

    // 6. Verify every verse reference against local data/kjv.json and replace verbatim
    const { dossier: verified, verifiedVerses, droppedRefs } =
      hydrateAndVerifyDossier(validated.data);

    if (verified.entries.length === 0) {
      return NextResponse.json(
        {
          error:
            "None of the verse references returned by the model could be verified against the local KJV dataset.",
          droppedRefs,
        },
        { status: 502 }
      );
    }

    // Ensure the displayed query reflects what the user asked
    const stored: StoredDossier = {
      ...verified,
      query,
      meta: {
        slug,
        model: completion.model || model,
        generated_at: new Date().toISOString(),
        candidate_count: retrieval.candidates.length,
        verified_verses: verifiedVerses,
        dropped_unverified_refs: droppedRefs,
        retrieval_terms: retrieval.expandedTerms,
        is_seed: false,
      },
    };

    // 7. Persist to local cache
    await writeCachedDossier(slug, stored);

    return NextResponse.json({
      dossier: stored,
      cached: false,
      slug,
    });
  } catch (err) {
    const message =
      err instanceof Error ? err.message : "Unexpected synthesis error.";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
