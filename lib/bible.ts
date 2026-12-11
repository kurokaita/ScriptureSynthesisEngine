import fs from "node:fs";
import path from "node:path";

export type CanonSection =
  | "Pentateuch"
  | "Historical/Wisdom"
  | "Prophets"
  | "Gospels"
  | "Epistles";

export interface BibleBook {
  name: string;
  abbrev: string;
  section: CanonSection;
  chapters: string[][];
}

export interface BibleCorpus {
  translation: string;
  source: string;
  totalBooks: number;
  totalVerses: number;
  books: BibleBook[];
}

export interface CandidateVerse {
  reference: string;
  book: string;
  chapter: number;
  verse: number;
  section: CanonSection;
  text: string;
  score: number;
  matchedGroups: number;
}

export interface RetrievalResult {
  query: string;
  slug: string;
  conceptGroups: string[];
  expandedTerms: string[];
  totalMatchedVerses: number;
  candidates: CandidateVerse[];
}

export interface ResolvedVerse {
  reference: string;
  text: string;
  verseCount: number;
}

const CANON_SECTIONS: CanonSection[] = [
  "Pentateuch",
  "Historical/Wisdom",
  "Prophets",
  "Gospels",
  "Epistles",
];

// Curated KJV lexical expansions so modern query phrasing finds archaic KJV wording
// (e.g., "uncut stone" -> KJV "hewn" / "whole stones" / "iron tool"; "stoning" -> "stone"/"stoned")
const KJV_SYNONYM_MAP: Record<string, string[]> = {
  stoning: ["stone", "stoned", "stones", "stonest"],
  stone: ["stone", "stoned", "stones", "stonest"],
  uncut: ["hewn", "unhewn", "iron", "tool", "whole"],
  unhewn: ["hewn", "unhewn", "iron", "tool", "whole"],
  hewn: ["hewn", "unhewn", "iron", "tool"],
  altar: ["altar", "altars"],
  sheep: ["sheep", "lamb", "lambs", "ram", "rams", "flock", "ewe", "ewes"],
  lamb: ["lamb", "lambs", "sheep", "flock", "passover"],
  blood: ["blood", "bloody", "sprinkle", "sprinkled", "atonement"],
  tabernacle: ["tabernacle", "tabernacles", "tent", "sanctuary", "congregation", "temple", "veil"],
  temple: ["temple", "sanctuary", "tabernacle", "house"],
  bread: ["bread", "shewbread", "loaves", "loaf", "manna", "unleavened", "wafer"],
  shewbread: ["shewbread", "bread", "loaves", "table"],
  vow: ["vow", "vowed", "vows", "vowest", "voweth", "oath", "swear", "sworn"],
  vows: ["vow", "vowed", "vows", "vowest", "voweth", "oath", "swear", "sworn"],
  oath: ["oath", "oaths", "swear", "sworn", "sware", "vow"],
  witness: ["witness", "witnesses", "witnessed", "testimony", "testify"],
  witnesses: ["witness", "witnesses", "witnessed", "testimony"],
  adultery: ["adultery", "adulterer", "adulteress", "adulterous"],
  blasphemy: ["blaspheme", "blasphemed", "blasphemeth", "blasphemy", "curse", "cursed"],
  sacrifice: ["sacrifice", "sacrifices", "sacrificed", "offering", "offerings", "burnt"],
  offering: ["offering", "offerings", "sacrifice", "oblation", "burnt"],
  atonement: ["atonement", "propitiation", "reconcile", "blood", "sprinkle"],
  sabbath: ["sabbath", "sabbaths", "rest", "seventh"],
  covenant: ["covenant", "covenants", "testament"],
  leprosy: ["leprosy", "leper", "lepers", "leprous"],
  clean: ["clean", "unclean", "cleanse", "cleansed", "purify", "defile", "defiled"],
  unclean: ["unclean", "uncleanness", "defile", "defiled", "clean"],
  firstborn: ["firstborn", "firstling", "firstlings"],
  priest: ["priest", "priests", "priesthood", "levite", "levites"],
  tithe: ["tithe", "tithes", "tithing", "tenth"],
  fasting: ["fast", "fasted", "fasting", "fastings"],
  forgiveness: ["forgive", "forgiven", "forgiveth", "forgiveness", "remission", "pardon"],
  redemption: ["redeem", "redeemed", "redeemer", "redemption", "ransom", "kinsman"],
  judgment: ["judgment", "judgments", "judge", "judges", "judged"],
  water: ["water", "waters", "wash", "washed", "washing", "baptize", "baptism"],
  fire: ["fire", "fiery", "burn", "burned", "burnt", "flame", "furnace"],
  anointing: ["anoint", "anointed", "anointing", "oil"],
  circumcision: ["circumcise", "circumcised", "circumcision", "uncircumcised"],
  passover: ["passover", "unleavened", "lamb", "doorpost", "lintel"],
  vineyard: ["vineyard", "vineyards", "vine", "vines", "grapes", "husbandman"],
  shepherd: ["shepherd", "shepherds", "flock", "sheep", "pasture"],
};

