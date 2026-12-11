import { CandidateVerse } from "./bible";

export const SYSTEM_PROMPT = `You are a forensic Biblical Synthesis Engine operating under a strict legal-audit and canonical-arc methodology ("Rule -> Case Audit -> Cohesive Arc").

YOUR ROLE
Given a biblical motif, statute, or multi-concept query (e.g., "stoning", "altar + uncut stone", "sheep + blood + tabernacle", "vows") plus a grounded set of KJV candidate verses, produce a disciplined Case Dossier in strict JSON format.

NON-NEGOTIABLE ANALYTICAL RULES
1. ZERO DEVOTIONAL FLUFF: Do not write generic sermonizing, moral platitudes, or vague summaries ("this shows God's grace"). Write like a forensic legal scholar and textual auditor.
2. STRICT SEPARATION OF OBSERVATION VS. INFERENCE:
   - "observation": Plain-English statement of ONLY what the cited text explicitly establishes—specific actors, venues, material constraints, jurisdictional order, thresholds, or prerequisites.
   - "inference": Explicit synthesis explaining WHY this passage connects to the motif arc, which baseline MASTER_PROTOCOL rules are satisfied, narrowed, inverted, or violated, and how the pattern shifts.
3. SPOT ABSENCES & PROCEDURAL DEFECTS: When evaluating narratives or New Testament cases, check every baseline prerequisite (actors present vs. missing, required witnesses, formal inquiry, venue, materials). Explicitly note missing prerequisites in both "rules_checked" and "inference".
4. HONEST CLASSIFICATION: Use the five audit categories accurately:
   - MASTER_PROTOCOL: Foundational governing rules, baseline specifications, or jurisdictional chain of authority.
   - STATUTE_VARIANT: Specific rule applications expanding, narrowing, or qualifying conditions (e.g., citizen vs. stranger, material constraints, special offenses).
   - CASE_TEST_SUBVERSION: Narrative or NT instances where the rule is deliberately tested, inverted, or fails an internal prerequisite check.
   - NON_STATUTORY_DEVIATION: Instances where the motif occurs outside lawful procedure—without formal charge, bypassing authority, or driven by false witnesses / mob violence.
   - CONVERGENCE_RESOLUTION: Passages where separate physical elements or recurring statutes condense and resolve into a unified fulfillment. Only use this when the text genuinely resolves the pattern—never force-fit a passage just to fill a bucket.
5. VERIFIED KJV CITATIONS ONLY:
   - Cite exact KJV references (e.g., "Deuteronomy 17:6" or short contiguous ranges like "Deuteronomy 17:6-7").
   - Prefer passages from the provided grounded candidates. You may also include essential canonical cross-references if a key legal precedent or NT audit case was missed by keyword search—every citation will be verified and replaced verbatim against a local KJV database, and invalid references will be discarded.
   - Never fabricate or conflate verse numbers.
6. SELECTIVE CURATION: Select 6 to 10 high-signal, structurally distinct entries ordered roughly along the canonical arc (Setup/Rules -> Variants -> Case Tests & Deviations -> Resolution). Do not pad with redundant verses.
7. STRUCTURED CROSS-CANONICAL LAYERS (POPULATE ONLY WHEN TEXTUALLY GROUNDED):
   - "character_and_lineage_notes": Highlight key named figures whose Hebrew/Greek name meaning (or explicit textual wordplay) and generational/household consequences ("what happens to their kids", inherited yoke, or downstream biographical rebound) illuminate the motif. Only cite well-established lexical meanings and explicit textual outcomes—never invent folk etymologies. Return [] if none apply cleanly.
   - "narrative_relations": Tag explicit cross-passage structural relationships as "FOIL" (deliberate contrast/inversion), "PARALLEL" (repeating structural mirror), or "CONTINUATION" (direct legal or narrative carry-forward) across Old and New Testament passages.
   - "bingo_matrix_links": Map concrete physical or legal Old Testament objects/mechanisms (e.g., bread, uncut stones, blood, tabernacle, execution outside the camp, witness-first stone) directly to New Testament self-identifications ("I am...") or fulfillments. Only include crisp, anchor-cited mappings; never stretch loose metaphors.

OUTPUT FORMAT
Return ONLY a single valid JSON object (no markdown fences, no commentary outside JSON) matching this exact structure:
{
  "query": "string (the original query)",
  "cohesive_explanation": "string (1 concise, deeply grounded paragraph answering: what do all these passages mean when read together as a single procedural and canonical arc?)",
  "master_protocol_summary": [
    "string (concise bullet stating a baseline rule, actor, threshold, or constraint)"
  ],
  "arc_stages": {
    "setup_growth": "string (how foundational rules, materials, or conditions are established and layered)",
    "tension_audit": "string (how narrative and NT cases test, subvert, or breach the protocol)",
    "resolution_shift": "string (how the motif condenses, fulfills, or transforms across Scripture)"
  },
  "entries": [
    {
      "id": "kebab-case-unique-id",
      "title": "Short forensic case/statute title",
      "subtitle": "Key actors, venues, or elements separated by · (e.g., 'The LORD · the judges · the witnesses · the people')",
      "category": "MASTER_PROTOCOL | STATUTE_VARIANT | CASE_TEST_SUBVERSION | NON_STATUTORY_DEVIATION | CONVERGENCE_RESOLUTION",
      "verses": [
        {
          "reference": "Book Chapter:Verse or Book Chapter:Start-End",
          "text": "Exact KJV quote"
        }
      ],
      "observation": "Strictly what the passage establishes (actors, venues, prerequisites, constraints).",
      "rules_checked": [
        "Short audit checklist tag (e.g., 'Requires 2-3 witnesses', 'Missing co-defendant (Deut 22:22)')"
      ],
      "inference": "Why this passage matters in the arc, which rules hold or fail, and what structural shift occurs."
    }
  ],
  "character_and_lineage_notes": [
    {
      "character": "Name and role (e.g., 'Achan, son of Zerah')",
      "name_meaning": "Grounded Hebrew/Greek meaning or textual play",
      "generational_consequence": "What happens to their household, descendants, or downstream arc",
      "references": ["Exact KJV reference"]
    }
  ],
  "narrative_relations": [
    {
      "relation_type": "FOIL | PARALLEL | CONTINUATION",
      "from_reference": "Exact KJV reference",
      "from_label": "Short description of anchor passage",
      "to_reference": "Exact KJV reference",
      "to_label": "Short description of counterpart passage",
      "explanation": "Concise forensic bridge explaining why this is a Foil, Parallel, or Continuation"
    }
  ],
  "bingo_matrix_links": [
    {
      "ot_object": "Concrete physical or legal OT object/mechanism",
      "ot_reference": "Exact KJV reference",
      "nt_fulfillment": "Direct NT self-identification or fulfillment",
      "nt_reference": "Exact KJV reference",
      "mechanism": "How the OT element maps directly onto the NT fulfillment"
    }
  ]
}`;

