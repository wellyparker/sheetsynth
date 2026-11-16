// check-secrets.mjs — invoked by the .kiro/hooks/check-secrets.json hook.
// Usage: node scripts/check-secrets.mjs <filePath>
// Scans one file for accidentally pasted secrets. Exits 1 if any are found,
// so the Kiro hook fails loudly instead of letting a secret into the repo.

import { readFileSync, existsSync } from "node:fs";

const PATTERNS = [
  { name: "AWS access key", re: /\bAKIA[0-9A-Z]{16}\b/ },
  { name: "GitHub token", re: /\b(ghp_|gho_|github_pat_)[A-Za-z0-9_]{10,}\b/ },
  { name: "OpenAI-style key", re: /\bsk-[A-Za-z0-9]{16,}\b/ },
  { name: "Private key block", re: /-----BEGIN (RSA |EC |OPENSSH )?PRIVATE KEY-----/ },
  { name: "Slack token", re: /\bxox[baprs]-[A-Za-z0-9-]{10,}\b/ },
  { name: "Generic API key assignment", re: /(api[_-]?key|secret|token)\s*[:=]\s*["'][A-Za-z0-9_\-]{16,}["']/i },
];

const file = process.argv[2];
if (!file) {
  console.error("check-secrets: no file path given");
  process.exit(2);
}
if (!existsSync(file)) process.exit(0); // deleted file — nothing to scan

const content = readFileSync(file, "utf8");
const hits = PATTERNS.filter((p) => p.re.test(content));
if (hits.length > 0) {
  console.error(`check-secrets: POSSIBLE SECRET in ${file}: ${hits.map((h) => h.name).join(", ")}`);
  process.exit(1);
}
process.exit(0);