const STOP_WORDS = new Set([
  "a",
  "an",
  "the",
  "and",
  "or",
  "of",
  "in",
  "on",
  "to",
  "for",
  "with",
  "by",
  "from",
  "at",
  "into",
  "about",
  "as",
  "is",
  "are",
  "was",
  "were",
  "be",
]);

// Book alias normalization for exact verse lookups
const BOOK_ALIASES: Record<string, string> = {
  gen: "Genesis",
  ge: "Genesis",
  gn: "Genesis",
  exod: "Exodus",
  exo: "Exodus",
  ex: "Exodus",
  lev: "Leviticus",
  le: "Leviticus",
  lv: "Leviticus",
  num: "Numbers",
  nu: "Numbers",
  nm: "Numbers",
  nb: "Numbers",
  deut: "Deuteronomy",
  deu: "Deuteronomy",
  dt: "Deuteronomy",
  josh: "Joshua",
  jos: "Joshua",
  judg: "Judges",
  jdg: "Judges",
  jg: "Judges",
  ruth: "Ruth",
  ru: "Ruth",
  "1sam": "1 Samuel",
  "1sa": "1 Samuel",
  "1sm": "1 Samuel",
  "2sam": "2 Samuel",
  "2sa": "2 Samuel",
  "2sm": "2 Samuel",
  "1kgs": "1 Kings",
  "1ki": "1 Kings",
  "1kg": "1 Kings",
  "2kgs": "2 Kings",
  "2ki": "2 Kings",
  "2kg": "2 Kings",
  "1chr": "1 Chronicles",
  "1ch": "1 Chronicles",
  "1chron": "1 Chronicles",
  "2chr": "2 Chronicles",
  "2ch": "2 Chronicles",
  "2chron": "2 Chronicles",
  ezra: "Ezra",
  ezr: "Ezra",
  neh: "Nehemiah",
  ne: "Nehemiah",
  esth: "Esther",
  est: "Esther",
  job: "Job",
  jb: "Job",
  psalm: "Psalms",
  psalms: "Psalms",
  ps: "Psalms",
  psa: "Psalms",
  psm: "Psalms",
  prov: "Proverbs",
  pro: "Proverbs",
  pr: "Proverbs",
  eccl: "Ecclesiastes",
  ecc: "Ecclesiastes",
  eccles: "Ecclesiastes",
  song: "Song of Solomon",
  songs: "Song of Solomon",
  sos: "Song of Solomon",
  songofsongs: "Song of Solomon",
  canticles: "Song of Solomon",
  isa: "Isaiah",
  is: "Isaiah",
  jer: "Jeremiah",
  je: "Jeremiah",
  lam: "Lamentations",
  la: "Lamentations",
  ezek: "Ezekiel",
  eze: "Ezekiel",
  ezk: "Ezekiel",
  dan: "Daniel",
  da: "Daniel",
  dn: "Daniel",
  hos: "Hosea",
  ho: "Hosea",
  joel: "Joel",
  jl: "Joel",
  amos: "Amos",
  am: "Amos",
  obad: "Obadiah",
  ob: "Obadiah",
  jonah: "Jonah",
  jon: "Jonah",
  mic: "Micah",
  mi: "Micah",
  nah: "Nahum",
  na: "Nahum",
  hab: "Habakkuk",
  zeph: "Zephaniah",
  zep: "Zephaniah",
  hag: "Haggai",
  hg: "Haggai",
  zech: "Zechariah",
  zec: "Zechariah",
  mal: "Malachi",
  matt: "Matthew",
  mat: "Matthew",
  mt: "Matthew",
  mark: "Mark",
  mrk: "Mark",
  mk: "Mark",
  luke: "Luke",
  luk: "Luke",
  lk: "Luke",
  john: "John",
  joh: "John",
  jn: "John",
  acts: "Acts",
  act: "Acts",
  ac: "Acts",
  rom: "Romans",
  ro: "Romans",
  rm: "Romans",
  "1cor": "1 Corinthians",
  "1co": "1 Corinthians",
  "2cor": "2 Corinthians",
  "2co": "2 Corinthians",
  gal: "Galatians",
  ga: "Galatians",
  eph: "Ephesians",
  phil: "Philippians",
  php: "Philippians",
  col: "Colossians",
  "1thess": "1 Thessalonians",
  "1thes": "1 Thessalonians",
  "1th": "1 Thessalonians",
  "2thess": "2 Thessalonians",
  "2thes": "2 Thessalonians",
  "2th": "2 Thessalonians",
  "1tim": "1 Timothy",
  "1ti": "1 Timothy",
  "2tim": "2 Timothy",
  "2ti": "2 Timothy",
  titus: "Titus",
  tit: "Titus",
  phlm: "Philemon",
  phm: "Philemon",
  philem: "Philemon",
  heb: "Hebrews",
  jas: "James",
  jam: "James",
  jm: "James",
  "1pet": "1 Peter",
  "1pe": "1 Peter",
  "1pt": "1 Peter",
  "2pet": "2 Peter",
  "2pe": "2 Peter",
  "2pt": "2 Peter",
  "1john": "1 John",
  "1jn": "1 John",
  "1jo": "1 John",
  "2john": "2 John",
  "2jn": "2 John",
  "2jo": "2 John",
  "3john": "3 John",
  "3jn": "3 John",
  "3jo": "3 John",
  jude: "Jude",
  jud: "Jude",
  rev: "Revelation",
  re: "Revelation",
  revelations: "Revelation",
  apoc: "Revelation",
};