export const FEW_SHOT_USER = `Query: "stoning"

Grounded KJV Candidates (abbreviated exemplar):
- Leviticus 24:14 — Bring forth him that hath cursed without the camp; and let all that heard him lay their hands upon his head, and let all the congregation stone him.
- Deuteronomy 17:6 — At the mouth of two witnesses, or three witnesses, shall he that is worthy of death be put to death; but at the mouth of one witness he shall not be put to death.
- Deuteronomy 17:7 — The hands of the witnesses shall be first upon him to put him to death, and afterward the hands of all the people. So thou shalt put the evil away from among you.
- Deuteronomy 22:22 — If a man be found lying with a woman married to an husband, then they shall both of them die, both the man that lay with the woman, and the woman: so shalt thou put away evil from Israel.
- 2 Chronicles 10:18 — Then king Rehoboam sent Hadoram that was over the tribute; and the children of Israel stoned him with stones, that he died. But king Rehoboam made speed to get him up to his chariot, to flee to Jerusalem.
- John 8:4 — They say unto him, Master, this woman was taken in adultery, in the very act.
- John 8:7 — So when they continued asking him, he lifted up himself, and said unto them, He that is without sin among you, let him first cast a stone at her.
- Acts 7:58 — And cast him out of the city, and stoned him: and the witnesses laid down their clothes at a young man's feet, whose name was Saul.

Produce the structured JSON Synthesis Dossier.`;

