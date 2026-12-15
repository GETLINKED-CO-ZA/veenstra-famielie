"use client";
import { useCallback, useEffect, useMemo, useState } from "react";
import { Check, Copy, GitMerge, LogOut, Pencil, Search, Trash2, X } from "lucide-react";
import type { FamilyLink, Partnership, Person } from "@/lib/types";
import PersonPicker, { emptyPick, type Pick, type PickerLabels } from "@/components/PersonPicker";
import { CONNECTIONS, LINK_TYPES, findMatches, isPreliminary, nameKey, personLine } from "@/lib/names";

const CONN_LABEL: Record<string, string> = { original: "Original Veenstra", branch: "Veenstra Branch", adopted: "Adopted", married_in: "Married Into" };
const LINK_LABEL: Record<string, string> = { sibling: "Sibling", half_sibling: "Half-sibling", step_sibling: "Step-sibling", guardian: "Guardian", godparent: "Godparent", other: "Other family" };
const LABELS: PickerLabels = {
  placeholder: "Search by name…", noMatch: "No profile found.", addNew: n => n, invite: n => n, exists: n => `“${n}” exists`,
  maybe: "", clear: "Remove", preliminary: "Preliminary", willCreate: "", willInvite: "",
};

async function api<T = any>(path: string, method = "GET", body?: unknown): Promise<T> {
  const res = await fetch(path, { method, headers: body ? { "Content-Type": "application/json" } : undefined, body: body ? JSON.stringify(body) : undefined, cache: "no-store" });
  const json = await res.json().catch(() => ({}));
  if (res.status === 401 && path !== "/api/admin/login") { window.location.reload(); }
  if (!res.ok) throw new Error(json.error || "Something went wrong.");
  return json as T;
}
const pickFor = (people: Person[], id?: string | null): Pick => { const p = id ? people.find(x => x.id === id) : undefined; return p ? { id: p.id, name: p.full_name, mode: "existing" } : emptyPick; };

export default function AdminApp({ authed, configured }: { authed: boolean; configured: boolean }) {
  if (!configured) return <Shell><div className="card admin-narrow"><h2 className="serif">Admin is not set up yet</h2><p className="tiny">In Vercel → Settings → Environment Variables, add <b>ADMIN_PASSWORD</b> and <b>SUPABASE_SERVICE_ROLE_KEY</b>, then redeploy. See SETUP.md.</p></div></Shell>;
  return authed ? <Dashboard /> : <Login />;
}

function Shell({ children, right }: { children: React.ReactNode; right?: React.ReactNode }) {
  return <main className="admin">
    <header className="topbar"><div className="shell" style={{ display: "flex", alignItems: "center", justifyContent: "space-between", width: "100%" }}>
      <a className="brand" href="/"><span className="brand-mark">V</span><span><strong>Veenstra Admin</strong><small>Family administrator</small></span></a>{right}
    </div></header>
    <div className="shell admin-body">{children}</div>
  </main>;
}

function Login() {
  const [password, setPassword] = useState(""); const [err, setErr] = useState(""); const [busy, setBusy] = useState(false);
  const go = async () => { setBusy(true); setErr(""); try { await api("/api/admin/login", "POST", { password }); window.location.reload(); } catch (e: any) { setErr(e.message); setBusy(false); } };
  return <Shell><div className="card admin-narrow">
    <h2 className="serif" style={{ marginTop: 0 }}>Administrator sign-in</h2>
    <p className="tiny muted">This area is only for the family administrator.</p>
    <label htmlFor="admin-pw">Password</label>
    <input id="admin-pw" className="field" type="password" autoComplete="current-password" value={password} onChange={e => setPassword(e.target.value)} onKeyDown={e => e.key === "Enter" && go()} autoFocus />
    {err && <div className="status error">{err}</div>}
    <button className="btn" style={{ width: "100%", marginTop: 14 }} disabled={busy || !password} onClick={go}>{busy ? "Checking…" : "Sign in"}</button>
  </div></Shell>;
}

type Tab = "profiles" | "preliminary" | "duplicates";

