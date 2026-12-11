#!/usr/bin/env node
/**
 * Downloads a public-domain King James Version (KJV) Bible corpus
 * and normalizes it into data/kjv.json for exact verbatim verse lookup
 * and local candidate retrieval.
 */

import fs from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(__dirname, "..");
const OUTPUT_PATH = path.join(ROOT, "data", "kjv.json");

const CANONICAL_BOOKS = [
  // Pentateuch (1-5)
  { name: "Genesis", abbrev: "Gen", section: "Pentateuch" },
  { name: "Exodus", abbrev: "Exod", section: "Pentateuch" },
  { name: "Leviticus", abbrev: "Lev", section: "Pentateuch" },
  { name: "Numbers", abbrev: "Num", section: "Pentateuch" },
  { name: "Deuteronomy", abbrev: "Deut", section: "Pentateuch" },
  // Historical & Wisdom (6-22)
  { name: "Joshua", abbrev: "Josh", section: "Historical/Wisdom" },
  { name: "Judges", abbrev: "Judg", section: "Historical/Wisdom" },
  { name: "Ruth", abbrev: "Ruth", section: "Historical/Wisdom" },
  { name: "1 Samuel", abbrev: "1Sam", section: "Historical/Wisdom" },
  { name: "2 Samuel", abbrev: "2Sam", section: "Historical/Wisdom" },
  { name: "1 Kings", abbrev: "1Kgs", section: "Historical/Wisdom" },
  { name: "2 Kings", abbrev: "2Kgs", section: "Historical/Wisdom" },
  { name: "1 Chronicles", abbrev: "1Chr", section: "Historical/Wisdom" },
  { name: "2 Chronicles", abbrev: "2Chr", section: "Historical/Wisdom" },
  { name: "Ezra", abbrev: "Ezra", section: "Historical/Wisdom" },
  { name: "Nehemiah", abbrev: "Neh", section: "Historical/Wisdom" },
  { name: "Esther", abbrev: "Esth", section: "Historical/Wisdom" },
  { name: "Job", abbrev: "Job", section: "Historical/Wisdom" },
  { name: "Psalms", abbrev: "Ps", section: "Historical/Wisdom" },
  { name: "Proverbs", abbrev: "Prov", section: "Historical/Wisdom" },
  { name: "Ecclesiastes", abbrev: "Eccl", section: "Historical/Wisdom" },
  { name: "Song of Solomon", abbrev: "Song", section: "Historical/Wisdom" },
  // Prophets (23-39)
  { name: "Isaiah", abbrev: "Isa", section: "Prophets" },
  { name: "Jeremiah", abbrev: "Jer", section: "Prophets" },
  { name: "Lamentations", abbrev: "Lam", section: "Prophets" },
  { name: "Ezekiel", abbrev: "Ezek", section: "Prophets" },
  { name: "Daniel", abbrev: "Dan", section: "Prophets" },
  { name: "Hosea", abbrev: "Hos", section: "Prophets" },
  { name: "Joel", abbrev: "Joel", section: "Prophets" },
  { name: "Amos", abbrev: "Amos", section: "Prophets" },
  { name: "Obadiah", abbrev: "Obad", section: "Prophets" },
  { name: "Jonah", abbrev: "Jonah", section: "Prophets" },
  { name: "Micah", abbrev: "Mic", section: "Prophets" },
  { name: "Nahum", abbrev: "Nah", section: "Prophets" },
  { name: "Habakkuk", abbrev: "Hab", section: "Prophets" },
  { name: "Zephaniah", abbrev: "Zeph", section: "Prophets" },
  { name: "Haggai", abbrev: "Hag", section: "Prophets" },
  { name: "Zechariah", abbrev: "Zech", section: "Prophets" },
  { name: "Malachi", abbrev: "Mal", section: "Prophets" },
  // Gospels & Acts (40-44)
  { name: "Matthew", abbrev: "Matt", section: "Gospels" },
  { name: "Mark", abbrev: "Mark", section: "Gospels" },
  { name: "Luke", abbrev: "Luke", section: "Gospels" },
  { name: "John", abbrev: "John", section: "Gospels" },
  { name: "Acts", abbrev: "Acts", section: "Gospels" },
  // Epistles & Revelation (45-66)
  { name: "Romans", abbrev: "Rom", section: "Epistles" },
  { name: "1 Corinthians", abbrev: "1Cor", section: "Epistles" },
  { name: "2 Corinthians", abbrev: "2Cor", section: "Epistles" },
  { name: "Galatians", abbrev: "Gal", section: "Epistles" },
  { name: "Ephesians", abbrev: "Eph", section: "Epistles" },
  { name: "Philippians", abbrev: "Phil", section: "Epistles" },
  { name: "Colossians", abbrev: "Col", section: "Epistles" },
  { name: "1 Thessalonians", abbrev: "1Thess", section: "Epistles" },
  { name: "2 Thessalonians", abbrev: "2Thess", section: "Epistles" },
  { name: "1 Timothy", abbrev: "1Tim", section: "Epistles" },
  { name: "2 Timothy", abbrev: "2Tim", section: "Epistles" },
  { name: "Titus", abbrev: "Titus", section: "Epistles" },
  { name: "Philemon", abbrev: "Phlm", section: "Epistles" },
  { name: "Hebrews", abbrev: "Heb", section: "Epistles" },
  { name: "James", abbrev: "Jas", section: "Epistles" },
  { name: "1 Peter", abbrev: "1Pet", section: "Epistles" },
  { name: "2 Peter", abbrev: "2Pet", section: "Epistles" },
  { name: "1 John", abbrev: "1John", section: "Epistles" },
  { name: "2 John", abbrev: "2John", section: "Epistles" },
  { name: "3 John", abbrev: "3John", section: "Epistles" },
  { name: "Jude", abbrev: "Jude", section: "Epistles" },
  { name: "Revelation", abbrev: "Rev", section: "Epistles" },
];

