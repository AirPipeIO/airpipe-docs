// Shared config for the docs generation harness.
//
// Two-stage design:
//   1. `npm run gen:refresh` hits the live Air Pipe APIs and writes the
//      snapshot files under data/. Those snapshots are committed to git.
//   2. `npm run gen` (wired into prestart/prebuild) reads ONLY the snapshots
//      and emits MDX. No network access at build time -> deterministic,
//      offline, CI-safe. Live-source changes reach the docs whenever the
//      snapshots are refreshed (locally or on a schedule in CI).
//
// The API envelopes mirror Air Pipe's own action model: every response is
// `{ data: { <ActionName>: { "time.ms", data } } }`. The paths below encode
// where the useful payload actually lives.

import { fileURLToPath } from "node:url";
import path from "node:path";

const here = path.dirname(fileURLToPath(import.meta.url));
export const REPO_ROOT = path.resolve(here, "..", "..");
export const DATA_DIR = path.join(REPO_ROOT, "data");
export const DOCS_DIR = path.join(REPO_ROOT, "docs");

export const API_BASE = process.env.AIRPIPE_API || "https://api.airpipe.io";

export const SNAPSHOTS = {
  schema: path.join(DATA_DIR, "schema.snapshot.json"),
  packs: path.join(DATA_DIR, "packs.snapshot.json"),
};

// Live endpoints used by refresh-snapshots.mjs only.
export const ENDPOINTS = {
  schema: `${API_BASE}/config/schema`,
  packsList: `${API_BASE}/accounts/marketplace/public/packs?limit=200`,
  packDetail: (slug) =>
    `${API_BASE}/accounts/marketplace/public/pack?slug=${encodeURIComponent(slug)}`,
};

// Normalize deprecated open-form interpolation markers to the closed form:
// `a|body` -> `a|body|`, `a|headers::x-github-event` -> `a|headers::x-github-event|`.
// Applied to generated output whose upstream (schema doc-comments, marketplace
// pack content) may still use the deprecated open form. The lookbehind ensures
// we only touch a real marker prefix (not the `a` tail of a word before a `|`),
// and `(?!\|)` avoids double-closing an already-closed marker.
export function closeMarkers(text) {
  // Append the closing pipe to a DEPRECATED open-form marker while leaving
  // already-closed markers untouched. Marker body = a root, optional
  // `::path` / `.dotted` / `:datetime` segments, and optional `->filter(args)`
  // chains. The trailing negative lookahead `(?![...])` lists every char that
  // is either part of the body (so we don't close mid-marker) OR the closing
  // `|` itself (so a closed `a|body|` is never matched) OR `>` (a filter tail):
  // when the body is followed by any of those, backtracking cannot satisfy the
  // lookahead, so the marker is left as-is. It only fires when the char after
  // the full marker is a true terminator (whitespace, quote, `/`, `,`, EOL, …).
  // `[` belongs to the body as well (`a|Step::body.data[0].id|`), and a marker with a jq
  // program (`a|Step::jq::if .x then 1 else 2 end|`) is always closed and may hold spaces.
  // An entry `- input: a|body` of a `conditional_input` stays as it is written: engines up to
  // 3.49.1 read only the open form there.
  const isEntry = (before) => /(?:^|\n)[ \t]*- input: ["']?$/.test(before);
  return String(text).replace(
    /(?<![\w])a\|(?![A-Za-z_][A-Za-z0-9_.\-]*(?:::[A-Za-z0-9_.\-]+)*::jq::)([A-Za-z_][A-Za-z0-9_.:\-]*(?:->[A-Za-z0-9_]+(?:\([^)|]*\))?)*)(?![A-Za-z0-9_.:|>()\-[])/g,
    (marker, name, at, all) => (isEntry(all.slice(Math.max(0, at - 80), at)) ? marker : `a|${name}|`)
  );
}

// Pull the payload out of an Air Pipe action envelope: data.<action>.data
export function unwrap(envelope, action) {
  const node = envelope?.data?.[action];
  if (!node) {
    throw new Error(
      `expected action "${action}" in response envelope; got keys: ${Object.keys(
        envelope?.data || {}
      ).join(", ")}`
    );
  }
  return node.data;
}