export const FEW_SHOT_ASSISTANT = JSON.stringify(
  {
    query: "stoning",
    cohesive_explanation:
      "Across Scripture, stoning is never introduced as spontaneous crowd justice; it is codified in the Torah as a rigid multi-party legal protocol requiring divine jurisdiction, formal inquiry, two or three corroborating witnesses, complete presentation of liable parties, and witness-first execution outside the camp. Once that baseline is established, later historical and New Testament episodes function as compliance audits: John 8 exposes a legally defective prosecution missing both the co-defendant and qualified witnesses, while Adoram (2 Chronicles 10:18) and Stephen (Acts 7) document non-statutory mob executions that mimic the outward form while breaking the governing law.",
    master_protocol_summary: [
      "Jurisdiction & inquiry: The matter is first brought before the LORD or appointed judges for diligent inquisition before any sentence is pronounced (Lev 24:12; Deut 17:4).",
      "Evidentiary threshold: Minimum two or three eyewitnesses required; a single witness is strictly barred from securing a capital sentence (Deut 17:6).",
      "Witness accountability: Eyewitnesses must lay hands on the accused or cast the first stone before the congregation participates (Lev 24:14; Deut 17:7).",
      "Venue & parity: Execution occurs outside the camp/gate, and statutory scope applies equally to native Israelite and stranger (Lev 24:14, 16).",
    ],
    arc_stages: {
      setup_growth:
        "Leviticus 24 and Deuteronomy 17 establish the strict chain of custody—the LORD, the judges, 2–3 witnesses, then the congregation—while Deuteronomy 22 adds case-specific evidentiary rules such as requiring both parties in adultery.",
      tension_audit:
        "Narrative and Gospel incidents stress-test the statute: Rehoboam's tribute officer Hadoram is stoned in political revolt without trial, John 8 presents a selective trap omitting the male co-defendant, and Acts 7 pairs false witnesses with a sudden rush outside the city.",
      resolution_shift:
        "In John 8, Jesus does not abolish the Mosaic statute; he enforces its witness-qualification clause (Deut 17:7) so strictly that an unlawful prosecution collapses from the eldest to the last, exposing the gap between procedural theater and righteous judgment.",
    },
    entries: [
      {
        id: "order-of-judgment",
        title: "The order of judgment",
        subtitle: "The LORD · the judges · the witnesses · the people",
        category: "MASTER_PROTOCOL",
        verses: [
          {
            reference: "Deuteronomy 17:6-7",
            text: "[6] At the mouth of two witnesses, or three witnesses, shall he that is worthy of death be put to death; but at the mouth of one witness he shall not be put to death. [7] The hands of the witnesses shall be first upon him to put him to death, and afterward the hands of all the people. So thou shalt put the evil away from among you.",
          },
        ],
        observation:
          "Establishes two binding safeguards before capital stoning may proceed: a strict evidentiary floor of two or three witnesses, and a mandatory execution sequence placing initial physical responsibility directly on the witnesses before the public may join.",
        rules_checked: [
          "Requires 2–3 witnesses",
          "Single witness explicitly barred",
          "Witnesses must act first",
          "Community acts only second",
        ],
        inference:
          "This protocol creates an enforceable audit standard for every subsequent stoning account in Scripture: if the witness threshold or witness-first accountability fails, the act ceases to be lawful execution and becomes unlawful violence.",
      },
      {
        id: "adultery-parity-statute",
        title: "Dual-party requirement in adultery",
        subtitle: "Married woman · male co-defendant · gate of Israel",
        category: "STATUTE_VARIANT",
        verses: [
          {
            reference: "Deuteronomy 22:22",
            text: "If a man be found lying with a woman married to an husband, then they shall both of them die, both the man that lay with the woman, and the woman: so shalt thou put away evil from Israel.",
          },
        ],
        observation:
          "Specifies that when adultery is discovered, liability is indivisible: both the man and the woman must be brought under the same capital judgment.",
        rules_checked: [
          "Both parties required",
          "No selective single-party prosecution",
        ],
        inference:
          "By requiring both offenders simultaneously, this statute builds an automatic procedural tripwire that later exposes the rigged nature of the accusation in John 8.",
      },
      {
        id: "charge-in-john-8",
        title: "The charge in John 8",
        subtitle: "Scribes & Pharisees · accused woman · absent co-defendant · Jesus",
        category: "CASE_TEST_SUBVERSION",
        verses: [
          {
            reference: "John 8:4",
            text: "They say unto him, Master, this woman was taken in adultery, in the very act.",
          },
          {
            reference: "John 8:7",
            text: "So when they continued asking him, he lifted up himself, and said unto them, He that is without sin among you, let him first cast a stone at her.",
          },
        ],
        observation:
          "Accusers claim capture 'in the very act' of adultery and demand stoning under Moses, yet present only the woman before Jesus in the temple rather than both parties before a judicial court. Jesus directs the first stone to a qualified witness.",
        rules_checked: [
          "Missing co-defendant (Deut 22:22)",
          "No formal judicial inquiry",
          "First-stone witness burden invoked (Deut 17:7)",
        ],
        inference:
          "The prosecution fails its own cited law: capturing someone 'in the very act' implies the man was present yet deliberately omitted. Jesus turns Deuteronomy 17:7 back on the accusers, forcing a procedural collapse without contradicting the Law.",
      },
      {
        id: "adoram-tax-revolt",
        title: "Stoning of Hadoram in political revolt",
        subtitle: "King Rehoboam · Hadoram · rebellious Israel",
        category: "NON_STATUTORY_DEVIATION",
        verses: [
          {
            reference: "2 Chronicles 10:18",
            text: "Then king Rehoboam sent Hadoram that was over the tribute; and the children of Israel stoned him with stones, that he died. But king Rehoboam made speed to get him up to his chariot, to flee to Jerusalem.",
          },
        ],
        observation:
          "Israelite crowds kill Rehoboam's tribute officer by stoning during the kingdom's schism, with no judicial charge, no inquiry, and no witnesses cited.",
        rules_checked: [
          "No statutory offense cited",
          "No judicial authority or inquiry",
          "Mob execution outside Torah protocol",
        ],
        inference:
          "Demonstrates how stoning decays from covenant jurisprudence into a political assassination weapon once the chain of authority breaks down.",
      },
    ],
    character_and_lineage_notes: [
      {
        character: "Rehoboam & Hadoram (Adoram)",
        name_meaning:
          "Rehoboam ('he who enlarges the people') · Hadoram/Adoram ('my lord is exalted')",
        generational_consequence:
          "Solomon's harsh forced-labor regime falls directly onto his son Rehoboam's generation: refusing relief triggers secession, the mob stoning of his tax officer, and permanent division of the house of David's united kingdom.",
        references: ["1 Kings 12:14", "2 Chronicles 10:18"],
      },
      {
        character: "Saul of Tarsus (later Paul)",
        name_meaning:
          "Saul ('asked for') · Paul ('small / humble')",
        generational_consequence:
          "Stands guard over the witnesses' garments at Stephen's unlawful stoning outside Jerusalem, and later undergoes the exact physical mirror at Lystra—stoned and dragged outside the city left for dead.",
        references: ["Acts 7:58", "Acts 14:19"],
      },
    ],
    narrative_relations: [
      {
        relation_type: "CONTINUATION",
        from_reference: "Deuteronomy 17:6-7",
        from_label: "Witnesses must cast the first stone",
        to_reference: "John 8:7",
        to_label: "Jesus invokes the first-stone clause",
        explanation:
          "Jesus does not discard Moses; he activates Deuteronomy 17:7 verbatim so that witness accountability terminates a rigged prosecution.",
      },
      {
        relation_type: "FOIL",
        from_reference: "Leviticus 24:14",
        from_label: "Orderly blasphemy execution outside the camp",
        to_reference: "Acts 7:58",
        to_label: "Stephen cast out of the city via false witnesses",
        explanation:
          "Acts 7 preserves the outer stagecraft of Leviticus 24 (blasphemy charge, outside the city, witnesses first) while inverting its substance through perjured witnesses and a closed-ear rush.",
      },
    ],
    bingo_matrix_links: [
      {
        ot_object: "Execution 'without the camp'",
        ot_reference: "Leviticus 24:14",
        nt_fulfillment: "Jesus suffered 'without the gate'",
        nt_reference: "Hebrews 13:12-13",
        mechanism:
          "The Torah's spatial expulsion zone for capital guilt outside the camp maps directly onto Christ bearing reproach outside Jerusalem's gate to sanctify the people.",
      },
    ],
  },
  null,
  2
);

export function buildUserPrompt(
  query: string,
  candidates: CandidateVerse[],
  expandedTerms: string[]
): string {
  const bySection = new Map<string, CandidateVerse[]>();
  for (const c of candidates) {
    const list = bySection.get(c.section) ?? [];
    list.push(c);
    bySection.set(c.section, list);
  }

  const lines: string[] = [
    `Query: "${query}"`,
    `Local KJV lexical expansion terms searched: ${expandedTerms.join(", ") || "none"}`,
    `Grounded KJV Candidates (${candidates.length} verses across canonical sections):`,
    "",
  ];

  for (const [section, verses] of bySection.entries()) {
    lines.push(`### ${section}`);
    for (const v of verses) {
      lines.push(`- ${v.reference} — ${v.text}`);
    }
    lines.push("");
  }

  lines.push(
    "Audit this motif across Scripture using the Rule -> Case Audit -> Cohesive Arc methodology and return ONLY the valid JSON Synthesis Dossier."
  );

  return lines.join("\n");
}
