#!/usr/bin/env node
/** Verify all 13 Style B Cozy Plush Dots WebP assets exist and respect the <= 40 KB budget. */

import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const here = fileURLToPath(new URL(".", import.meta.url));
const dotsDir = path.resolve(here, "../public/dots");
const MAX_BYTES = 40 * 1024;
const REQUIRED_IDS = [
  "manager",
  "tech_lead",
  "architect",
  "database",
  "backend",
  "frontend",
  "reviewer",
  "security",
  "qa",
  "devops",
  "docs",
  "performance",
  "researcher",
];

let totalBytes = 0;
let failed = false;

for (const id of REQUIRED_IDS) {
  const filePath = path.join(dotsDir, `${id}.webp`);
  if (!fs.existsSync(filePath)) {
    console.error(`MISSING: ${filePath}`);
    failed = true;
    continue;
  }
  const stat = fs.statSync(filePath);
  const header = fs.readFileSync(filePath).subarray(0, 12).toString("ascii");
  if (!header.startsWith("RIFF") || !header.includes("WEBP")) {
    console.error(`INVALID WEBP HEADER: ${filePath}`);
    failed = true;
  }
  if (stat.size > MAX_BYTES) {
    console.error(`OVER BUDGET (${(stat.size / 1024).toFixed(1)} KB > 40 KB): ${filePath}`);
    failed = true;
  }
  totalBytes += stat.size;
}

if (failed) {
  process.exit(1);
}

console.log(
  `Verified ${REQUIRED_IDS.length}/13 Cozy Plush Dots WebP assets (${(totalBytes / 1024).toFixed(1)} KB total).`,
);
