/**
 * Runs the question quality standard (src/engine/quality.ts) over the authored
 * bank and fails the build on any violation. Also reports coverage, so a gap
 * (a chapter with no items, a concept nobody wrote for) is visible rather than
 * something you discover from a student.
 */
import { createServer } from "vite";

const CHECK_ONLY = process.argv.includes("--quiet");

const server = await createServer({
  root: new URL("..", import.meta.url).pathname,
  server: { middlewareMode: true },
  logLevel: "error",
});

let failed = false;
try {
  const { BANK_ITEMS } = await server.ssrLoadModule("/src/data/bank/index.ts");
  const { auditBank } = await server.ssrLoadModule("/src/engine/quality.ts");
  const { analects, analectById, canonicalId } = await server.ssrLoadModule("/src/engine/analects.ts");
  const { CONCEPTS } = await server.ssrLoadModule("/src/data/concepts.ts");
  const { TYPE_GATE, TYPE_LABEL } = await server.ssrLoadModule("/src/engine/bank-types.ts");

  const validIds = new Set(analects.map((item) => item.id));
  const chapterOf = (id) => analectById.get(canonicalId(id))?.major ?? 0;

  const report = auditBank(BANK_ITEMS, validIds, chapterOf);

  // ---- coverage requirements ------------------------------------------------
  const gaps = [];
  for (let major = 1; major <= 20; major += 1) {
    if (!report.stats.byChapter[major]) gaps.push(`chapter ${major} has no authored item`);
  }
  for (const concept of CONCEPTS) {
    const count = report.stats.byConcept[concept.id] ?? 0;
    if (count < 3) gaps.push(`concept ${concept.id} (${concept.label}) has only ${count} items, need 3`);
  }
  for (const type of Object.keys(TYPE_GATE)) {
    const count = report.stats.byType[type] ?? 0;
    if (count < 12) gaps.push(`type ${type} (${TYPE_LABEL[type]}) has only ${count} items, need 12`);
  }
  const gateCounts = {};
  for (const item of BANK_ITEMS) {
    const gate = TYPE_GATE[item.type];
    gateCounts[gate] = (gateCounts[gate] ?? 0) + 1;
  }
  for (const [gate, count] of Object.entries(gateCounts)) {
    if (count < 30) gaps.push(`gate ${gate} is fed by only ${count} items, need 30`);
  }
  if (report.stats.higherOrderRate < 0.5) {
    gaps.push(
      `only ${(report.stats.higherOrderRate * 100).toFixed(0)}% of items are apply/analyze/evaluate, need 50%`,
    );
  }
  if (report.stats.answerIsLongestRate > 0.2) {
    gaps.push(
      `the answer leads every distractor by 4+ chars in ${(report.stats.answerIsLongestRate * 100).toFixed(0)}% of items — length is a tell`,
    );
  }

  if (!CHECK_ONLY) {
    console.log(`bank: ${report.total} authored items`);
    console.log(
      `  types      ${Object.entries(report.stats.byType)
        .map(([type, count]) => `${TYPE_LABEL[type]} ${count}`)
        .join(" · ")}`,
    );
    console.log(
      `  gates      ${Object.entries(gateCounts)
        .map(([gate, count]) => `${gate} ${count}`)
        .join(" · ")}`,
    );
    console.log(
      `  difficulty ${Object.entries(report.stats.byDifficulty)
        .map(([level, count]) => `${level}:${count}`)
        .join(" ")}   cognitive ${Object.entries(report.stats.byCognitive)
        .map(([level, count]) => `${level}:${count}`)
        .join(" ")}`,
    );
    console.log(
      `  higher-order ${(report.stats.higherOrderRate * 100).toFixed(0)}% · answer-leads ${(
        report.stats.answerIsLongestRate * 100
      ).toFixed(0)}%`,
    );
    const chapters = Array.from({ length: 20 }, (_, i) => report.stats.byChapter[i + 1] ?? 0);
    console.log(`  chapters   ${chapters.join(" ")}`);
  }

  for (const violation of report.violations) {
    failed = true;
    console.error(`  QUALITY  ${violation.itemId}  [${violation.rule}]  ${violation.detail}`);
  }
  for (const gap of gaps) {
    failed = true;
    console.error(`  COVERAGE ${gap}`);
  }

  if (!failed && !CHECK_ONLY) console.log("bank: quality standard passed");
} finally {
  await server.close();
}

process.exit(failed ? 1 : 0);