const SOURCES = [
  {
    name: "scrollmapper/bible_databases (KJV)",
    url: "https://raw.githubusercontent.com/scrollmapper/bible_databases/master/formats/json/KJV.json",
    parse(raw) {
      // Expected shape: { translation, books: [{ name, chapters: [{ chapter, verses: [{ verse, text }] }] }] }
      const booksList = Array.isArray(raw) ? raw : raw.books;
      if (!Array.isArray(booksList) || booksList.length !== 66) {
        throw new Error(`Unexpected book count: ${booksList?.length}`);
      }
      return booksList.map((book, idx) => {
        const meta = CANONICAL_BOOKS[idx];
        const chapters = book.chapters.map((ch) => {
          if (Array.isArray(ch)) return ch.map(cleanVerseText);
          return ch.verses
            .slice()
            .sort((a, b) => Number(a.verse) - Number(b.verse))
            .map((v) => cleanVerseText(v.text));
        });
        return { ...meta, chapters };
      });
    },
  },
  {
    name: "thiagobodruk/bible (en_kjv.json)",
    url: "https://raw.githubusercontent.com/thiagobodruk/bible/master/json/en_kjv.json",
    parse(raw) {
      if (!Array.isArray(raw) || raw.length !== 66) {
        throw new Error(`Unexpected book count: ${raw?.length}`);
      }
      return raw.map((book, idx) => {
        const meta = CANONICAL_BOOKS[idx];
        const chapters = book.chapters.map((ch) =>
          ch.map((v) => cleanThiagoText(v))
        );
        return { ...meta, chapters };
      });
    },
  },
];

function cleanVerseText(text) {
  return String(text ?? "")
    .replace(/^\uFEFF/, "")
    .replace(/¶\s*/g, "")
    .replace(/\s+/g, " ")
    .trim();
}

function cleanThiagoText(text) {
  // thiagobodruk encodes KJV translators' italics as {word} and marginal notes as {word: Heb. ...}
  let cleaned = String(text ?? "")
    .replace(/^\uFEFF/, "")
    .replace(/¶\s*/g, "");
  // Remove marginal gloss notes like {something: Heb. ...} or {or, ...}
  cleaned = cleaned.replace(/\{[^}]*:\s*[^}]*\}/g, "");
  // Unwrap simple italicized words {was} -> was
  cleaned = cleaned.replace(/\{([^{}]+)\}/g, "$1");
  return cleaned.replace(/\s+/g, " ").trim();
}

async function main() {
  for (const source of SOURCES) {
    try {
      console.log(`Fetching KJV corpus from ${source.name}...`);
      const res = await fetch(source.url, {
        headers: { "User-Agent": "scripture-synthesis-engine/0.1" },
      });
      if (!res.ok) {
        throw new Error(`HTTP ${res.status} ${res.statusText}`);
      }
      const rawText = (await res.text()).replace(/^\uFEFF/, "");
      const rawJson = JSON.parse(rawText);
      const books = source.parse(rawJson);

      let totalVerses = 0;
      for (const b of books) {
        for (const ch of b.chapters) {
          totalVerses += ch.length;
        }
      }

      if (totalVerses < 31000 || totalVerses > 31200) {
        throw new Error(`Unexpected total verse count: ${totalVerses}`);
      }

      await fs.mkdir(path.dirname(OUTPUT_PATH), { recursive: true });
      const payload = {
        translation: "King James Version (KJV)",
        source: source.name,
        totalBooks: books.length,
        totalVerses,
        books,
      };
      await fs.writeFile(OUTPUT_PATH, JSON.stringify(payload), "utf-8");
      console.log(
        `Saved ${books.length} books / ${totalVerses} verses to ${OUTPUT_PATH}`
      );
      return;
    } catch (err) {
      console.warn(`Source failed (${source.name}): ${err.message}`);
    }
  }
  console.error("All KJV download sources failed.");
  process.exit(1);
}

main();
