# Project Specification: Scripture Synthesis Engine (Audit & Motif Arc Explorer)

## 1. Core Objective
Build a local-first web application that replaces vague keyword-overlap graphs and cryptic 3D metaphors with a **structured, forensic-style Biblical Synthesis Engine**.

Given any biblical concept, motif, or multi-word combination (e.g., `"stoning"`, `"altar stones"`, `"sheep + blood + tabernacle"`, `"vows"`), the application:
1. Retrieves verified source passages from a local Bible dataset (KJV or WEB JSON) so verse text is never hallucinated.
2. Calls an LLM via **OpenRouter** using a strict structured JSON schema to audit how the concept operates across Scripture—extracting governing rules, statutory variations, procedural/narrative stress tests, and a single cohesive synthesis.
3. Caches completed syntheses locally (SQLite or local JSON cache) so repeated queries load instantaneously at zero API cost.
4. Renders the result in a clean, readable **Case Dossier / Audit UI** (zero abstract ponds, ripples, or 3D metaphors).

---

## 2. Analytical Framework ("The Forensic / Compliance Lens")
The synthesis model must evaluate passages using a structured **Rule $\rightarrow$ Case Audit $\rightarrow$ Cohesive Arc** methodology:
- **TEXT:** Exact verse reference and verbatim quote from the local Bible dataset.
- **OBSERVATION:** Plain-English summary of what the passage establishes, including specific actors, venues, prerequisites, or constraints.
- **AUDIT CLASSIFICATION:** Categorizes how the passage functions within the motif's arc:
  - `MASTER_PROTOCOL`: Foundational governing rules (e.g., witness thresholds, judicial authority, ritual specifications).
  - `STATUTE_VARIANT`: Specific rule applications that expand or narrow conditions (e.g., citizen vs. stranger, specific offense or material constraint).
  - `CASE_TEST_SUBVERSION`: Narrative or New Testament instances where the rule is tested, inverted, or missing prerequisites (e.g., John 8 missing co-defendant/witnesses).
  - `NON_STATUTORY_DEVIATION`: Instances where the motif occurs without lawful charge or with false witnesses (e.g., Adoram in 2 Chronicles 10:18; Stephen in Acts 7).
  - `CONVERGENCE_RESOLUTION`: Passages where separate physical elements or repeating rules resolve into a unified fulfillment.
- **INFERENCE:** Explicit synthesis explaining *why* the passages connect, what rules were met or violated, and how the pattern evolves from setup to resolution.

---

## 3. Recommended Tech Stack (Local-First)
- **Framework:** Next.js (App Router, TypeScript) or Vite + React + lightweight Node/Express backend (keep it self-contained in one repo).
- **Styling:** Tailwind CSS (clean, archival/editorial aesthetic—warm parchment or crisp off-white cards, clear badges for `TEXT`, `OBSERVATION`, `INFERENCE`, and status tags).
- **LLM Integration:** OpenRouter API (`https://openrouter.ai/api/v1/chat/completions`) using `OPENROUTER_API_KEY` from `.env.local`.
  - Default model configurable via `OPENROUTER_MODEL` (e.g., `anthropic/claude-sonnet-4` or `google/gemini-2.5-pro` for high-accuracy structured JSON synthesis).
  - Use OpenRouter's `response_format: { type: "json_object" }` (or structured schema) and validate with **Zod**.
- **Ground-Truth Data & Caching:**
  - Local public-domain KJV JSON file (`data/kjv.json`) bundled or downloaded on setup for exact verse lookup and keyword/phrase candidate retrieval.
  - Local file cache (`data/cache/<slug>.json`) or SQLite (`better-sqlite3`) to persist synthesized dossiers.

---

## 4. Application Architecture & Data Flow

### Step 1: Local Candidate Retrieval (`lib/bible.ts`)
- Parse user query (supports single terms like `altar` or multi-term combinations like `sheep + blood + tabernacle`).
- Search `data/kjv.json` for matching verses and co-occurrences.
- Group and cap top candidate passages (e.g., up to 40–60 key verses across Pentateuch, Historical/Wisdom, Prophets, Gospels, and Epistles) and pass them as grounded context to OpenRouter. Also expose a helper `getExactVerse(reference)` so the UI always displays 100% verbatim scripture text.