const SINGLE_CHAPTER_BOOKS = new Set([
  "Obadiah",
  "Philemon",
  "2 John",
  "3 John",
  "Jude",
]);

interface IndexedCorpus {
  corpus: BibleCorpus;
  bookMap: Map<string, BibleBook>;
}

const globalForBible = globalThis as unknown as {
  __kjvIndexed?: IndexedCorpus;
};

function getKjvFilePath(): string {
  return path.join(process.cwd(), "data", "kjv.json");
}

export function loadBibleCorpus(): IndexedCorpus {
  if (globalForBible.__kjvIndexed) {
    return globalForBible.__kjvIndexed;
  }

  const filePath = getKjvFilePath();
  if (!fs.existsSync(filePath)) {
    throw new Error(
      `KJV dataset not found at ${filePath}. Run "npm run setup:kjv" to download it.`
    );
  }

  const raw = fs.readFileSync(filePath, "utf-8");
  const corpus = JSON.parse(raw) as BibleCorpus;
  const bookMap = new Map<string, BibleBook>();

  for (const book of corpus.books) {
    const key = normalizeBookKey(book.name);
    bookMap.set(key, book);
    bookMap.set(normalizeBookKey(book.abbrev), book);
  }

  globalForBible.__kjvIndexed = { corpus, bookMap };
  return globalForBible.__kjvIndexed;
}

