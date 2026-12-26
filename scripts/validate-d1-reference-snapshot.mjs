import { readFileSync } from "node:fs";

const file = process.argv[2] || "schema/staging-reference-0031.sql";
const sql = readFileSync(file, "utf8");
const fail = (message) => { console.error("D1 reference validation failed: " + message); process.exit(1); };

if (/TRUNCATED/i.test(sql)) fail("TRUNCATED marker present");
if (/^\s*(PRAGMA|ATTACH|DETACH|VACUUM)\b/im.test(sql)) fail("unsupported top-level SQL command present");

const lines = sql.split(/\r?\n/);
const markers = [];
for (let i = 0; i < lines.length; i++) {
  const match = lines[i].match(/^-- (table|index|trigger|view):\s*(.*?)\s*$/i);
  if (match) markers.push({ line: i, type: match[1].toLowerCase(), name: match[2] });
}
if (!markers.length) fail("no schema object markers found");

const counts = { table: 0, index: 0, trigger: 0, view: 0 };
for (let i = 0; i < markers.length; i++) {
  const marker = markers[i];
  if (/^(_cf_|sqlite_)/i.test(marker.name)) fail("reserved object name in marker: " + marker.name);
  const end = i + 1 < markers.length ? markers[i + 1].line : lines.length;
  const block = lines.slice(marker.line + 1, end).join("\n");
  const statement = block.replace(/^\s*(?:--[^\n]*\n|\s)*/g, "");
  const create = statement.match(/^CREATE\s+(?:UNIQUE\s+)?(TABLE|INDEX|TRIGGER|VIEW)\s+(?:IF\s+NOT\s+EXISTS\s+)?([A-Za-z_][A-Za-z0-9_]*)/i);
  if (!create) fail("missing CREATE statement after " + marker.type + " marker " + marker.name);
  const actualType = create[1].toLowerCase();
  const actualName = create[2];
  if (actualType !== marker.type || actualName.toLowerCase() !== marker.name.toLowerCase()) {
    fail("marker/DDL mismatch: " + marker.type + " " + marker.name + " vs " + actualType + " " + actualName);
  }
  if (/^(_cf_|sqlite_)/i.test(actualName)) fail("reserved DDL object name: " + actualName);
  counts[marker.type]++;
}
const expected = { table: 99, index: 76, trigger: 116, view: 0 };
for (const [type, count] of Object.entries(expected)) {
  if (counts[type] !== count) fail("expected " + count + " " + type + " objects, found " + counts[type]);
}
console.log("D1 reference snapshot validated: " + counts.table + " tables, " + counts.index + " indexes, " + counts.trigger + " triggers; no _cf_/sqlite_ objects or unsupported SQL commands.");
