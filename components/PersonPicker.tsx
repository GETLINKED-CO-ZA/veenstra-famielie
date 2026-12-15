"use client";
import { useEffect, useMemo, useRef, useState } from "react";
import { X, UserPlus, Send } from "lucide-react";
import type { Person } from "@/lib/types";
import { findMatches, isPreliminary, nameKey, personLine } from "@/lib/names";

// What the person chose:
//  existing = an existing profile (id is set)
//  new      = not listed, a preliminary profile will be created when the form is saved
//  invite   = same, and an invitation link is offered after saving
export type Pick = { id: string | null; name: string; mode: "existing" | "new" | "invite" };
export const emptyPick: Pick = { id: null, name: "", mode: "existing" };
export const isEmptyPick = (p: Pick) => !p.id && !p.name.trim();

export type PickerLabels = {
  placeholder: string; noMatch: string; addNew: (n: string) => string; invite: (n: string) => string;
  exists: (n: string) => string; maybe: string; clear: string; preliminary: string; willCreate: string; willInvite: string;
};

export default function PersonPicker({ people, value, onChange, excludeIds = [], labels, label, hint, allowCreate = true }: {
  people: Person[]; value: Pick; onChange: (v: Pick) => void; excludeIds?: (string | null | undefined)[];
  labels: PickerLabels; label?: string; hint?: string; allowCreate?: boolean;
}) {
  const [text, setText] = useState("");
  const [open, setOpen] = useState(false);
  const box = useRef<HTMLDivElement>(null);
  const pool = useMemo(() => people.filter(p => !excludeIds.includes(p.id)), [people, excludeIds.join("|")]); // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => {
    const close = (e: Event) => { if (box.current && !box.current.contains(e.target as Node)) setOpen(false); };
    document.addEventListener("mousedown", close); document.addEventListener("touchstart", close);
    return () => { document.removeEventListener("mousedown", close); document.removeEventListener("touchstart", close); };
  }, []);

  const q = nameKey(text);
  const matches = useMemo(() => {
    if (!q) return [] as Person[];
    const words = q.split(" ");
    const direct = pool.filter(p => { const k = nameKey(p.full_name); const paren = (p.full_name.match(/\(([^)]+)\)/)?.[1] || "").toLowerCase(); return words.every(w => k.includes(w) || paren.includes(w)); });
    const m = findMatches(text, pool);
    const all = [...m.exact, ...direct, ...m.similar];
    const seen = new Set<string>();
    return all.filter(p => (seen.has(p.id) ? false : (seen.add(p.id), true))).sort((a, b) => Number(nameKey(b.full_name).startsWith(q)) - Number(nameKey(a.full_name).startsWith(q))).slice(0, 6);
  }, [q, text, pool]);
  const exact = useMemo(() => (q ? findMatches(text, people).exact : []), [q, text, people]);

  const choose = (p: Person) => { onChange({ id: p.id, name: p.full_name, mode: "existing" }); setText(""); setOpen(false); };
  const create = (mode: "new" | "invite") => { onChange({ id: null, name: text.trim().replace(/\s+/g, " "), mode }); setText(""); setOpen(false); };
  const picked = value.id ? people.find(p => p.id === value.id) : null;

  return <div className="picker" ref={box}>
    {label && <label>{label}</label>}
    {!isEmptyPick(value) ? <div className="picker-chip">
      <div className="picker-chip-main"><strong>{picked?.full_name || value.name}</strong>
        <small>{picked ? personLine(picked) : value.mode === "invite" ? labels.willInvite : labels.willCreate}</small></div>
      {picked && isPreliminary(picked) && <span className="pill">{labels.preliminary}</span>}
      {!picked && <span className="pill">{labels.preliminary}</span>}
      <button type="button" className="close" aria-label={labels.clear} title={labels.clear} onClick={() => onChange(emptyPick)}><X size={15} /></button>
    </div> : <>
      <input className="field" value={text} placeholder={labels.placeholder} autoComplete="off" autoCapitalize="words"
        onFocus={() => setOpen(true)} onChange={e => { setText(e.target.value); setOpen(true); }} />
      {open && q.length >= 2 && <div className="picker-list" role="listbox">
        {matches.map(p => <button type="button" key={p.id} className="picker-item" role="option" onClick={() => choose(p)}>
          <span><strong>{p.full_name}</strong><small>{personLine(p) || "—"}</small></span>{isPreliminary(p) && <span className="pill">{labels.preliminary}</span>}
        </button>)}
        {!matches.length && <div className="picker-note">{labels.noMatch}</div>}
        {exact.length > 0 && <div className="picker-note">{labels.exists(exact[0].full_name)}</div>}
        {allowCreate && exact.length === 0 && <>
          <button type="button" className="picker-item picker-add" onClick={() => create("new")}><UserPlus size={17} /><span>{labels.addNew(text.trim())}</span></button>
          <button type="button" className="picker-item picker-add" onClick={() => create("invite")}><Send size={17} /><span>{labels.invite(text.trim())}</span></button>
        </>}
      </div>}
    </>}
    {hint && <small className="tiny muted">{hint}</small>}
  </div>;
}
