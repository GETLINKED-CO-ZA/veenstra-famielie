import type { Person } from "@/lib/types";

// Turns "Hendrikje van Loo (Veenstra)" into "hendrikje van loo" so spelling, capitals,
// accents and brackets don't hide a duplicate.
export function nameKey(name: string): string {
  return name
    .replace(/\(.*?\)/g, " ")
    .normalize("NFD").replace(/[\u0300-\u036f]/g, "")
    .toLowerCase().replace(/[^a-z\s]/g, " ").replace(/\s+/g, " ").trim();
}

function maidenName(name: string): string {
  const m = name.match(/\(([^)]+)\)/);
  return m ? nameKey(m[1]) : "";
}

function distance(a: string, b: string): number {
  if (a === b) return 0;
  if (Math.abs(a.length - b.length) > 2) return 3;
  const prev = Array.from({ length: b.length + 1 }, (_, i) => i);
  for (let i = 1; i <= a.length; i++) {
    let last = prev[0]; prev[0] = i;
    for (let j = 1; j <= b.length; j++) {
      const tmp = prev[j];
      prev[j] = Math.min(prev[j] + 1, prev[j - 1] + 1, last + (a[i - 1] === b[j - 1] ? 0 : 1));
      last = tmp;
    }
  }
  return prev[b.length];
}

export type Matches = { exact: Person[]; similar: Person[] };

// Finds profiles that are probably the same person.
//   exact   = same name once spelling is tidied up
//   similar = a one-letter typo, a missing middle name, or the maiden name used instead
export function findMatches(name: string, people: Person[], excludeId?: string | null): Matches {
  const key = nameKey(name);
  const out: Matches = { exact: [], similar: [] };
  if (key.length < 3) return out;
  const tokens = key.split(" ");
  for (const p of people) {
    if (p.id === excludeId) continue;
    const other = nameKey(p.full_name);
    if (!other) continue;
    if (other === key) { out.exact.push(p); continue; }
    const ot = other.split(" ");
    const sameEnds = tokens.length > 1 && ot.length > 1 && tokens[0] === ot[0] && tokens[tokens.length - 1] === ot[ot.length - 1];
    const maiden = maidenName(p.full_name);
    const viaMaiden = !!maiden && tokens.length > 1 && tokens[0] === ot[0] && tokens[tokens.length - 1] === maiden;
    const typo = Math.min(key.length, other.length) >= 6 && distance(key, other) <= 2;
    const sameSet = tokens.length > 1 && [...tokens].sort().join(" ") === [...ot].sort().join(" ");
    if (sameEnds || viaMaiden || typo || sameSet) out.similar.push(p);
  }
  return out;
}

export function birthYear(p: Person): string { return p.birth_date ? p.birth_date.slice(0, 4) : ""; }
export function personLine(p: Person): string {
  return [birthYear(p) && `b. ${birthYear(p)}`, [p.city, p.country].filter(Boolean).join(", ")].filter(Boolean).join(" · ");
}

export const PRELIMINARY_NOTE = "Pre-profile — awaiting completion";
export const isPreliminary = (p: Person) => !!p.is_preliminary || p.relationship_note === PRELIMINARY_NOTE;

export const CONNECTIONS = ["original", "branch", "adopted", "married_in"] as const;
export type ConnectionKind = (typeof CONNECTIONS)[number];
export const LINK_TYPES = ["sibling", "half_sibling", "step_sibling", "guardian", "godparent", "other"] as const;
export type LinkType = (typeof LINK_TYPES)[number];
