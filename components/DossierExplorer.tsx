"use client";

import React, { useMemo, useState } from "react";
import {
  AlertTriangle,
  ArrowRight,
  BookOpen,
  Check,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Copy,
  Database,
  FileText,
  Filter,
  FolderArchive,
  GitCompareArrows,
  Grid2x2,
  KeyRound,
  Loader2,
  RefreshCw,
  Scale,
  Search,
  ShieldCheck,
  Sparkles,
  Users,
} from "lucide-react";
import {
  AUDIT_CATEGORIES,
  AuditCategory,
  BingoMatrixLink,
  CATEGORY_CONFIG,
  CharacterLineageNote,
  NARRATIVE_RELATION_CONFIG,
  NarrativeRelation,
  PassageEntry,
  PRESET_QUERIES,
  RECOMMENDED_MODELS,
  StoredDossier,
} from "@/lib/schema";
import type { CachedDossierSummary } from "@/lib/cache";

interface CorpusSummary {
  loaded: boolean;
  translation?: string;
  totalBooks?: number;
  totalVerses?: number;
  error?: string;
}

interface MissingKeyPreview {
  totalMatchedVerses: number;
  candidateCount: number;
  expandedTerms: string[];
  sampleMatches: Array<{ reference: string; section: string; text: string }>;
}

interface DossierExplorerProps {
  initialDossier: StoredDossier | null;
  initialCachedList: CachedDossierSummary[];
  defaultModel: string;
  hasApiKey: boolean;
  corpus: CorpusSummary;
}

function formatDate(iso?: string): string {
  if (!iso) return "";
  try {
    return new Date(iso).toLocaleString(undefined, {
      year: "numeric",
      month: "short",
      day: "numeric",
      hour: "2-digit",
      minute: "2-digit",
    });
  } catch {
    return iso;
  }
}

function dossierToMarkdown(dossier: StoredDossier): string {
  const lines: string[] = [
    `# Scripture Synthesis Dossier: ${dossier.query}`,
    "",
    `## Cohesive Explanation`,
    dossier.cohesive_explanation,
    "",
    `## Master Protocol Summary`,
    ...dossier.master_protocol_summary.map((item) => `- ${item}`),
    "",
    `## Motif Arc`,
    `- **1. Rule Setup & Growth:** ${dossier.arc_stages.setup_growth}`,
    `- **2. Case Tests & Exceptions:** ${dossier.arc_stages.tension_audit}`,
    `- **3. Convergence & Resolution:** ${dossier.arc_stages.resolution_shift}`,
    "",
    `## Case & Statute Entries`,
    "",
  ];

  dossier.entries.forEach((entry, i) => {
    lines.push(
      `### ${i + 1}. ${entry.title} [${CATEGORY_CONFIG[entry.category].label}]`
    );
    lines.push(`*${entry.subtitle}*`);
    lines.push("");
    lines.push(`**OBSERVATION:** ${entry.observation}`);
    lines.push("");
    lines.push(`**TEXT (KJV):**`);
    entry.verses.forEach((v) => {
      lines.push(`> **${v.reference}** — ${v.text}`);
    });
    if (entry.rules_checked.length > 0) {
      lines.push("");
      lines.push(`**RULES CHECKED:** ${entry.rules_checked.join(" · ")}`);
    }
    if (entry.inference) {
      lines.push("");
      lines.push(`**INFERENCE:** ${entry.inference}`);
    }
    lines.push("");
  });

  if (dossier.bingo_matrix_links && dossier.bingo_matrix_links.length > 0) {
    lines.push(`## Bingo Matrix Links (OT Object → NT Fulfillment)`);
    dossier.bingo_matrix_links.forEach((link) => {
      lines.push(
        `- **${link.ot_object}** (${link.ot_reference}) → **${link.nt_fulfillment}** (${link.nt_reference}): ${link.mechanism}`
      );
    });
    lines.push("");
  }

  if (dossier.narrative_relations && dossier.narrative_relations.length > 0) {
    lines.push(`## Narrative Relations`);
    dossier.narrative_relations.forEach((rel) => {
      lines.push(
        `- **[${NARRATIVE_RELATION_CONFIG[rel.relation_type].label.toUpperCase()}]** ${rel.from_reference} (${rel.from_label}) ↔ ${rel.to_reference} (${rel.to_label}): ${rel.explanation}`
      );
    });
    lines.push("");
  }

  if (
    dossier.character_and_lineage_notes &&
    dossier.character_and_lineage_notes.length > 0
  ) {
    lines.push(`## Character & Lineage Notes`);
    dossier.character_and_lineage_notes.forEach((note) => {
      const refs =
        note.references.length > 0 ? ` (${note.references.join(", ")})` : "";
      lines.push(`- **${note.character}**${refs}`);
      lines.push(`  - *Name meaning:* ${note.name_meaning}`);
      lines.push(`  - *Generational consequence:* ${note.generational_consequence}`);
    });
    lines.push("");
  }

  return lines.join("\n");
}