### Step 2: OpenRouter Synthesis Endpoint (`app/api/synthesize/route.ts`)
1. Normalize query into a cache key (e.g., `blood-sheep-tabernacle`).
2. Check `data/cache/` (unless `forceRefresh: true`). Return cached JSON immediately if found.
3. Construct prompt with:
   - System instructions enforcing the `MASTER_PROTOCOL` $\rightarrow$ `STATUTE_VARIANT` $\rightarrow$ `CASE_TEST` $\rightarrow$ `CONVERGENCE_RESOLUTION` analytical schema.
   - Few-shot example derived from the **Stoning / Order of Judgment** pattern (Leviticus 24, Deuteronomy 17, Deuteronomy 22, John 8, 2 Chronicles 10:18, Acts 7).
   - Grounded verse candidates from Step 1.
4. Call OpenRouter API, parse & validate response against the Zod schema below, verify verse references against `data/kjv.json`, save to cache, and return to client.

### Step 3: Strict Output JSON Schema (`lib/schema.ts`)
```ts
import { z } from "zod";

export const PassageEntrySchema = z.object({
  id: z.string(),
  title: z.string(), // e.g., "The order of judgment" or "The charge in John 8"
  subtitle: z.string(), // e.g., "The LORD · the judges · the witnesses · the people"
  category: z.enum([
    "MASTER_PROTOCOL",
    "STATUTE_VARIANT",
    "CASE_TEST_SUBVERSION",
    "NON_STATUTORY_DEVIATION",
    "CONVERGENCE_RESOLUTION",
  ]),
  verses: z.array(
    z.object({
      reference: z.string(), // e.g., "Deuteronomy 17:6"
      text: z.string(),      // Verified verbatim text
    })
  ),
  observation: z.string(),
  rules_checked: z.array(z.string()), // e.g., ["Requires 2-3 witnesses", "Both parties required"]
  inference: z.string().optional(),
});

export const SynthesisDossierSchema = z.object({
  query: z.string(),
  cohesive_explanation: z.string(), // Single unified narrative explaining the entire motif arc
  master_protocol_summary: z.array(z.string()), // Bullet checklist of governing rules/definitions
  arc_stages: z.object({
    setup_growth: z.string(),      // How rules/conditions accumulate
    tension_audit: z.string(),     // How cases test, subvert, or violate the rules
    resolution_shift: z.string(),  // How the pattern condenses or resolves
  }),
  entries: z.array(PassageEntrySchema),
});
```

---

## 5. UI Layout & Features (`app/page.tsx`)
1. **Header & Query Bar:**
   - Input field for any concept or combination (`"stoning"`, `"altar + uncut stone"`, `"sheep + blood + tabernacle"`, `"bread + tabernacle"`).
   - Quick-select preset chips for instant demoing (including pre-seeded or one-click dossiers).
   - Model selector dropdown (optional, defaulting to `.env.local` model) + "Regenerate" button.
2. **Executive Synthesis Card (Top Fold):**
   - **Cohesive Explanation:** Clean, readable paragraph answering *"What do all these passages mean when combined together?"*
   - **Master Protocol Checklist:** Bulleted list of the baseline rules/constraints governing the concept.
   - **3-Column Arc Strip:** `1. Rule Setup & Growth` $\rightarrow$ `2. Case Tests & Exceptions` $\rightarrow$ `3. Convergence & Resolution`.
3. **Interactive Case & Statute Dossier (Main Body):**
   - Filter pills by `category` (`All`, `Master Protocol`, `Statute Variants`, `Case Tests`, `Deviations`, `Resolution`).
   - Clean cards modeled after structured legal/study scrolls:
     - Title, subtitle, category badge, and `Rules Checked` pills.
     - `OBSERVATION` block.
     - `TEXT` blocks with exact scripture references and verbatim quotes.
     - `INFERENCE` callout box highlighting the synthesis takeaway.

---

## 6. Build Instructions for Antigravity
1. Initialize a Next.js TypeScript + Tailwind project in the current directory.
2. Download or include a clean public-domain `data/kjv.json` dataset (or write a quick setup script to fetch a standard KJV JSON corpus into `data/kjv.json`).
3. Create `.env.example` with `OPENROUTER_API_KEY=` and `OPENROUTER_MODEL=anthropic/claude-sonnet-4`.
4. Implement `lib/bible.ts`, `lib/schema.ts`, `app/api/synthesize/route.ts`, and `app/page.tsx` following the exact architecture above.
5. Include one pre-cached sample dossier (`data/cache/stoning.json`) so the UI works immediately on first boot even before an API key is entered.
6. Verify TypeScript compilation (`npm run build`) and start the dev server.