function Dashboard() {
  const [people, setPeople] = useState<Person[]>([]); const [partnerships, setPartnerships] = useState<Partnership[]>([]); const [links, setLinks] = useState<FamilyLink[]>([]);
  const [linksReady, setLinksReady] = useState(true); const [loading, setLoading] = useState(true);
  const [tab, setTab] = useState<Tab>("profiles"); const [q, setQ] = useState(""); const [filter, setFilter] = useState("all"); const [limit, setLimit] = useState(40);
  const [editing, setEditing] = useState<Person | null>(null); const [deleting, setDeleting] = useState<Person | null>(null); const [merging, setMerging] = useState<{ keep: Person; remove: Person } | null>(null);
  const [mergePicker, setMergePicker] = useState<Person | null>(null);
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null); const [copied, setCopied] = useState("");
  const [dismissed, setDismissed] = useState<string[]>([]);

  const load = useCallback(async () => {
    try { const d = await api("/api/admin/data"); setPeople(d.people); setPartnerships(d.partnerships); setLinks(d.links); setLinksReady(d.linksReady); }
    catch (e: any) { setMsg({ ok: false, text: e.message }); } finally { setLoading(false); }
  }, []);
  useEffect(() => { load(); try { setDismissed(JSON.parse(localStorage.getItem("veenstra-dismissed-dups") || "[]")); } catch {} }, [load]);
  useEffect(() => { if (msg?.ok) { const t = setTimeout(() => setMsg(null), 5000); return () => clearTimeout(t); } }, [msg]);

  const byId = useMemo(() => new Map(people.map(p => [p.id, p])), [people]);
  const prelim = useMemo(() => people.filter(isPreliminary), [people]);

  const filtered = useMemo(() => {
    const k = nameKey(q);
    return people.filter(p => {
      if (k && !nameKey(p.full_name).includes(k) && !(p.full_name + " " + (p.city || "") + " " + (p.added_by || "")).toLowerCase().includes(q.toLowerCase().trim())) return false;
      if (filter === "hidden") return !!p.is_hidden;
      if (filter === "none") return !p.veenstra_connection;
      if (filter === "all") return true;
      return p.veenstra_connection === filter;
    });
  }, [people, q, filter]);

  // Groups of profiles that look like the same person.
  const dupGroups = useMemo(() => {
    const parent = new Map<string, string>(); const find = (x: string): string => { while (parent.get(x) !== x) { parent.set(x, parent.get(parent.get(x)!)!); x = parent.get(x)!; } return x; };
    people.forEach(p => parent.set(p.id, p.id));
    people.forEach(p => { const m = findMatches(p.full_name, people, p.id); [...m.exact, ...m.similar].forEach(o => { const a = find(p.id), b = find(o.id); if (a !== b) parent.set(a, b); }); });
    const groups = new Map<string, Person[]>(); people.forEach(p => { const r = find(p.id); groups.set(r, [...(groups.get(r) || []), p]); });
    return [...groups.values()].filter(g => g.length > 1).map(g => ({ key: g.map(x => x.id).sort().join("|"), members: g })).filter(g => !dismissed.includes(g.key));
  }, [people, dismissed]);

  const run = async (fn: () => Promise<unknown>, ok: string) => { try { await fn(); setMsg({ ok: true, text: ok }); await load(); return true; } catch (e: any) { setMsg({ ok: false, text: e.message }); return false; } };
  const patch = (id: string, changes: Record<string, unknown>, ok: string) => run(() => api("/api/admin/people", "PATCH", { id, changes }), ok);
  const inviteLink = (id: string) => `${window.location.origin}/?join=${id}`;
  const copy = async (id: string) => { try { await navigator.clipboard.writeText(inviteLink(id)); setCopied(id); setTimeout(() => setCopied(""), 2000); } catch { window.prompt("Copy this invitation link:", inviteLink(id)); } };
  const dismiss = (key: string) => { const n = [...dismissed, key]; setDismissed(n); try { localStorage.setItem("veenstra-dismissed-dups", JSON.stringify(n)); } catch {} };
  const logout = async () => { await api("/api/admin/logout", "POST"); window.location.reload(); };

  const Row = ({ p, actions }: { p: Person; actions: React.ReactNode }) => <div className="admin-row">
    {p.photo_url ? <img className="admin-avatar" src={p.photo_url} alt="" /> : <span className="admin-avatar admin-initial">{p.full_name.slice(0, 1)}</span>}
    <div className="admin-row-main"><strong>{p.full_name}</strong>
      <small>{personLine(p) || "No birthday or place"}{p.added_by ? ` · added by ${p.added_by}` : ""}</small>
      <span className="admin-tags">{isPreliminary(p) && <span className="pill warn">Preliminary</span>}{p.is_hidden && <span className="pill">Hidden</span>}{p.is_deceased && <span className="pill">Deceased</span>}{p.veenstra_connection && <span className="pill">{CONN_LABEL[p.veenstra_connection]}</span>}</span></div>
    <div className="admin-actions">{actions}</div>
  </div>;

  return <Shell right={<button className="btn outline" onClick={logout}><LogOut size={15} /> Sign out</button>}>
    <h1 className="serif admin-title">Family administration</h1>
    <p className="tiny muted">{people.length} profiles · {prelim.length} preliminary · {dupGroups.length} possible duplicate group{dupGroups.length === 1 ? "" : "s"}</p>
    {msg && <div className={`status ${msg.ok ? "" : "error"}`} role="status">{msg.text}</div>}
    {!linksReady && <div className="status error">The newest database tables are missing. Run <b>supabase/family-connections-and-admin.sql</b> in Supabase first.</div>}
    <div className="admin-tabs" role="tablist">
      {([["profiles", `Profiles (${people.length})`], ["preliminary", `Preliminary (${prelim.length})`], ["duplicates", `Duplicates (${dupGroups.length})`]] as [Tab, string][]).map(([k, l]) => <button key={k} role="tab" aria-selected={tab === k} className={tab === k ? "on" : ""} onClick={() => setTab(k)}>{l}</button>)}
    </div>

    {loading ? <div className="empty">Loading…</div> : tab === "profiles" ? <>
      <div className="admin-tools"><div className="admin-search"><Search size={16} /><input className="field" placeholder="Search name, place or who added them…" value={q} onChange={e => { setQ(e.target.value); setLimit(40); }} /></div>
        <select className="field" value={filter} onChange={e => { setFilter(e.target.value); setLimit(40); }} aria-label="Filter"><option value="all">All profiles</option><option value="hidden">Hidden</option>{CONNECTIONS.map(c => <option key={c} value={c}>{CONN_LABEL[c]}</option>)}<option value="none">No Veenstra connection chosen</option></select></div>
      <p className="tiny muted">{filtered.length} shown</p>
      {filtered.slice(0, limit).map(p => <Row key={p.id} p={p} actions={<><button className="btn" onClick={() => setEditing(p)}><Pencil size={14} /> Edit</button><button className="btn outline danger" onClick={() => setDeleting(p)} aria-label={`Delete ${p.full_name}`}><Trash2 size={14} /></button></>} />)}
      {filtered.length > limit && <button className="btn outline" style={{ width: "100%" }} onClick={() => setLimit(limit + 40)}>Show more</button>}
      {!filtered.length && <div className="card empty">No profiles match.</div>}
    </> : tab === "preliminary" ? <>
      <p className="tiny muted">Profiles created for someone who has not filled in their own details yet. Mark them complete, send an invitation link, merge them into an existing profile, or remove them.</p>
      {prelim.map(p => <Row key={p.id} p={p} actions={<>
        <button className="btn" onClick={() => setEditing(p)}><Pencil size={14} /> Edit</button>
        <button className="btn outline" onClick={() => patch(p.id, { is_preliminary: false, is_display_only: false, relationship_note: p.relationship_note?.startsWith("Pre-profile") ? "" : p.relationship_note }, `${p.full_name} marked complete.`)}><Check size={14} /> Complete</button>
        <button className="btn outline" onClick={() => copy(p.id)}><Copy size={14} /> {copied === p.id ? "Copied" : "Invite link"}</button>
        <button className="btn outline" onClick={() => setMergePicker(p)}><GitMerge size={14} /> Merge</button>
        <button className="btn outline danger" onClick={() => setDeleting(p)} aria-label={`Delete ${p.full_name}`}><Trash2 size={14} /></button></>} />)}
      {!prelim.length && <div className="card empty">No preliminary profiles.</div>}
    </> : <>
      <p className="tiny muted">Profiles with the same or very similar names. Choose the profile to keep; the other is merged into it, and its parents, spouses and links move across.</p>
      {dupGroups.map(g => <DupGroup key={g.key} group={g.members} onMerge={(keep, remove) => setMerging({ keep, remove })} onDismiss={() => dismiss(g.key)} onEdit={setEditing} />)}
      {!dupGroups.length && <div className="card empty">No possible duplicates found.</div>}
    </>}

    {editing && <EditPanel person={editing} people={people} partnerships={partnerships} links={links} byId={byId} onClose={() => setEditing(null)}
      onSave={async changes => { if (await patch(editing.id, changes, "Profile saved.")) setEditing(null); }}
      onRelationship={(body, ok) => run(() => api("/api/admin/relationships", "POST", body), ok)}
      onDelete={() => { setDeleting(editing); }} onMerge={() => setMergePicker(editing)} />}
    {mergePicker && <Modal title={`Merge “${mergePicker.full_name}” into an existing profile`} onClose={() => setMergePicker(null)}>
      <p className="tiny">Choose the profile that should be kept. “{mergePicker.full_name}” will be removed and everything linked to it will point to the kept profile.</p>
      <PersonPicker people={people} value={emptyPick} onChange={v => { const keep = v.id ? byId.get(v.id) : null; if (keep) { setMerging({ keep, remove: mergePicker }); setMergePicker(null); } }} excludeIds={[mergePicker.id]} labels={LABELS} allowCreate={false} label="Profile to keep" />
    </Modal>}
    {merging && <PasswordModal title="Merge duplicate profiles" confirmLabel="Merge profiles" onClose={() => setMerging(null)}
      body={<p className="tiny">Keep <b>{merging.keep.full_name}</b> {personLine(merging.keep) && `(${personLine(merging.keep)})`}.<br />Remove and merge <b>{merging.remove.full_name}</b> {personLine(merging.remove) && `(${personLine(merging.remove)})`}.</p>}
      onConfirm={async password => { const ok = await run(() => api("/api/admin/merge", "POST", { keep: merging.keep.id, remove: merging.remove.id, password }), "Profiles merged."); if (ok) { setMerging(null); setEditing(null); } return ok; }} />}
    {deleting && <PasswordModal title={`Delete ${deleting.full_name}?`} confirmLabel="Delete profile permanently" danger onClose={() => setDeleting(null)}
      body={(() => { const kids = people.filter(c => [c.mother_id, c.father_id, c.stepmother_id, c.stepfather_id].includes(deleting.id)).length; return <p className="tiny">This permanently removes the profile{kids ? <> and unlinks it from <b>{kids}</b> child{kids === 1 ? "" : "ren"}</> : null}. Spouse and other links to this person are removed too. A safety copy is kept in the database. If you only want to take someone off the tree, hide the profile instead.</p>; })()}
      onConfirm={async password => { const ok = await run(() => api("/api/admin/delete", "POST", { id: deleting.id, password }), `${deleting.full_name} was deleted.`); if (ok) { setDeleting(null); setEditing(null); } return ok; }} />}
  </Shell>;
}

