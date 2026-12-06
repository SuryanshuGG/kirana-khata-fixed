// Applies the Kirana Khata front-end fixes (Bug 2 and Bug 3) to the repo.
// Run from the repo root:  node apply-frontend-fixes.mjs <path-to-app.js> <path-to-styles.css>
// It stops without writing anything if a piece of code it expects is not found.
import { readFileSync, writeFileSync } from "node:fs";

const [appPath = "public/app.js", cssPath = "public/styles.css"] = process.argv.slice(2);

// ---- Bug 3: "1 days overdue" -> "1 day overdue" (app.js) ----
let app = readFileSync(appPath, "utf8");
const jsEdits = [
  ['<span class="overdue-age">${c.age - 30} days overdue</span>',
   '<span class="overdue-age">${daysPastDue(c)} overdue</span>'],
  ['badge(`${c.age - 30} days`, "red")',
   'badge(daysPastDue(c), "red")'],
  ['${c.age - 30} days overdue` : ""',
   '${daysPastDue(c)} overdue` : ""'],
  ['function rupees(cents) {',
   'function daysPastDue(c) {\n  const d = c.age - 30;\n  return `${d} day${d === 1 ? "" : "s"}`;\n}\n\nfunction rupees(cents) {'],
];
for (const [from, to] of jsEdits) {
  const n = app.split(from).length - 1;
  if (n !== 1) { console.error(`app.js: expected 1 match, found ${n}:\n  ${from}`); process.exit(1); }
  app = app.replace(from, () => to);
}

// ---- Bug 2: Monthly statement wider than a phone screen (styles.css) ----
let css = readFileSync(cssPath, "utf8");
const marker = "/* fix: statement page fits phone screens */";
if (!css.includes(marker)) {
  css += `

${marker}
.stack { grid-template-columns: minmax(0, 1fr); }
.stack > * { min-width: 0; }
@media (max-width: 700px) {
  .filters { grid-template-columns: minmax(0, 1fr); }
  .filters .field, .filters select, .filters input { min-width: 0; width: 100%; }
}
`;
}

writeFileSync(appPath, app);
writeFileSync(cssPath, css);
console.log("Front-end fixes applied to", appPath, "and", cssPath);
