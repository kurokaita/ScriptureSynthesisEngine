import { z } from "zod";

export const AUDIT_CATEGORIES = [
  "MASTER_PROTOCOL",
  "STATUTE_VARIANT",
  "CASE_TEST_SUBVERSION",
  "NON_STATUTORY_DEVIATION",
  "CONVERGENCE_RESOLUTION",
] as const;

export type AuditCategory = (typeof AUDIT_CATEGORIES)[number];

export const NARRATIVE_RELATION_TYPES = [
  "FOIL",
  "PARALLEL",
  "CONTINUATION",
] as const;

export type NarrativeRelationType = (typeof NARRATIVE_RELATION_TYPES)[number];

export const PassageVerseSchema = z.object({
  reference: z.string().min(1),
  text: z.string().min(1),
});

export const PassageEntrySchema = z.object({
  id: z.string().min(1),
  title: z.string().min(1),
  subtitle: z.string().min(1),
  category: z.enum(AUDIT_CATEGORIES),
  verses: z.array(PassageVerseSchema).min(1),
  observation: z.string().min(1),
  rules_checked: z.array(z.string()),
  inference: z.string().optional(),
});

export const CharacterLineageNoteSchema = z.object({
  character: z.string().min(1),
  name_meaning: z.string().min(1),
  generational_consequence: z.string().min(1),
  references: z.array(z.string().min(1)).default([]),
});

export const NarrativeRelationSchema = z.object({
  relation_type: z.enum(NARRATIVE_RELATION_TYPES),
  from_reference: z.string().min(1),
  from_label: z.string().min(1),
  to_reference: z.string().min(1),
  to_label: z.string().min(1),
  explanation: z.string().min(1),
});

export const BingoMatrixLinkSchema = z.object({
  ot_object: z.string().min(1),
  ot_reference: z.string().min(1),
  nt_fulfillment: z.string().min(1),
  nt_reference: z.string().min(1),
  mechanism: z.string().min(1),
});

export const SynthesisDossierSchema = z.object({
  query: z.string().min(1),
  cohesive_explanation: z.string().min(1),
  master_protocol_summary: z.array(z.string()).min(1),
  arc_stages: z.object({
    setup_growth: z.string().min(1),
    tension_audit: z.string().min(1),
    resolution_shift: z.string().min(1),
  }),
  entries: z.array(PassageEntrySchema).min(1),
  character_and_lineage_notes: z
    .array(CharacterLineageNoteSchema)
    .default([]),
  narrative_relations: z.array(NarrativeRelationSchema).default([]),
  bingo_matrix_links: z.array(BingoMatrixLinkSchema).default([]),
});

export const DossierMetaSchema = z.object({
  slug: z.string(),
  model: z.string(),
  generated_at: z.string(),
  candidate_count: z.number().int().nonnegative(),
  verified_verses: z.number().int().nonnegative(),
  dropped_unverified_refs: z.array(z.string()).default([]),
  retrieval_terms: z.array(z.string()).default([]),
  is_seed: z.boolean().optional(),
});

export const StoredDossierSchema = SynthesisDossierSchema.extend({
  meta: DossierMetaSchema.optional(),
});

export type PassageVerse = z.infer<typeof PassageVerseSchema>;
export type PassageEntry = z.infer<typeof PassageEntrySchema>;
export type CharacterLineageNote = z.infer<typeof CharacterLineageNoteSchema>;
export type NarrativeRelation = z.infer<typeof NarrativeRelationSchema>;
export type BingoMatrixLink = z.infer<typeof BingoMatrixLinkSchema>;
export type SynthesisDossier = z.infer<typeof SynthesisDossierSchema>;
export type DossierMeta = z.infer<typeof DossierMetaSchema>;
export type StoredDossier = z.infer<typeof StoredDossierSchema>;

export const NARRATIVE_RELATION_CONFIG: Record<
  NarrativeRelationType,
  {
    label: string;
    description: string;
    badgeClass: string;
  }