function DupGroup({ group, onMerge, onDismiss, onEdit }: { group: Person[]; onMerge: (keep: Person, remove: Person) => void; onDismiss: () => void; onEdit: (p: Person) => void }) {
  const score = (p: Person) => (isPreliminary(p) ? 0 : 5) + [p.birth_date, p.city, p.country, p.bio, p.photo_url, p.mother_id, p.father_id, p.veenstra_connection].filter(Boolean).length;
  const [keepId, setKeepId] = useState(() => [...group].sort((a, b) => score(b) - score(a))[0].id);
  const keep = group.find(p => p.id === keepId) || group[0];
  return <div className="card admin-dup">
    <p className="tiny muted" style={{ marginTop: 0 }}>Keep which profile?</p>
    {group.map(p => <div className="admin-dup-row" key={p.id}>
      <label className="admin-radio"><input type="radio" name={group[0].id} checked={keepId === p.id} onChange={() => setKeepId(p.id)} /><span><strong>{p.full_name}</strong><small>{personLine(p) || "No birthday or place"}{isPreliminary(p) ? " · Preliminary" : ""}{p.added_by ? ` · added by ${p.added_by}` : ""}</small></span></label>
      <span className="admin-actions"><button className="btn outline" onClick={() => onEdit(p)}><Pencil size={14} /> View</button>{keepId !== p.id && <button className="btn" onClick={() => onMerge(keep, p)}><GitMerge size={14} /> Merge into kept</button>}</span>
    </div>)}
    <button className="btn outline" style={{ marginTop: 10 }} onClick={onDismiss}>These are different people</button>
  </div>;
}