function normalizeBookKey(raw: string): string {
  return raw
    .toLowerCase()
    .replace(/\./g, "")
    .replace(/\s+/g, "")
    .replace(/^iii/, "3")
    .replace(/^ii/, "2")
    .replace(/^i(?=[a-z])/, "1")
    .replace(/^first/, "1")
    .replace(/^second/, "2")
    .replace(/^third/, "3");
}

function findBook(rawBook: string): BibleBook | null {
  const { bookMap } = loadBibleCorpus();
  const key = normalizeBookKey(rawBook);
  const direct = bookMap.get(key);
  if (direct) return direct;

  const aliasName = BOOK_ALIASES[key];
  if (aliasName) {
    return bookMap.get(normalizeBookKey(aliasName)) ?? null;
  }

  // Fallback prefix match for reasonably specific names (>= 4 chars)
  if (key.length >= 4) {
    for (const [k, book] of bookMap.entries()) {
      if (k.startsWith(key)) return book;
    }
  }

  return null;
}

/**
 * Deterministic, path-safe cache slug.
 * Example: "sheep + blood + tabernacle" -> "blood-sheep-tabernacle"
 */
export function normalizeQuerySlug(query: string): string {
  const parts = query
    .split("+")
    .map((part) =>
      part
        .trim()
        .toLowerCase()
        .replace(/[^a-z0-9\s-]/g, "")
        .replace(/\s+/g, "-")
        .replace(/-+/g, "-")
        .replace(/^-|-$/g, "")
    )
    .filter(Boolean);

  if (parts.length === 0) return "untitled-query";

  const uniqueSorted = Array.from(new Set(parts)).sort();
  return uniqueSorted.join("-").slice(0, 96);
}

/**
 * Looks up an exact single verse, verse range (e.g., "Deuteronomy 17:6-7"),
 * or comma-separated verse list (e.g., "Leviticus 24:14, 16") from local data/kjv.json.
 * Returns null if the reference is invalid or out of bounds.
 */
export function getExactVerse(reference: string): ResolvedVerse | null {
  const cleaned = reference
    .trim()
    .replace(/[–—]/g, "-")
    .replace(/\s+/g, " ");

  // Match "Book Chapter:VerseSpec" or single-chapter "Book VerseSpec"
  const match = cleaned.match(/^((?:[1-3]\s*)?[A-Za-z.\s]+?)\s+(\d+)(?::([\d,\s-]+))?$/);
  if (!match) return null;

  const rawBook = match[1].trim();
  const firstNum = Number(match[2]);
  const verseSpec = match[3]?.trim();

  const book = findBook(rawBook);
  if (!book) return null;

  let chapterNum: number;
  let verseListSpec: string;

  if (verseSpec) {
    chapterNum = firstNum;
    verseListSpec = verseSpec;
  } else if (SINGLE_CHAPTER_BOOKS.has(book.name)) {
    chapterNum = 1;
    verseListSpec = String(firstNum);
  } else {
    // Chapter-only reference without verse numbers is not a specific verse citation
    return null;
  }

  const chapter = book.chapters[chapterNum - 1];
  if (!chapter) return null;

  const verseNums: number[] = [];
  const segments = verseListSpec.split(",").map((s) => s.trim()).filter(Boolean);

  for (const seg of segments) {
    if (seg.includes("-")) {
      const [startStr, endStr] = seg.split("-").map((s) => s.trim());
      const start = Number(startStr);
      const end = Number(endStr);
      if (
        !Number.isInteger(start) ||
        !Number.isInteger(end) ||
        start < 1 ||
        end < start ||
        end > chapter.length
      ) {
        return null;
      }
      // Guard against overly huge ranges while keeping legitimate pericopes intact
      const cappedEnd = Math.min(end, start + 11);
      for (let v = start; v <= cappedEnd; v++) {
        if (!verseNums.includes(v)) verseNums.push(v);
      }
    } else {
      const v = Number(seg);
      if (!Number.isInteger(v) || v < 1 || v > chapter.length) {
        return null;
      }
      if (!verseNums.includes(v)) verseNums.push(v);
    }
  }

  if (verseNums.length === 0) return null;

  if (verseNums.length === 1) {
    const v = verseNums[0];
    return {
      reference: `${book.name} ${chapterNum}:${v}`,
      text: chapter[v - 1],
      verseCount: 1,
    };
  }

  // Format canonical reference compactly if contiguous
  const isContiguous = verseNums.every(
    (v, i) => i === 0 || v === verseNums[i - 1] + 1
  );
  const formattedSpec = isContiguous
    ? `${verseNums[0]}–${verseNums[verseNums.length - 1]}`
    : verseNums.join(", ");

  const text = verseNums.map((v) => `[${v}] ${chapter[v - 1]}`).join(" ");

  return {
    reference: `${book.name} ${chapterNum}:${formattedSpec}`,
    text,
    verseCount: verseNums.length,
  };
}