export default function DossierExplorer({
  initialDossier,
  initialCachedList,
  defaultModel,
  hasApiKey,
  corpus,
}: DossierExplorerProps) {
  const [queryInput, setQueryInput] = useState(
    initialDossier?.query ?? "stoning"
  );
  const [dossier, setDossier] = useState<StoredDossier | null>(initialDossier);
  const [wasCached, setWasCached] = useState<boolean>(true);
  const [cachedList, setCachedList] =
    useState<CachedDossierSummary[]>(initialCachedList);

  const isRecommended = RECOMMENDED_MODELS.some((m) => m.id === defaultModel);
  const [selectedModelOption, setSelectedModelOption] = useState<string>(
    isRecommended ? defaultModel : "__custom__"
  );
  const [customModelId, setCustomModelId] = useState<string>(
    isRecommended ? "" : defaultModel
  );

  const [activeCategory, setActiveCategory] = useState<AuditCategory | "ALL">(
    "ALL"
  );
  const [isLoading, setIsLoading] = useState(false);
  const [loadingLabel, setLoadingLabel] = useState("");
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [missingKeyPreview, setMissingKeyPreview] =
    useState<MissingKeyPreview | null>(null);
  const [copiedId, setCopiedId] = useState<string | null>(null);

  const effectiveModel =
    selectedModelOption === "__custom__"
      ? customModelId.trim() || defaultModel
      : selectedModelOption;

  const categoryCounts = useMemo(() => {
    const counts: Record<AuditCategory, number> = {
      MASTER_PROTOCOL: 0,
      STATUTE_VARIANT: 0,
      CASE_TEST_SUBVERSION: 0,
      NON_STATUTORY_DEVIATION: 0,
      CONVERGENCE_RESOLUTION: 0,
    };
    if (!dossier) return counts;
    for (const entry of dossier.entries) {
      counts[entry.category] = (counts[entry.category] ?? 0) + 1;
    }
    return counts;
  }, [dossier]);

  const filteredEntries = useMemo(() => {
    if (!dossier) return [];
    if (activeCategory === "ALL") return dossier.entries;
    return dossier.entries.filter((e) => e.category === activeCategory);
  }, [dossier, activeCategory]);

  async function refreshCachedList() {
    try {
      const res = await fetch("/api/dossiers");
      if (!res.ok) return;
      const data = await res.json();
      if (Array.isArray(data.dossiers)) {
        setCachedList(data.dossiers);
      }
    } catch {
      // ignore non-fatal list refresh errors
    }
  }

  async function runSynthesis(targetQuery: string, forceRefresh = false) {
    const cleanQuery = targetQuery.trim();
    if (!cleanQuery) return;

    setQueryInput(cleanQuery);
    setErrorMessage(null);
    setMissingKeyPreview(null);
    setIsLoading(true);
    setLoadingLabel(
      forceRefresh
        ? `Re-auditing "${cleanQuery}" via ${effectiveModel}…`
        : `Checking local cache & scanning KJV corpus for "${cleanQuery}"…`
    );

    try {
      const res = await fetch("/api/synthesize", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          query: cleanQuery,
          model: effectiveModel,
          forceRefresh,
        }),
      });

      const data = await res.json();

      if (!res.ok) {
        setErrorMessage(data.error || "Synthesis failed.");
        if (data.code === "MISSING_API_KEY" && data.retrieval) {
          setMissingKeyPreview(data.retrieval);
        }
        return;
      }

      setDossier(data.dossier);
      setWasCached(Boolean(data.cached));
      setActiveCategory("ALL");
      await refreshCachedList();
    } catch (err) {
      setErrorMessage(
        err instanceof Error
          ? err.message
          : "Network error communicating with synthesis endpoint."
      );
    } finally {
      setIsLoading(false);
      setLoadingLabel("");
    }
  }

  async function loadCachedBySlug(slug: string, labelQuery: string) {
    setErrorMessage(null);
    setMissingKeyPreview(null);
    setIsLoading(true);
    setLoadingLabel(`Loading cached dossier "${labelQuery}"…`);

    try {
      const res = await fetch(`/api/dossiers?slug=${encodeURIComponent(slug)}`);
      const data = await res.json();
      if (!res.ok) {
        setErrorMessage(data.error || "Could not load cached dossier.");
        return;
      }
      setDossier(data.dossier);
      setQueryInput(data.dossier.query);
      setWasCached(true);
      setActiveCategory("ALL");
    } catch (err) {
      setErrorMessage(
        err instanceof Error ? err.message : "Failed to load cached dossier."
      );
    } finally {
      setIsLoading(false);
      setLoadingLabel("");
    }
  }

  async function handleCopy(text: string, id: string) {
    try {
      await navigator.clipboard.writeText(text);
      setCopiedId(id);
      setTimeout(() => {
        setCopiedId((prev) => (prev === id ? null : prev));
      }, 1800);
    } catch {
      // clipboard unavailable
    }
  }

  function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    runSynthesis(queryInput, false);
  }

  return (
    <div className="min-h-screen bg-[#f6f2e9] text-stone-900">
      {/* Top Archival Masthead */}
      <header className="border-b border-[#dfd6c3] bg-[#fffdf8]/95 backdrop-blur-sm sticky top-0 z-20">
        <div className="mx-auto max-w-6xl px-4 sm:px-6 py-4">
          <div className="flex flex-col gap-3 md:flex-row md:items-center md:justify-between">
            <div className="flex items-start gap-3">
              <div className="mt-0.5 flex h-10 w-10 shrink-0 items-center justify-center rounded-md border border-stone-800 bg-stone-900 text-amber-50 shadow-xs">
                <Scale className="h-5 w-5" />
              </div>
              <div>
                <div className="flex items-center gap-2.5">
                  <h1 className="font-archival text-xl sm:text-2xl font-semibold tracking-tight text-stone-900">
                    Scripture Synthesis Engine
                  </h1>
                  <span className="hidden sm:inline-flex items-center rounded border border-[#dfd6c3] bg-[#f2ecdf] px-2 py-0.5 font-audit-mono text-[11px] uppercase tracking-wider text-stone-700">
                    Forensic Audit
                  </span>
                </div>
                <p className="text-xs sm:text-sm text-stone-600">
                  Rule → Case Audit → Cohesive Arc · Grounded verbatim in local
                  KJV Scripture
                </p>
              </div>
            </div>

            {/* Corpus & API Key Status Indicators */}
            <div className="flex flex-wrap items-center gap-2 text-xs">
              <span
                className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 font-medium ${
                  corpus.loaded
                    ? "border-emerald-300 bg-emerald-50 text-emerald-900"
                    : "border-rose-300 bg-rose-50 text-rose-900"
                }`}
              >
                <Database className="h-3.5 w-3.5" />
                {corpus.loaded
                  ? `KJV Local (${corpus.totalVerses?.toLocaleString()} verses)`
                  : "KJV Missing"}
              </span>

              <span
                className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 font-medium ${
                  hasApiKey
                    ? "border-stone-300 bg-stone-100 text-stone-800"
                    : "border-amber-300 bg-amber-50 text-amber-950"
                }`}
                title={
                  hasApiKey
                    ? "OPENROUTER_API_KEY configured in environment"
                    : "Add OPENROUTER_API_KEY to .env.local for live queries"
                }
              >
                <KeyRound className="h-3.5 w-3.5" />
                {hasApiKey ? "OpenRouter Ready" : "Cache Mode (No API Key)"}
              </span>
            </div>
          </div>

          {/* Query Bar & Model Selector */}
          <form onSubmit={handleSubmit} className="mt-4 space-y-3">
            <div className="flex flex-col gap-2.5 lg:flex-row">
              <div className="relative flex-1">
                <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-stone-400" />
                <input
                  type="text"
                  value={queryInput}
                  onChange={(e) => setQueryInput(e.target.value)}
                  placeholder='Enter concept or combination (e.g., "stoning", "altar + uncut stone", "sheep + blood + tabernacle")'
                  className="w-full rounded-md border border-[#d6ccb6] bg-white py-2.5 pl-10 pr-4 text-sm text-stone-900 placeholder:text-stone-400 shadow-2xs focus:border-stone-700 focus:outline-none focus:ring-2 focus:ring-stone-800/10"
                />
              </div>

              <div className="flex flex-wrap items-center gap-2">
                <select
                  aria-label="OpenRouter synthesis model"
                  value={selectedModelOption}
                  onChange={(e) => setSelectedModelOption(e.target.value)}
                  className="rounded-md border border-[#d6ccb6] bg-[#faf7f0] px-3 py-2.5 text-xs sm:text-sm font-medium text-stone-800 focus:border-stone-700 focus:outline-none"
                >
                  {RECOMMENDED_MODELS.map((m) => (
                    <option key={m.id} value={m.id}>
                      {m.label} ({m.tier})
                    </option>
                  ))}
                  <option value="__custom__">Custom OpenRouter ID…</option>
                </select>

                {selectedModelOption === "__custom__" && (
                  <input
                    type="text"
                    value={customModelId}
                    onChange={(e) => setCustomModelId(e.target.value)}
                    placeholder="provider/model-slug"
                    className="w-48 rounded-md border border-[#d6ccb6] bg-white px-3 py-2.5 font-audit-mono text-xs text-stone-900 placeholder:text-stone-400 focus:border-stone-700 focus:outline-none"
                  />
                )}

                <button
                  type="submit"
                  disabled={isLoading || !queryInput.trim()}
                  className="inline-flex items-center gap-1.5 rounded-md bg-stone-900 px-4 py-2.5 text-sm font-medium text-amber-50 shadow-xs transition hover:bg-stone-800 disabled:cursor-not-allowed disabled:opacity-50"
                >
                  {isLoading ? (
                    <Loader2 className="h-4 w-4 animate-spin" />
                  ) : (
                    <Sparkles className="h-4 w-4" />
                  )}
                  Analyze
                </button>

                <button
                  type="button"
                  disabled={isLoading || !queryInput.trim()}
                  onClick={() => runSynthesis(queryInput, true)}
                  title="Bypass local cache and re-synthesize using the selected OpenRouter model"
                  className="inline-flex items-center gap-1.5 rounded-md border border-[#d6ccb6] bg-white px-3.5 py-2.5 text-sm font-medium text-stone-700 transition hover:bg-[#f2ecdf] hover:text-stone-950 disabled:cursor-not-allowed disabled:opacity-50"
                >
                  <RefreshCw
                    className={`h-3.5 w-3.5 ${isLoading ? "animate-spin" : ""}`}
                  />
                  Regenerate
                </button>
              </div>
            </div>

            {/* Preset Motifs & Cached Archive Strip */}
            <div className="flex flex-wrap items-center justify-between gap-2 pt-0.5">
              <div className="flex flex-wrap items-center gap-1.5">
                <span className="font-audit-mono text-[11px] uppercase tracking-wider text-stone-500 mr-1">
                  Presets:
                </span>
                {PRESET_QUERIES.map((preset) => {
                  const isActive =
                    dossier?.query.toLowerCase() === preset.query.toLowerCase();
                  return (
                    <button
                      key={preset.query}
                      type="button"
                      disabled={isLoading}
                      onClick={() => runSynthesis(preset.query, false)}
                      title={preset.hint}
                      className={`rounded-full border px-2.5 py-1 text-xs font-medium transition ${
                        isActive
                          ? "border-stone-900 bg-stone-900 text-amber-50"
                          : "border-[#dfd6c3] bg-[#faf7f0] text-stone-700 hover:border-stone-500 hover:bg-[#f2ecdf]"
                      }`}
                    >
                      {preset.label}
                    </button>
                  );
                })}
              </div>

              {cachedList.length > 0 && (
                <div className="flex flex-wrap items-center gap-1.5">
                  <span className="inline-flex items-center gap-1 font-audit-mono text-[11px] uppercase tracking-wider text-stone-500">
                    <FolderArchive className="h-3 w-3" />
                    Cached ({cachedList.length}):
                  </span>
                  {cachedList.slice(0, 6).map((item) => (
                    <button
                      key={item.slug}
                      type="button"
                      disabled={isLoading}
                      onClick={() => loadCachedBySlug(item.slug, item.query)}
                      className="rounded border border-emerald-200 bg-emerald-50/70 px-2 py-0.5 font-audit-mono text-[11px] text-emerald-900 transition hover:bg-emerald-100"
                    >
                      {item.query}
                    </button>
                  ))}
                </div>
              )}
            </div>
          </form>
        </div>
      </header>

      <main className="mx-auto max-w-6xl px-4 sm:px-6 py-7 space-y-6">
        {/* Loading Banner */}
        {isLoading && (
          <div className="rounded-lg border border-stone-300 bg-[#fffdf8] p-5 shadow-xs">
            <div className="flex items-start gap-3.5">
              <Loader2 className="mt-0.5 h-5 w-5 animate-spin text-stone-800 shrink-0" />
              <div className="space-y-1">
                <p className="text-sm font-semibold text-stone-900">
                  {loadingLabel || "Synthesizing forensic dossier…"}
                </p>
                <p className="text-xs text-stone-600">
                  Retrieving canonical KJV candidate verses, auditing statutory
                  rules and case exceptions, and verifying every reference
                  verbatim against local{" "}
                  <code className="font-audit-mono text-[11px] bg-[#f2ecdf] px-1 py-0.5 rounded">
                    data/kjv.json
                  </code>
                  .
                </p>
              </div>
            </div>
          </div>
        )}

        {/* Error / Missing API Key Notice */}
        {errorMessage && (
          <div className="rounded-lg border border-amber-300 bg-amber-50/90 p-5 text-amber-950 shadow-xs space-y-3">
            <div className="flex items-start gap-3">
              <AlertTriangle className="mt-0.5 h-5 w-5 shrink-0 text-amber-700" />
              <div className="space-y-1.5">
                <h2 className="text-sm font-semibold">
                  {missingKeyPreview
                    ? "OpenRouter API key required for uncached synthesis"
                    : "Synthesis Notice"}
                </h2>
                <p className="text-sm text-amber-900/90 leading-relaxed">
                  {errorMessage}
                </p>
                {missingKeyPreview && (
                  <div className="mt-2 rounded-md border border-amber-200 bg-white/80 p-3 font-audit-mono text-xs text-stone-800 space-y-1">
                    <div className="text-stone-500">
                      # Copy .env.example to .env.local and set your key:
                    </div>
                    <div>OPENROUTER_API_KEY=sk-or-v1-...</div>
                    <div>OPENROUTER_MODEL={effectiveModel}</div>
                  </div>
                )}
              </div>
            </div>

            {/* Show verified offline local retrieval preview even without an API key */}
            {missingKeyPreview &&
              missingKeyPreview.sampleMatches.length > 0 && (
                <div className="border-t border-amber-200/80 pt-3">
                  <p className="font-audit-mono text-[11px] uppercase tracking-wider text-amber-900 mb-2">
                    Local KJV retrieval already grounded{" "}
                    {missingKeyPreview.candidateCount} candidate passages (out
                    of {missingKeyPreview.totalMatchedVerses.toLocaleString()}{" "}
                    matches · expanded terms:{" "}
                    {missingKeyPreview.expandedTerms.slice(0, 10).join(", ")})
                  </p>
                  <div className="grid gap-2 sm:grid-cols-2">
                    {missingKeyPreview.sampleMatches.map((m) => (
                      <div
                        key={m.reference}
                        className="rounded border border-amber-200/80 bg-[#fffdf8] p-2.5 text-xs"
                      >
                        <div className="flex items-center justify-between gap-2 mb-1">
                          <span className="font-semibold text-stone-900">
                            {m.reference}
                          </span>
                          <span className="font-audit-mono text-[10px] uppercase text-stone-500">
                            {m.section}
                          </span>
                        </div>
                        <p className="font-archival text-stone-700 line-clamp-2">
                          {m.text}
                        </p>
                      </div>
                    ))}
                  </div>
                </div>
              )}
          </div>
        )}

        {/* Executive Synthesis Card (Top Fold) */}
        {dossier && (
          <>
            <section className="rounded-xl border border-[#d8ceb8] bg-[#fffdf8] shadow-xs overflow-hidden">
              {/* Dossier File Strip */}
              <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#e7dfcd] bg-[#f4eee2] px-5 sm:px-7 py-3.5">
                <div className="flex flex-wrap items-center gap-2.5">
                  <span className="inline-flex items-center gap-1.5 rounded border border-stone-800 bg-stone-900 px-2.5 py-0.5 font-audit-mono text-[11px] uppercase tracking-wider text-amber-50">
                    <FileText className="h-3 w-3" />
                    Case Dossier
                  </span>
                  <h2 className="font-archival text-xl sm:text-2xl font-semibold text-stone-900">
                    &ldquo;{dossier.query}&rdquo;
                  </h2>
                </div>

                <div className="flex flex-wrap items-center gap-2 text-xs">
                  <span
                    className={`inline-flex items-center gap-1 rounded-full border px-2.5 py-0.5 font-medium ${
                      wasCached
                        ? "border-emerald-300 bg-emerald-50 text-emerald-900"
                        : "border-sky-300 bg-sky-50 text-sky-900"
                    }`}
                  >
                    <ShieldCheck className="h-3.5 w-3.5" />
                    {dossier.meta?.is_seed
                      ? "Pre-Cached Seed"
                      : wasCached
                        ? "Loaded from Cache ($0)"
                        : "Fresh Synthesis"}
                  </span>

                  {dossier.meta?.model && (
                    <span className="rounded-full border border-[#d8ceb8] bg-white px-2.5 py-0.5 font-audit-mono text-[11px] text-stone-700">
                      {dossier.meta.model}
                    </span>
                  )}

                  {dossier.meta && (
                    <span className="rounded-full border border-[#d8ceb8] bg-white px-2.5 py-0.5 text-stone-700">
                      {dossier.meta.verified_verses} KJV verses verified
                    </span>
                  )}

                  <button
                    type="button"
                    onClick={() =>
                      handleCopy(dossierToMarkdown(dossier), "dossier-md")
                    }
                    className="inline-flex items-center gap-1 rounded border border-[#d6ccb6] bg-white px-2.5 py-1 text-xs font-medium text-stone-700 transition hover:bg-stone-100"
                  >
                    {copiedId === "dossier-md" ? (
                      <>
                        <Check className="h-3.5 w-3.5 text-emerald-700" />
                        Copied MD
                      </>
                    ) : (
                      <>
                        <Copy className="h-3.5 w-3.5" />
                        Copy Markdown
                      </>
                    )}
                  </button>
                </div>
              </div>

              <div className="p-5 sm:p-7 space-y-6">
                {/* Cohesive Explanation */}
                <div className="space-y-2">
                  <div className="flex items-center gap-2">
                    <span className="font-audit-mono text-[11px] font-semibold uppercase tracking-widest text-stone-500">
                      Cohesive Synthesis
                    </span>
                    <span className="h-px flex-1 bg-[#eae2d2]" />
                  </div>
                  <p className="font-archival text-base sm:text-[17px] leading-relaxed text-stone-800">
                    {dossier.cohesive_explanation}
                  </p>
                </div>

                {/* Master Protocol Checklist */}
                <div className="rounded-lg border border-[#e3dac7] bg-[#faf7f0] p-4 sm:p-5 space-y-3">
                  <div className="flex items-center justify-between gap-2">
                    <h3 className="font-audit-mono text-xs font-semibold uppercase tracking-wider text-stone-800 flex items-center gap-2">
                      <CheckCircle2 className="h-4 w-4 text-stone-700" />
                      Master Protocol Baseline Checklist
                    </h3>
                    <span className="font-audit-mono text-[11px] text-stone-500">
                      {dossier.master_protocol_summary.length} governing rules
                    </span>
                  </div>
                  <ul className="grid gap-2.5 sm:grid-cols-2">
                    {dossier.master_protocol_summary.map((rule, idx) => (
                      <li
                        key={idx}
                        className="flex items-start gap-2.5 rounded border border-[#e7dfcd] bg-white/80 px-3 py-2.5 text-sm text-stone-800"
                      >
                        <span className="mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded-sm bg-stone-800 font-audit-mono text-[11px] font-semibold text-amber-50">
                          {idx + 1}
                        </span>
                        <span className="leading-snug">{rule}</span>
                      </li>
                    ))}
                  </ul>
                </div>

                {/* 3-Column Arc Strip */}
                <div className="space-y-2.5">
                  <div className="flex items-center gap-2">
                    <span className="font-audit-mono text-[11px] font-semibold uppercase tracking-widest text-stone-500">
                      Canonical Motif Arc
                    </span>
                    <span className="h-px flex-1 bg-[#eae2d2]" />
                  </div>

                  <div className="grid gap-3 md:grid-cols-3">
                    <ArcStageCard
                      step="01"
                      label="Rule Setup & Growth"
                      body={dossier.arc_stages.setup_growth}
                      tone="border-t-stone-800"
                      showArrow
                    />
                    <ArcStageCard
                      step="02"
                      label="Case Tests & Exceptions"
                      body={dossier.arc_stages.tension_audit}
                      tone="border-t-sky-700"
                      showArrow
                    />
                    <ArcStageCard
                      step="03"
                      label="Convergence & Resolution"
                      body={dossier.arc_stages.resolution_shift}
                      tone="border-t-emerald-700"
                    />
                  </div>
                </div>

                {/* Subtle Audit Provenance Footer */}
                {dossier.meta && (
                  <div className="flex flex-wrap items-center justify-between gap-2 border-t border-[#ece5d5] pt-3 text-[11px] text-stone-500 font-audit-mono">
                    <div className="flex flex-wrap items-center gap-x-4 gap-y-1">
                      <span>
                        Slug:{" "}
                        <strong className="text-stone-700">
                          data/cache/{dossier.meta.slug}.json
                        </strong>
                      </span>
                      <span>
                        Candidates evaluated: {dossier.meta.candidate_count}
                      </span>
                      {dossier.meta.generated_at && (
                        <span>
                          Timestamp: {formatDate(dossier.meta.generated_at)}
                        </span>
                      )}
                    </div>
                    {dossier.meta.dropped_unverified_refs.length > 0 && (
                      <span className="text-amber-800">
                        Filtered unverified refs:{" "}
                        {dossier.meta.dropped_unverified_refs.join(", ")}
                      </span>
                    )}
                  </div>
                )}
              </div>
            </section>

            {/* Cross-Canonical Matrix, Relations & Lineage Drawer */}
            <CrossCanonicalPanel
              bingoLinks={dossier.bingo_matrix_links ?? []}
              relations={dossier.narrative_relations ?? []}
              lineageNotes={dossier.character_and_lineage_notes ?? []}
            />

            {/* Interactive Case & Statute Dossier (Main Body) */}
            <section className="space-y-4">
              <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                <div className="flex items-center gap-2">
                  <Filter className="h-4 w-4 text-stone-500" />
                  <h3 className="font-archival text-lg font-semibold text-stone-900">
                    Case &amp; Statute Dossier
                  </h3>
                  <span className="font-audit-mono text-xs text-stone-500">
                    ({filteredEntries.length} of {dossier.entries.length}{" "}
                    entries)
                  </span>
                </div>

                {/* Category Filter Pills */}
                <div className="flex flex-wrap items-center gap-1.5">
                  <button
                    type="button"
                    onClick={() => setActiveCategory("ALL")}
                    className={`rounded-full border px-3 py-1 text-xs font-medium transition ${
                      activeCategory === "ALL"
                        ? "border-stone-900 bg-stone-900 text-amber-50"
                        : "border-[#d8ceb8] bg-[#fffdf8] text-stone-700 hover:bg-[#f2ecdf]"
                    }`}
                  >
                    All ({dossier.entries.length})
                  </button>

                  {AUDIT_CATEGORIES.map((cat) => {
                    const cfg = CATEGORY_CONFIG[cat];
                    const count = categoryCounts[cat];
                    const active = activeCategory === cat;
                    return (
                      <button
                        key={cat}
                        type="button"
                        onClick={() => setActiveCategory(cat)}
                        disabled={count === 0}
                        className={`inline-flex items-center gap-1.5 rounded-full border px-3 py-1 text-xs font-medium transition ${
                          active
                            ? cfg.badgeClass
                            : count === 0
                              ? "border-[#e7dfcd] bg-[#f7f3ea] text-stone-400 cursor-not-allowed"
                              : "border-[#d8ceb8] bg-[#fffdf8] text-stone-700 hover:bg-[#f2ecdf]"
                        }`}
                      >
                        <span
                          className={`h-1.5 w-1.5 rounded-full ${
                            active ? "bg-current" : cfg.dotClass
                          }`}
                        />
                        {cfg.shortLabel} ({count})
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Entry Cards */}
              <div className="space-y-4">
                {filteredEntries.map((entry, idx) => (
                  <PassageAuditCard
                    key={`${entry.id}-${idx}`}
                    entry={entry}
                    index={dossier.entries.indexOf(entry) + 1}
                    copiedId={copiedId}
                    onCopy={handleCopy}
                  />
                ))}
              </div>
            </section>
          </>
        )}
      </main>
    </div>
  );
}

function ArcStageCard({
  step,
  label,
  body,
  tone,
  showArrow = false,
}: {
  step: string;
  label: string;
  body: string;
  tone: string;
  showArrow?: boolean;
}) {
  return (
    <div
      className={`relative rounded-lg border border-[#e3dac7] border-t-[3px] ${tone} bg-[#faf7f0] p-4 flex flex-col gap-2`}
    >
      <div className="flex items-center justify-between gap-2">
        <span className="font-audit-mono text-[11px] font-semibold uppercase tracking-wider text-stone-700">
          {step} · {label}
        </span>
        {showArrow && (
          <ArrowRight className="hidden md:block h-3.5 w-3.5 text-stone-400 shrink-0" />
        )}
      </div>
      <p className="text-sm leading-relaxed text-stone-700">{body}</p>
    </div>
  );
}

type CrossLayerTab = "bingo" | "relations" | "lineage";

function CrossCanonicalPanel({
  bingoLinks,
  relations,
  lineageNotes,
}: {
  bingoLinks: BingoMatrixLink[];
  relations: NarrativeRelation[];
  lineageNotes: CharacterLineageNote[];
}) {
  const totalCount =
    bingoLinks.length + relations.length + lineageNotes.length;

  const defaultTab: CrossLayerTab =
    bingoLinks.length > 0
      ? "bingo"
      : relations.length > 0
        ? "relations"
        : "lineage";

  const [activeTab, setActiveTab] = useState<CrossLayerTab>(defaultTab);
  const [expanded, setExpanded] = useState(true);

  if (totalCount === 0) return null;

  const effectiveTab: CrossLayerTab =
    (activeTab === "bingo" && bingoLinks.length > 0) ||
    (activeTab === "relations" && relations.length > 0) ||
    (activeTab === "lineage" && lineageNotes.length > 0)
      ? activeTab
      : defaultTab;

  return (
    <section className="rounded-xl border border-[#d8ceb8] bg-[#fffdf8] shadow-xs overflow-hidden">
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#e7dfcd] bg-[#f4eee2]/80 px-5 sm:px-6 py-3">
        <div className="flex flex-wrap items-center gap-2">
          <span className="font-audit-mono text-[11px] font-semibold uppercase tracking-widest text-stone-600">
            Structural Cross-Links
          </span>
          <div className="flex flex-wrap items-center gap-1.5">
            <button
              type="button"
              disabled={bingoLinks.length === 0}
              onClick={() => {
                setActiveTab("bingo");
                setExpanded(true);
              }}
              className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-xs font-medium transition ${
                expanded && effectiveTab === "bingo"
                  ? "border-stone-900 bg-stone-900 text-amber-50"
                  : bingoLinks.length === 0
                    ? "border-[#e7dfcd] bg-[#f7f3ea] text-stone-400 cursor-not-allowed"
                    : "border-[#d8ceb8] bg-white text-stone-700 hover:bg-[#f2ecdf]"
              }`}
            >
              <Grid2x2 className="h-3.5 w-3.5" />
              Bingo Matrix ({bingoLinks.length})
            </button>

            <button
              type="button"
              disabled={relations.length === 0}
              onClick={() => {
                setActiveTab("relations");
                setExpanded(true);
              }}
              className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-xs font-medium transition ${
                expanded && effectiveTab === "relations"
                  ? "border-stone-900 bg-stone-900 text-amber-50"
                  : relations.length === 0
                    ? "border-[#e7dfcd] bg-[#f7f3ea] text-stone-400 cursor-not-allowed"
                    : "border-[#d8ceb8] bg-white text-stone-700 hover:bg-[#f2ecdf]"
              }`}
            >
              <GitCompareArrows className="h-3.5 w-3.5" />
              Narrative Relations ({relations.length})
            </button>

            <button
              type="button"
              disabled={lineageNotes.length === 0}
              onClick={() => {
                setActiveTab("lineage");
                setExpanded(true);
              }}
              className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-xs font-medium transition ${
                expanded && effectiveTab === "lineage"
                  ? "border-stone-900 bg-stone-900 text-amber-50"
                  : lineageNotes.length === 0
                    ? "border-[#e7dfcd] bg-[#f7f3ea] text-stone-400 cursor-not-allowed"
                    : "border-[#d8ceb8] bg-white text-stone-700 hover:bg-[#f2ecdf]"
              }`}
            >
              <Users className="h-3.5 w-3.5" />
              Character &amp; Lineage ({lineageNotes.length})
            </button>
          </div>
        </div>

        <button
          type="button"
          onClick={() => setExpanded((prev) => !prev)}
          className="inline-flex items-center gap-1 rounded border border-[#d6ccb6] bg-white px-2.5 py-1 text-xs font-medium text-stone-700 transition hover:bg-[#f2ecdf]"
        >
          {expanded ? (
            <>
              <ChevronUp className="h-3.5 w-3.5" />
              Collapse
            </>
          ) : (
            <>
              <ChevronDown className="h-3.5 w-3.5" />
              Expand
            </>
          )}
        </button>
      </div>

      {expanded && (
        <div className="p-5 sm:p-6">
          {/* Tab 1: Bingo Matrix Links */}
          {effectiveTab === "bingo" && (
            <div className="space-y-3">
              <p className="text-xs text-stone-600">
                Direct mappings from concrete Old Testament physical or legal
                elements to New Testament self-identifications and fulfillments.
              </p>
              <div className="space-y-2.5">
                {bingoLinks.map((link, idx) => (
                  <div
                    key={idx}
                    className="rounded-lg border border-[#e3dac7] bg-[#faf7f0] p-4 space-y-2.5"
                  >
                    <div className="grid gap-2.5 md:grid-cols-[1fr_auto_1fr] md:items-center">
                      <div className="rounded border border-[#e5ddc9] bg-white px-3.5 py-2.5">
                        <div className="flex items-center justify-between gap-2 mb-0.5">
                          <span className="font-audit-mono text-[10px] font-semibold uppercase tracking-wider text-amber-900">
                            OT Object / Protocol
                          </span>
                          <span className="font-audit-mono text-[11px] font-semibold text-stone-700">
                            {link.ot_reference}
                          </span>
                        </div>
                        <p className="font-archival text-sm sm:text-[15px] font-semibold text-stone-900">
                          {link.ot_object}
                        </p>
                      </div>

                      <div className="hidden md:flex h-7 w-7 items-center justify-center rounded-full border border-[#d8ceb8] bg-white text-stone-600">
                        <ArrowRight className="h-3.5 w-3.5" />
                      </div>

                      <div className="rounded border border-emerald-200 bg-emerald-50/50 px-3.5 py-2.5">
                        <div className="flex items-center justify-between gap-2 mb-0.5">
                          <span className="font-audit-mono text-[10px] font-semibold uppercase tracking-wider text-emerald-900">
                            NT Fulfillment / Self-ID
                          </span>
                          <span className="font-audit-mono text-[11px] font-semibold text-emerald-950">
                            {link.nt_reference}
                          </span>
                        </div>
                        <p className="font-archival text-sm sm:text-[15px] font-semibold text-stone-900">
                          {link.nt_fulfillment}
                        </p>
                      </div>
                    </div>

                    <p className="text-sm leading-relaxed text-stone-700">
                      {link.mechanism}
                    </p>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* Tab 2: Narrative Relations */}
          {effectiveTab === "relations" && (
            <div className="space-y-3">
              <p className="text-xs text-stone-600">
                Explicit cross-testament structural tags identifying{" "}
                <strong>Foil</strong>, <strong>Parallel</strong>, and{" "}
                <strong>Continuation</strong> arcs.
              </p>
              <div className="grid gap-3 md:grid-cols-2">
                {relations.map((rel, idx) => {
                  const cfg = NARRATIVE_RELATION_CONFIG[rel.relation_type];
                  return (
                    <div
                      key={idx}
                      className="rounded-lg border border-[#e3dac7] bg-[#faf7f0] p-4 space-y-2.5"
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span
                          className={`inline-flex items-center rounded border px-2 py-0.5 font-audit-mono text-[10px] font-semibold uppercase tracking-wider ${cfg.badgeClass}`}
                        >
                          {cfg.label}
                        </span>
                        <span className="font-audit-mono text-[11px] text-stone-600">
                          {rel.from_reference} → {rel.to_reference}
                        </span>
                      </div>

                      <div className="rounded border border-[#e7dfcd] bg-white px-3 py-2 text-xs text-stone-800 space-y-1">
                        <div>
                          <span className="font-audit-mono text-[10px] uppercase text-stone-500 mr-1.5">
                            Anchor:
                          </span>
                          <strong className="font-semibold">
                            {rel.from_label}
                          </strong>
                        </div>
                        <div>
                          <span className="font-audit-mono text-[10px] uppercase text-stone-500 mr-1.5">
                            Counterpart:
                          </span>
                          <strong className="font-semibold">
                            {rel.to_label}
                          </strong>
                        </div>
                      </div>

                      <p className="text-sm leading-relaxed text-stone-700">
                        {rel.explanation}
                      </p>
                    </div>
                  );
                })}
              </div>
            </div>
          )}

          {/* Tab 3: Character & Lineage Notes */}
          {effectiveTab === "lineage" && (
            <div className="space-y-3">
              <p className="text-xs text-stone-600">
                Hebrew/Greek name meanings paired with explicit household,
                generational, or downstream biographical consequences.
              </p>
              <div className="grid gap-3 md:grid-cols-2">
                {lineageNotes.map((note, idx) => (
                  <div
                    key={idx}
                    className="rounded-lg border border-[#e3dac7] bg-[#faf7f0] p-4 space-y-2.5"
                  >
                    <div className="flex flex-wrap items-start justify-between gap-2">
                      <h4 className="font-archival text-base font-semibold text-stone-900">
                        {note.character}
                      </h4>
                      {note.references.length > 0 && (
                        <div className="flex flex-wrap gap-1">
                          {note.references.map((ref) => (
                            <span
                              key={ref}
                              className="rounded border border-[#dfd6c3] bg-white px-1.5 py-0.5 font-audit-mono text-[10px] font-medium text-stone-700"
                            >
                              {ref}
                            </span>
                          ))}
                        </div>
                      )}
                    </div>

                    <div className="rounded border border-amber-200/80 bg-amber-50/60 px-3 py-1.5 text-xs text-amber-950">
                      <span className="font-audit-mono text-[10px] font-semibold uppercase tracking-wider text-amber-900 mr-1.5">
                        Name Meaning:
                      </span>
                      {note.name_meaning}
                    </div>

                    <p className="text-sm leading-relaxed text-stone-700">
                      <span className="font-audit-mono text-[10px] font-semibold uppercase tracking-wider text-stone-500 mr-1.5">
                        Lineage / Outcome:
                      </span>
                      {note.generational_consequence}
                    </p>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      )}
    </section>
  );
}

function PassageAuditCard({
  entry,
  index,
  copiedId,
  onCopy,
}: {
  entry: PassageEntry;
  index: number;
  copiedId: string | null;
  onCopy: (text: string, id: string) => void;
}) {
  const cfg = CATEGORY_CONFIG[entry.category];

  return (
    <article
      className={`rounded-xl border border-[#d8ceb8] border-l-4 ${cfg.accentBorderClass} bg-[#fffdf8] shadow-xs overflow-hidden`}
    >
      {/* Card Header */}
      <div className="border-b border-[#ece5d5] bg-[#faf7f0]/80 px-5 sm:px-6 py-4">
        <div className="flex flex-col gap-2 sm:flex-row sm:items-start sm:justify-between">
          <div className="space-y-1">
            <div className="flex flex-wrap items-center gap-2">
              <span className="font-audit-mono text-[11px] font-semibold uppercase tracking-wider text-stone-500">
                Record {String(index).padStart(2, "0")}
              </span>
              <span
                className={`inline-flex items-center rounded border px-2 py-0.5 font-audit-mono text-[10px] font-semibold uppercase tracking-wider ${cfg.badgeClass}`}
              >
                {cfg.label}
              </span>
            </div>
            <h4 className="font-archival text-lg sm:text-xl font-semibold text-stone-900">
              {entry.title}
            </h4>
            <p className="text-xs sm:text-sm font-medium text-stone-600">
              {entry.subtitle}
            </p>
          </div>

          {entry.rules_checked.length > 0 && (
            <div className="flex flex-wrap gap-1.5 sm:max-w-md sm:justify-end">
              {entry.rules_checked.map((rule, rIdx) => (
                <span
                  key={rIdx}
                  className="inline-flex items-center rounded border border-[#dfd6c3] bg-white px-2 py-0.5 text-[11px] font-medium text-stone-700"
                >
                  {rule}
                </span>
              ))}
            </div>
          )}
        </div>
      </div>

      {/* Card Body: OBSERVATION -> TEXT -> INFERENCE */}
      <div className="px-5 sm:px-6 py-5 space-y-4">
        {/* OBSERVATION */}
        <div className="space-y-1.5">
          <div className="flex items-center gap-2">
            <span className="inline-flex items-center rounded border border-stone-300 bg-stone-100 px-2 py-0.5 font-audit-mono text-[10px] font-semibold uppercase tracking-widest text-stone-700">
              OBSERVATION
            </span>
          </div>
          <p className="text-sm sm:text-[15px] leading-relaxed text-stone-800">
            {entry.observation}
          </p>
        </div>

        {/* TEXT (Verbatim KJV) */}
        <div className="space-y-2">
          <div className="flex items-center gap-2">
            <span className="inline-flex items-center gap-1 rounded border border-amber-300/80 bg-amber-50 px-2 py-0.5 font-audit-mono text-[10px] font-semibold uppercase tracking-widest text-amber-950">
              <BookOpen className="h-3 w-3" />
              TEXT · KJV VERBATIM
            </span>
          </div>

          <div className="space-y-2.5">
            {entry.verses.map((verse, vIdx) => {
              const copyKey = `${entry.id}-v-${vIdx}`;
              return (
                <blockquote
                  key={`${verse.reference}-${vIdx}`}
                  className="group relative rounded-md border border-[#e5ddc9] bg-[#f7f3ea] px-4 py-3"
                >
                  <div className="flex items-center justify-between gap-2 mb-1">
                    <cite className="not-italic font-audit-mono text-xs font-semibold text-stone-900">
                      {verse.reference}
                    </cite>
                    <button
                      type="button"
                      onClick={() =>
                        onCopy(`${verse.reference} (KJV) — ${verse.text}`, copyKey)
                      }
                      className="inline-flex items-center gap-1 rounded px-1.5 py-0.5 text-[11px] text-stone-500 opacity-70 transition hover:bg-[#eae2d2] hover:text-stone-900 group-hover:opacity-100"
                      title="Copy verbatim verse"
                    >
                      {copiedId === copyKey ? (
                        <>
                          <Check className="h-3 w-3 text-emerald-700" />
                          Copied
                        </>
                      ) : (
                        <>
                          <Copy className="h-3 w-3" />
                          Copy
                        </>
                      )}
                    </button>
                  </div>
                  <p className="font-archival text-[15px] sm:text-base leading-relaxed text-stone-800">
                    {verse.text}
                  </p>
                </blockquote>
              );
            })}
          </div>
        </div>

        {/* INFERENCE */}
        {entry.inference && (
          <div className="rounded-lg border border-[#d6ccb6] bg-[#f2ecdf]/85 px-4 py-3.5 space-y-1.5">
            <span className="inline-flex items-center rounded border border-stone-700 bg-stone-800 px-2 py-0.5 font-audit-mono text-[10px] font-semibold uppercase tracking-widest text-amber-50">
              INFERENCE
            </span>
            <p className="text-sm sm:text-[15px] leading-relaxed text-stone-900">
              {entry.inference}
            </p>
          </div>
        )}
      </div>
    </article>
  );
}