function Modal({ title, onClose, children, wide }: { title: string; onClose: () => void; children: React.ReactNode; wide?: boolean }) {
  return <div className="modal-backdrop admin-backdrop" onClick={onClose}><div className={`modal admin-modal${wide ? " wide" : ""}`} onClick={e => e.stopPropagation()}>
    <div className="modal-head"><h2 className="serif" style={{ margin: 0, fontSize: 22 }}>{title}</h2><button className="close" onClick={onClose} aria-label="Close"><X size={17} /></button></div>{children}</div></div>;
}

function PasswordModal({ title, body, confirmLabel, danger, onConfirm, onClose }: { title: string; body: React.ReactNode; confirmLabel: string; danger?: boolean; onConfirm: (pw: string) => Promise<boolean>; onClose: () => void }) {
  const [pw, setPw] = useState(""); const [busy, setBusy] = useState(false); const [err, setErr] = useState("");
  const go = async () => { setBusy(true); setErr(""); const ok = await onConfirm(pw); if (!ok) { setErr("That did not work. Check the delete password and try again."); setBusy(false); } };
  return <Modal title={title} onClose={onClose}>
    {body}
    <label htmlFor="del-pw">Delete password</label>
    <input id="del-pw" className="field" type="password" value={pw} onChange={e => setPw(e.target.value)} onKeyDown={e => e.key === "Enter" && pw && go()} autoFocus autoComplete="off" />
    {err && <div className="status error">{err}</div>}
    <div className="admin-footer"><button className="btn outline" onClick={onClose}>Cancel</button><button className={`btn${danger ? " danger-solid" : ""}`} disabled={busy || !pw} onClick={go}>{busy ? "Working…" : confirmLabel}</button></div>
  </Modal>;
}