function generateMorphVariants(word: string): string[] {
  const variants = new Set<string>([word]);

  if (KJV_SYNONYM_MAP[word]) {
    for (const syn of KJV_SYNONYM_MAP[word]) {
      variants.add(syn);
    }
  }

  // Basic English & KJV morphological stems
  if (word.endsWith("ing") && word.length > 5) {
    const stem = word.slice(0, -3);
    variants.add(stem);
    variants.add(`${stem}e`);
    variants.add(`${stem}ed`);
    variants.add(`${stem}s`);
    variants.add(`${stem}es`);
    if (KJV_SYNONYM_MAP[stem]) {
      for (const syn of KJV_SYNONYM_MAP[stem]) variants.add(syn);
    }
    if (KJV_SYNONYM_MAP[`${stem}e`]) {
      for (const syn of KJV_SYNONYM_MAP[`${stem}e`]) variants.add(syn);
    }
  }

  if (word.endsWith("ies") && word.length > 4) {
    variants.add(`${word.slice(0, -3)}y`);
  } else if (word.endsWith("es") && word.length > 4) {
    variants.add(word.slice(0, -2));
    variants.add(word.slice(0, -1));
  } else if (word.endsWith("s") && word.length > 3 && !word.endsWith("ss")) {
    const singular = word.slice(0, -1);
    variants.add(singular);
    if (KJV_SYNONYM_MAP[singular]) {
      for (const syn of KJV_SYNONYM_MAP[singular]) variants.add(syn);
    }
  }

  if (word.endsWith("ed") && word.length > 4) {
    variants.add(word.slice(0, -2));
    variants.add(word.slice(0, -1));
  }

  // Add common KJV inflections for short base nouns/verbs
  if (word.length >= 4 && !word.endsWith("s") && !word.endsWith("ing")) {
    variants.add(`${word}s`);
    variants.add(`${word}ed`);
    variants.add(`${word}eth`);
  }

  return Array.from(variants).filter((v) => v.length >= 3);
}

interface ParsedConceptGroup {
  raw: string;
  primaryWords: string[];
  expandedTerms: string[];
  primaryRegexes: RegExp[];
  expandedRegexes: RegExp[];
}

