/**
 * Integrity checks on the source corpus (src/data/dialogues.json).
 *
 * This used to also assert the *shape* of generated challenges — that the 用境
 * answer contained an "application lead + source gist", that 辨誤 had exactly
 * four options, and so on. Those assertions encoded the old generator's
 * anti-patterns (a correct answer that was a verbatim truncation of the
 * passage's own translation), so they were removed along with it. Question
 * quality is now enforced by scripts/validate-bank.mjs against the executable
 * standard in src/engine/quality.ts.
 */
import { readFileSync } from "node:fs";

const data = JSON.parse(readFileSync(new URL("../src/data/dialogues.json", import.meta.url), "utf8"));

const errors = [];
const fail = (message) => errors.push(message);

const EXPECTED_ROWS = 541;
const EXPECTED_UNIQUE = 512; // 楊伯峻《論語譯注》canonical chapter count

if (!Array.isArray(data)) {
  fail("dialogues.json must be a JSON array");
} else {
  if (data.length !== EXPECTED_ROWS) fail(`expected ${EXPECTED_ROWS} rows, got ${data.length}`);

  const ids = data.map((item) => Number(item.id));
  if (new Set(ids).size !== data.length) fail("ids must be unique");
  for (let id = 1; id <= data.length; id += 1) {
    if (!ids.includes(id)) fail(`missing contiguous id ${id}`);
  }

  const byText = new Map();
  const chapterCounts = new Map();
  let annotated = 0;

  for (const item of data) {
    const id = Number(item.id);
    const title = String(item.title ?? "").trim();
    const text = String(item.text ?? "").trim();
    const translation = String(item.translation ?? "").replace(/^译文：/, "").trim();

    if (!title) fail(`id ${id}: empty title`);
    if (text.length < 4) fail(`id ${id}: text too short`);

    const match = title.match(/(\d+)\.(\d+)/);
    if (!match) fail(`id ${id}: title "${title}" has no chapter.section number`);
    else {
      const major = Number(match[1]);
      if (major < 1 || major > 20) fail(`id ${id}: chapter ${major} out of range`);
      chapterCounts.set(major, (chapterCounts.get(major) ?? 0) + 1);
    }

    // id 337 (12.15) repeats 6.27 and carries only a cross-reference note in
    // place of a translation. That is 楊伯峻's own editorial choice, not a
    // corruption, so it is allowed — but nothing else may lack a translation.
    if (translation.length < 8 && id !== 337) fail(`id ${id}: missing translation`);
    if (String(item.annotations ?? "").trim().length > 6) annotated += 1;

    const key = text.replace(/[⑴-⒇\s]/g, "");
    byText.set(key, [...(byText.get(key) ?? []), id]);
  }

  const unique = byText.size;
  if (unique !== EXPECTED_UNIQUE) {
    fail(`expected ${EXPECTED_UNIQUE} distinct passages, got ${unique}`);
  }

  for (let major = 1; major <= 20; major += 1) {
    if (!chapterCounts.get(major)) fail(`chapter ${major} has no passages`);
  }

  const duplicates = [...byText.values()].filter((group) => group.length > 1);
  console.log(
    `data: ${data.length} rows · ${unique} distinct passages · ` +
      `${duplicates.length} duplicated (${data.length - unique} extra rows) · ${annotated} with 楊伯峻 notes`,
  );
}

for (const error of errors) console.error(`  DATA ${error}`);
if (!errors.length) console.log("data: integrity checks passed");
process.exit(errors.length ? 1 : 0);