function EditPanel({ person, people, partnerships, links, byId, onClose, onSave, onRelationship, onDelete, onMerge }: {
  person: Person; people: Person[]; partnerships: Partnership[]; links: FamilyLink[]; byId: Map<string, Person>;
  onClose: () => void; onSave: (c: Record<string, unknown>) => Promise<void>; onRelationship: (b: Record<string, unknown>, ok: string) => Promise<boolean>; onDelete: () => void; onMerge: () => void;
}) {
  const [d, setD] = useState<Person>(person); const [busy, setBusy] = useState(false);
  const set = (k: keyof Person, v: unknown) => setD(x => ({ ...x, [k]: v }));
  const me = person.id;
  const myPartners = partnerships.filter(x => x.person_a_id === me || x.person_b_id === me);
  const myLinks = links.filter(x => x.person_id === me || x.related_id === me);
  const [sp, setSp] = useState<Pick>(emptyPick); const [spStatus, setSpStatus] = useState("current");
  const [ln, setLn] = useState<Pick>(emptyPick); const [lnType, setLnType] = useState("sibling");
  const idPicker = (k: "mother_id" | "father_id" | "stepmother_id" | "stepfather_id" | "veenstra_ancestor_id", label: string) =>
    <div><PersonPicker people={people} value={pickFor(people, d[k] as string | null)} onChange={v => set(k, v.id)} excludeIds={[me]} labels={LABELS} allowCreate={false} label={label} /></div>;
  const save = async () => { setBusy(true); const { id, created_at, ...rest } = d as any; await onSave(rest); setBusy(false); };
  const field = (k: keyof Person, label: string, type = "text") => <div><label htmlFor={`f-${k}`}>{label}</label><input id={`f-${k}`} className="field" type={type} value={(d[k] as string) || ""} onChange={e => set(k, e.target.value)} /></div>;
  const flag = (k: keyof Person, label: string) => <label className="admin-check"><input type="checkbox" checked={!!d[k]} onChange={e => set(k, e.target.checked)} /> {label}</label>;

  return <Modal title={`Edit ${person.full_name}`} onClose={onClose} wide>
    <section className="admin-section"><h3>Profile</h3><div className="admin-grid">
      <div className="span2">{field("full_name", "Full name")}</div>{field("birth_date", "Birthday", "date")}{field("country", "Country")}{field("city", "City")}{field("photo_url", "Photo link")}
      <div className="span2"><label>About</label><textarea className="field" rows={3} value={d.bio || ""} onChange={e => set("bio", e.target.value)} /></div>
      {field("relationship_note", "How connected (note)")}{field("added_by", "Added by")}
    </div>
      <div className="admin-checks">{flag("is_preliminary", "Preliminary profile")}{flag("is_hidden", "Hidden")}{flag("is_deceased", "Deceased")}{flag("is_display_only", "Display profile only")}{flag("is_family_member", "Added as a family member")}{flag("is_divorced", "Divorced")}{flag("parents_divorced", "Parents divorced")}</div></section>

    <section className="admin-section"><h3>Connection to the Veenstra family</h3><div className="admin-grid">
      <div><label>Connection</label><select className="field" value={d.veenstra_connection || ""} onChange={e => set("veenstra_connection", e.target.value || null)}><option value="">Not chosen</option>{CONNECTIONS.map(c => <option key={c} value={c}>{CONN_LABEL[c]}</option>)}</select></div>
      {field("original_surname", "Original surname")}
      {idPicker("veenstra_ancestor_id", "Veenstra ancestor")}
      {!d.veenstra_ancestor_id && field("veenstra_ancestor_name", "Ancestor (name, if not a profile)")}</div></section>

    <section className="admin-section"><h3>Parents</h3><div className="admin-grid">
      {idPicker("mother_id", "Mother")}{idPicker("father_id", "Father")}{idPicker("stepmother_id", "Stepmother")}{idPicker("stepfather_id", "Stepfather")}</div></section>

    <section className="admin-section"><h3>Spouses and former spouses</h3><p className="tiny muted">These save straight away.</p>
      {myPartners.map(x => { const other = byId.get(x.person_a_id === me ? x.person_b_id : x.person_a_id); return <div className="admin-rel" key={x.id}><span><strong>{other?.full_name || "Unknown"}</strong></span>
        <select className="field" value={x.status} onChange={e => onRelationship({ kind: "partnership", action: "save", a: x.person_a_id, b: x.person_b_id, status: e.target.value }, "Spouse link updated.")}><option value="current">Current</option><option value="divorced">Divorced</option></select>
        <button className="btn outline danger" aria-label="Remove link" onClick={() => onRelationship({ kind: "partnership", action: "delete", id: x.id }, "Spouse link removed.")}><Trash2 size={14} /></button></div>; })}
      {!myPartners.length && <p className="tiny muted">None recorded.</p>}
      <div className="admin-rel add"><PersonPicker people={people} value={sp} onChange={setSp} excludeIds={[me]} labels={LABELS} allowCreate={false} />
        <select className="field" value={spStatus} onChange={e => setSpStatus(e.target.value)}><option value="current">Current</option><option value="divorced">Divorced</option></select>
        <button className="btn" disabled={!sp.id} onClick={async () => { if (await onRelationship({ kind: "partnership", action: "save", a: me, b: sp.id, status: spStatus }, "Spouse link added.")) setSp(emptyPick); }}>Add</button></div></section>

    <section className="admin-section"><h3>Other family connections</h3>
      {myLinks.map(x => { const out = x.person_id === me; const other = byId.get(out ? x.related_id : x.person_id); return <div className="admin-rel" key={x.id}><span><strong>{other?.full_name || "Unknown"}</strong><small>{LINK_LABEL[x.relation] || x.relation}{!out && (x.relation === "guardian" || x.relation === "godparent") ? " (this person is their " + x.relation + ")" : ""}{x.note ? ` · ${x.note}` : ""}</small></span>
        <span />
        <button className="btn outline danger" aria-label="Remove link" onClick={() => onRelationship({ kind: "link", action: "delete", id: x.id }, "Connection removed.")}><Trash2 size={14} /></button></div>; })}
      {!myLinks.length && <p className="tiny muted">None recorded.</p>}
      <div className="admin-rel add"><PersonPicker people={people} value={ln} onChange={setLn} excludeIds={[me]} labels={LABELS} allowCreate={false} />
        <select className="field" value={lnType} onChange={e => setLnType(e.target.value)}>{LINK_TYPES.map(t => <option key={t} value={t}>{LINK_LABEL[t]}</option>)}</select>
        <button className="btn" disabled={!ln.id} onClick={async () => { if (await onRelationship({ kind: "link", action: "save", a: me, b: ln.id, relation: lnType }, "Connection added.")) setLn(emptyPick); }}>Add</button></div></section>

    <section className="admin-section danger-zone"><h3>Fix or remove this profile</h3>
      <div className="admin-footer left"><button className="btn outline" onClick={onMerge}><GitMerge size={14} /> Merge into another profile</button><button className="btn outline danger" onClick={onDelete}><Trash2 size={14} /> Delete profile</button></div></section>
    <div className="admin-footer sticky"><button className="btn outline" onClick={onClose}>Cancel</button><button className="btn" disabled={busy} onClick={save}>{busy ? "Saving…" : "Save profile"}</button></div>
  </Modal>;
}