function escapeRegex(str: string): string {
  return str.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

function parseConceptGroups(query: string): ParsedConceptGroup[] {
  const rawGroups = query
    .split("+")
    .map((g) => g.trim())
    .filter(Boolean);

  const groups: ParsedConceptGroup[] = [];

  for (const raw of rawGroups) {
    const tokens = raw
      .toLowerCase()
      .replace(/[^a-z0-9\s]/g, " ")
      .split(/\s+/)
      .filter((t) => t.length >= 2 && !STOP_WORDS.has(t));

    if (tokens.length === 0) continue;

    const expandedSet = new Set<string>();
    for (const token of tokens) {
      for (const v of generateMorphVariants(token)) {
        expandedSet.add(v);
      }
    }

    const expandedTerms = Array.from(expandedSet);
    const primaryRegexes = tokens.map(
      (t) => new RegExp(`\\b${escapeRegex(t)}\\b`, "i")
    );
    const expandedRegexes = expandedTerms.map(
      (t) => new RegExp(`\\b${escapeRegex(t)}\\b`, "i")
    );

    groups.push({
      raw,
      primaryWords: tokens,
      expandedTerms,
      primaryRegexes,
      expandedRegexes,
    });
  }

  return groups;
}

/**
 * Retrieves up to `maxVerses` grounded KJV candidate verses balanced across
 * all five biblical sections, using lexical expansion + pericope proximity scoring.
 */
export function retrieveCandidatePassages(
  query: string,
  maxVerses = 55
): RetrievalResult {
  const { corpus } = loadBibleCorpus();
  const slug = normalizeQuerySlug(query);
  const groups = parseConceptGroups(query);

  if (groups.length === 0) {
    return {
      query,
      slug,
      conceptGroups: [],
      expandedTerms: [],
      totalMatchedVerses: 0,
      candidates: [],
    };
  }

  const allExpandedTerms = Array.from(
    new Set(groups.flatMap((g) => g.expandedTerms))
  );

  // Also test exact multi-word phrase matches (e.g. "altar stones" or "hewn stone")
  const phraseRegexes = groups
    .filter((g) => g.primaryWords.length > 1)
    .map((g) => new RegExp(`\\b${g.primaryWords.map(escapeRegex).join("\\s+")}\\b`, "i"));

  const allScored: CandidateVerse[] = [];

  for (const book of corpus.books) {
    for (let chIdx = 0; chIdx < book.chapters.length; chIdx++) {
      const verses = book.chapters[chIdx];
      const chapterNum = chIdx + 1;

      // Pass 1: score each verse's direct hits per concept group
      const verseGroupHits: number[][] = []; // per verse, array of scores per group
      const chapterHasGroup = new Array<boolean>(groups.length).fill(false);

      for (let vIdx = 0; vIdx < verses.length; vIdx++) {
        const text = verses[vIdx];
        const perGroup = new Array<number>(groups.length).fill(0);

        for (let gIdx = 0; gIdx < groups.length; gIdx++) {
          const group = groups[gIdx];
          let gScore = 0;

          for (const re of group.primaryRegexes) {
            if (re.test(text)) gScore += 3.0;
          }
          for (const re of group.expandedRegexes) {
            if (re.test(text)) gScore += 1.25;
          }

          if (gScore > 0) {
            // Cap single-group contribution per verse so repetitive words don't distort
            perGroup[gIdx] = Math.min(gScore, 7.0);
            chapterHasGroup[gIdx] = true;
          }
        }

        verseGroupHits.push(perGroup);
      }

      // Skip chapter entirely if zero groups matched anywhere
      const chapterGroupCount = chapterHasGroup.filter(Boolean).length;
      if (chapterGroupCount === 0) continue;

      // Pass 2: combine direct verse match + ±4 verse pericope window proximity
      for (let vIdx = 0; vIdx < verses.length; vIdx++) {
        const directScores = verseGroupHits[vIdx];
        let directMatchedGroups = 0;
        let directScore = 0;

        for (let gIdx = 0; gIdx < groups.length; gIdx++) {
          if (directScores[gIdx] > 0) {
            directMatchedGroups++;
            directScore += directScores[gIdx];
          }
        }

        if (directMatchedGroups === 0) continue;

        // Check nearby verses (±4) for complementary concept groups
        const windowMatched = directScores.map((s) => s > 0);
        const winStart = Math.max(0, vIdx - 4);
        const winEnd = Math.min(verses.length - 1, vIdx + 4);
        for (let w = winStart; w <= winEnd; w++) {
          if (w === vIdx) continue;
          for (let gIdx = 0; gIdx < groups.length; gIdx++) {
            if (verseGroupHits[w][gIdx] > 0) {
              windowMatched[gIdx] = true;
            }
          }
        }

        const windowGroupCount = windowMatched.filter(Boolean).length;

        let totalScore = directScore;

        // Strong bonus for exact phrase matches
        for (const pre of phraseRegexes) {
          if (pre.test(verses[vIdx])) totalScore += 6.0;
        }

        // Major multiplier for multi-concept convergence
        if (groups.length > 1) {
          if (directMatchedGroups === groups.length) {
            totalScore += 18.0;
          } else if (directMatchedGroups > 1) {
            totalScore += directMatchedGroups * 6.0;
          }

          if (windowGroupCount === groups.length) {
            totalScore += 11.0;
          } else if (windowGroupCount > directMatchedGroups) {
            totalScore += (windowGroupCount - directMatchedGroups) * 4.5;
          }

          if (chapterGroupCount === groups.length) {
            totalScore += 4.0;
          }
        }

        allScored.push({
          reference: `${book.name} ${chapterNum}:${vIdx + 1}`,
          book: book.name,
          chapter: chapterNum,
          verse: vIdx + 1,
          section: book.section,
          text: verses[vIdx],
          score: Number(totalScore.toFixed(2)),
          matchedGroups: Math.max(directMatchedGroups, windowGroupCount),
        });
      }
    }
  }

  // Sort descending by score, then canonical order stability
  allScored.sort((a, b) => b.score - a.score);

  // Select section-balanced top candidates with per-chapter cap so one book never floods context
  const selected: CandidateVerse[] = [];
  const selectedRefs = new Set<string>();
  const chapterCounts = new Map<string, number>();
  const MAX_PER_CHAPTER = 3;

  const canTake = (v: CandidateVerse) => {
    if (selectedRefs.has(v.reference)) return false;
    const chKey = `${v.book}:${v.chapter}`;
    return (chapterCounts.get(chKey) ?? 0) < MAX_PER_CHAPTER;
  };

  const take = (v: CandidateVerse) => {
    selected.push(v);
    selectedRefs.add(v.reference);
    const chKey = `${v.book}:${v.chapter}`;
    chapterCounts.set(chKey, (chapterCounts.get(chKey) ?? 0) + 1);
  };

  // Round 1: guarantee canonical representation across all 5 sections (up to 8 per section)
  const perSectionQuota = Math.max(6, Math.floor((maxVerses * 0.72) / CANON_SECTIONS.length));
  for (const section of CANON_SECTIONS) {
    let takenInSection = 0;
    for (const v of allScored) {
      if (v.section !== section) continue;
      if (!canTake(v)) continue;
      take(v);
      takenInSection++;
      if (takenInSection >= perSectionQuota || selected.length >= maxVerses) {
        break;
      }
    }
  }

  // Round 2: fill remaining slots with highest-scoring candidates globally
  for (const v of allScored) {
    if (selected.length >= maxVerses) break;
    if (!canTake(v)) continue;
    take(v);
  }

  // Sort final candidates in canonical order so the LLM reads the biblical arc cleanly
  const bookOrder = new Map<string, number>();
  corpus.books.forEach((b, i) => bookOrder.set(b.name, i));
  selected.sort((a, b) => {
    const bo = (bookOrder.get(a.book) ?? 0) - (bookOrder.get(b.book) ?? 0);
    if (bo !== 0) return bo;
    if (a.chapter !== b.chapter) return a.chapter - b.chapter;
    return a.verse - b.verse;
  });

  return {
    query,
    slug,
    conceptGroups: groups.map((g) => g.raw),
    expandedTerms: allExpandedTerms.slice(0, 32),
    totalMatchedVerses: allScored.length,
    candidates: selected,
  };
}
