#!/usr/bin/env node

import { createHash } from "node:crypto";
import { readFileSync, writeFileSync } from "node:fs";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const root = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const dialoguesPath = resolve(root, "src/data/dialogues.json");
const manifestPath = resolve(root, "public/data/learning-manifest.json");
const metaPath = resolve(root, "src/data/learning-manifest-meta.json");
const dialogues = JSON.parse(readFileSync(dialoguesPath, "utf8"));
const gates = [
  { id: "meaning", label: "通文" },
  { id: "misread", label: "辨惑" },
  { id: "context", label: "致用" },
  { id: "recall", label: "通貫" },
];
const chapters = [
  "", "學而", "為政", "八佾", "里仁", "公冶長", "雍也", "述而", "泰伯", "子罕", "鄉黨",
  "先進", "顏淵", "子路", "憲問", "衛靈公", "季氏", "陽貨", "微子", "子張", "堯曰",
];

if (!Array.isArray(dialogues) || dialogues.length === 0) {
  throw new Error("dialogues.json must contain learning units");
}

/**
 * The source file repeats 29 passages (鄉黨 10.25–10.27 and all of 先進), so
 * only 512 are distinct — the canonical chapter count of 楊伯峻《論語譯注》.
 * The manifest must describe the 512 real learning units, not the 541 rows,
 * otherwise the User Center is told about resources the game never serves.
 */
const seenText = new Set();
const canonical = dialogues.filter((dialogue) => {
  const key = String(dialogue.text ?? "").replace(/[⑴-⒇\s]/g, "");
  if (seenText.has(key)) return false;
  seenText.add(key);
  return true;
});

const items = canonical.flatMap((dialogue) => {
  const quoteId = Number(dialogue.id);
  const title = String(dialogue.title || "").trim();
  const titleMatch = title.match(/(\d+)\.(\d+)/);
  const chapter = chapters[Number(titleMatch?.[1] || 0)] || "全書";
  if (!Number.isInteger(quoteId) || quoteId < 1 || !titleMatch) {
    throw new Error(`invalid dialogue manifest source: ${dialogue.id} ${title}`);
  }
  return gates.map((gate, gateIndex) => ({
    resourceKey: learningResourceKey(quoteId, gate.id),
    itemTitle: `${title} · ${gate.label}`,
    itemGroup: `論語 · ${chapter}`,
    itemType: "lunyu_gate_challenge",
    quoteId,
    quoteTitle: title,
    chapter,
    gate: gate.id,
    gateLabel: gate.label,
    orderIndex: (quoteId - 1) * gates.length + gateIndex + 1,
  }));
}).sort((left, right) => left.resourceKey.localeCompare(right.resourceKey, "en"));

const resourceKeys = items.map((item) => item.resourceKey);
if (new Set(resourceKeys).size !== resourceKeys.length) {
  throw new Error("learning manifest contains duplicate resourceKey values");
}
const hash = createHash("sha256").update(resourceKeys.join("\n"), "utf8").digest("hex");
const manifest = {
  schemaVersion: 1,
  siteKey: "ly",
  title: "義戰論語",
  manifestVersion: `ly-${hash.slice(0, 16)}`,
  resourceKeyHash: `sha256:${hash}`,
  itemCount: items.length,
  completionKind: "answer_submitted",
  threshold: 0.3,
  thresholdCount: Math.ceil(items.length * 0.3),
  sources: [{ path: "/src/data/dialogues.json", quoteCount: dialogues.length, gatesPerQuote: gates.length }],
  items,
};
const meta = {
  schemaVersion: manifest.schemaVersion,
  siteKey: manifest.siteKey,
  manifestVersion: manifest.manifestVersion,
  resourceKeyHash: manifest.resourceKeyHash,
  itemCount: manifest.itemCount,
  completionKind: manifest.completionKind,
};
const manifestOutput = `${JSON.stringify(manifest, null, 2)}\n`;
const metaOutput = `${JSON.stringify(meta, null, 2)}\n`;

if (process.argv.includes("--check")) {
  assertCurrent(manifestPath, manifestOutput);
  assertCurrent(metaPath, metaOutput);
} else {
  writeFileSync(manifestPath, manifestOutput);
  writeFileSync(metaPath, metaOutput);
}

process.stdout.write(`${manifest.siteKey} ${manifest.manifestVersion} ${manifest.itemCount} ${hash}\n`);

function learningResourceKey(quoteId, gate) {
  return `ly:q${String(quoteId).padStart(4, "0")}:${gate}`;
}

function assertCurrent(path, expected) {
  const current = readFileSync(path, "utf8");
  if (current !== expected) throw new Error(`stale generated learning manifest: ${path}`);
}