> = {
  FOIL: {
    label: "Foil",
    description: "Deliberate structural inversion or contrast exposing a broken rule.",
    badgeClass: "bg-rose-100/90 text-rose-950 border-rose-300",
  },
  PARALLEL: {
    label: "Parallel",
    description: "Repeating structural mirror across different eras or witnesses.",
    badgeClass: "bg-amber-100/90 text-amber-950 border-amber-300",
  },
  CONTINUATION: {
    label: "Continuation",
    description: "Direct legal, covenantal, or narrative carry-forward of the original rule.",
    badgeClass: "bg-emerald-100/90 text-emerald-950 border-emerald-300",
  },
};

export const CATEGORY_CONFIG: Record<
  AuditCategory,
  {
    label: string;
    shortLabel: string;
    description: string;
    badgeClass: string;
    accentBorderClass: string;
    dotClass: string;
  }
> = {
  MASTER_PROTOCOL: {
    label: "Master Protocol",
    shortLabel: "Master Protocol",
    description: "Foundational governing rules, prerequisites, and jurisdictional order.",
    badgeClass: "bg-stone-800 text-amber-50 border-stone-900",
    accentBorderClass: "border-l-stone-800",
    dotClass: "bg-stone-800",
  },
  STATUTE_VARIANT: {
    label: "Statute Variant",
    shortLabel: "Statute Variants",
    description: "Specific applications that expand, narrow, or qualify baseline rules.",
    badgeClass: "bg-amber-100/90 text-amber-950 border-amber-300",
    accentBorderClass: "border-l-amber-700",
    dotClass: "bg-amber-700",
  },
  CASE_TEST_SUBVERSION: {
    label: "Case Test / Subversion",
    shortLabel: "Case Tests",
    description: "Instances where the protocol is stress-tested, inverted, or missing prerequisites.",
    badgeClass: "bg-sky-100/80 text-sky-950 border-sky-300",
    accentBorderClass: "border-l-sky-700",
    dotClass: "bg-sky-700",
  },
  NON_STATUTORY_DEVIATION: {
    label: "Non-Statutory Deviation",
    shortLabel: "Deviations",
    description: "Occurrences outside lawful procedure, without valid charge, or via false witnesses.",
    badgeClass: "bg-rose-100/80 text-rose-950 border-rose-300",
    accentBorderClass: "border-l-rose-700",
    dotClass: "bg-rose-700",
  },
  CONVERGENCE_RESOLUTION: {
    label: "Convergence & Resolution",
    shortLabel: "Resolution",
    description: "Passages where repeating statutes or physical elements resolve into unified fulfillment.",
    badgeClass: "bg-emerald-100/80 text-emerald-950 border-emerald-300",
    accentBorderClass: "border-l-emerald-700",
    dotClass: "bg-emerald-700",
  },
};

export const RECOMMENDED_MODELS = [
  {
    id: "google/gemini-4-neon",
    label: "Gemini 4 Neon (Default)",
    tier: "Frontier",
  },
  {
    id: "anthropic/claude-sonnet-4",
    label: "Claude Sonnet 4",
    tier: "Balanced",
  },
  {
    id: "google/gemini-2.5-pro",
    label: "Gemini 2.5 Pro",
    tier: "Reasoning",
  },
  {
    id: "anthropic/claude-opus-4",
    label: "Claude Opus 4",
    tier: "Deep Audit",
  },
  {
    id: "openai/gpt-4.1",
    label: "GPT-4.1",
    tier: "Structured",
  },
] as const;

export const PRESET_QUERIES = [
  {
    query: "stoning",
    label: "Stoning",
    hint: "Order of judgment & witness audit",
  },
  {
    query: "altar + uncut stone",
    label: "Altar + Uncut Stone",
    hint: "No iron tool · living stones",
  },
  {
    query: "sheep + blood + tabernacle",
    label: "Sheep + Blood + Tabernacle",
    hint: "Sacrificial convergence",
  },
  {
    query: "bread + tabernacle",
    label: "Bread + Tabernacle",
    hint: "Shewbread & provision rules",
  },
  {
    query: "vows",
    label: "Vows",
    hint: "Binding oaths & release conditions",
  },
] as const;
