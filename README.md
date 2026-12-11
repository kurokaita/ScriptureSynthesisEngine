# Scripture Synthesis Engine

A local-first **Forensic Biblical Synthesis Engine** (Audit & Motif Arc Explorer).

Given any biblical concept, statute, or multi-term motif (e.g., `"stoning"`, `"altar + uncut stone"`, `"sheep + blood + tabernacle"`, `"vows"`), the app retrieves grounded verses from a bundled public-domain KJV corpus, synthesizes a structured legal/canonical Case Dossier via OpenRouter, verifies every cited verse **verbatim** against the local Bible text, and caches the dossier locally on disk so repeat visits load instantaneously at $0 API cost.

---

## Analytical Framework

Instead of vague keyword graphs or generic summaries, every dossier follows a **Rule → Case Audit → Cohesive Arc** methodology:

- **`OBSERVATION`:** Strictly what the text establishes (actors, venues, prerequisites, materials, constraints).
- **`TEXT`:** 100% verbatim KJV scripture hydrated directly from `data/kjv.json` (never trusting LLM-quoted verse text).
- **`INFERENCE`:** Why the passages connect, which baseline rules are satisfied or violated, and how the canonical arc resolves.

Each passage is classified into one of five audit categories:

| Category | Role in the Motif Arc |
| :--- | :--- |
| `MASTER_PROTOCOL` | Foundational governing rules, prerequisites, and jurisdictional order |
| `STATUTE_VARIANT` | Specific applications expanding, narrowing, or qualifying baseline rules |
| `CASE_TEST_SUBVERSION` | Narrative or NT instances where the rule is stress-tested, inverted, or missing prerequisites |
| `NON_STATUTORY_DEVIATION` | Occurrences outside lawful procedure, without valid charge, or driven by false witnesses |
| `CONVERGENCE_RESOLUTION` | Passages where separate elements or repeating statutes resolve into unified fulfillment |

Each dossier also includes an optional collapsible **Structural Cross-Links** panel capturing:
- **Bingo Matrix (`bingo_matrix_links`):** Direct mappings from concrete Old Testament physical/legal objects (e.g., uncut stones, shewbread, execution *"without the camp"*) to New Testament self-identifications and fulfillments.
- **Narrative Relations (`narrative_relations`):** Explicit `FOIL`, `PARALLEL`, and `CONTINUATION` tags across Old and New Testament passages.
- **Character & Lineage Notes (`character_and_lineage_notes`):** Grounded Hebrew/Greek name meanings paired with household, generational, or downstream biographical consequences.

---

## Quickstart

### Prerequisites
- **Node.js 20+** (includes `npm`)
- An **[OpenRouter](https://openrouter.ai/keys) API key** for synthesizing new motifs *(optional to try the UI — a pre-cached `"stoning"` dossier works out of the box without a key)*

### 1. Clone & Install

```bash
git clone https://github.com/kurokaita/ScriptureSynthesisEngine.git
cd ScriptureSynthesisEngine
npm install
```

`data/kjv.json` (all 66 books / 31,102 KJV verses) is already bundled in the repository, so no extra corpus download is required. *(You can regenerate it anytime via `npm run setup:kjv`.)*

### 2. Configure Environment Variables

Copy `.env.example` to `.env.local` and add your OpenRouter API key:

```bash
cp .env.example .env.local
```

Edit `.env.local`:

```env
OPENROUTER_API_KEY=sk-or-v1-your-key-here
OPENROUTER_MODEL=google/gemini-4-neon
```

> **Model choice:** You can switch models right from the UI dropdown (or enter any custom OpenRouter model slug) and click **Regenerate** to re-audit a motif on a different model. Frontier reasoning models perform best at spotting missing procedural prerequisites and separating observation from inference.

### 3. Run Locally

```bash
npm run dev
```

Open [http://localhost:3000](http://localhost:3000) in your browser.

---

## How It Works

1. **Local Grounded Retrieval (`lib/bible.ts`):** Splits single or `+`-combined queries, expands modern terms to KJV lexical roots, scores verse + chapter-window proximity across all 31,102 verses, and selects up to 55 candidate passages balanced across the five canonical sections (*Pentateuch*, *Historical/Wisdom*, *Prophets*, *Gospels*, *Epistles*).
2. **Single OpenRouter Synthesis Call (`app/api/synthesize/route.ts`):** Sends the grounded candidates, forensic system rules, and a few-shot exemplar to OpenRouter, requesting one strict JSON object validated with **Zod** (`lib/schema.ts`).
3. **Verbatim Verification:** Every verse citation returned by the model is looked up locally via `getExactVerse()` against `data/kjv.json`. Verse text is overwritten verbatim from the local KJV file, and any invalid reference is filtered out.
4. **Local File Cache (`lib/cache.ts`):** Completed dossiers are written to `data/cache/<slug>.json` (kept out of Git via `.gitignore`, except the starter `stoning.json`). Revisiting a cached query makes **0 API calls**.

---

## Project Structure

```text
app/
  page.tsx                    # Server-rendered entry loading starter dossier & corpus status
  api/synthesize/route.ts     # Grounded retrieval -> OpenRouter -> Zod & KJV verification -> cache
  api/dossiers/route.ts       # Lists local cached dossiers and environment readiness
components/
  DossierExplorer.tsx         # Archival Case Dossier UI, filters, and Structural Cross-Links tabs
lib/
  bible.ts                    # KJV corpus loader, exact verse resolver, and proximity retrieval
  schema.ts                   # Zod schemas, audit categories, presets, and model options
  prompt.ts                   # Forensic audit system prompt and Stoning few-shot exemplar
  cache.ts                    # Local JSON dossier cache reader/writer
data/
  kjv.json                    # Public-domain KJV corpus (66 books, 31,102 verses)
  cache/stoning.json          # Pre-seeded starter dossier (works offline without an API key)
scripts/
  download-kjv.mjs            # Script to re-fetch/rebuild data/kjv.json from public-domain sources
```

---

## Scripts

- `npm run dev` — Start the Next.js development server
- `npm run build` — Create an optimized production build
- `npm run start` — Serve the production build
- `npm run typecheck` — Run TypeScript strict type checking (`tsc --noEmit`)
- `npm run setup:kjv` — Re-download and normalize `data/kjv.json`
