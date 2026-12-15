"use client";
import { useEffect, useMemo, useRef, useState } from "react";
import { usePathname } from "next/navigation";
import { useLang } from "@/components/LanguageProvider";
import { Flag } from "@/components/Flags";
import { LANG_NAMES } from "@/lib/i18n";
import { ArrowRight, Search, Plus, TreePine, CalendarDays, Users, X, Upload, ZoomIn, ZoomOut, Heart, MapPin } from "lucide-react";
import { supabase } from "@/lib/supabase";
import { birthdaySeed, anniversarySeed } from "@/lib/seed";
import type { Person, Partnership, FamilyLink } from "@/lib/types";
import PersonPicker, { emptyPick, isEmptyPick, type Pick, type PickerLabels } from "@/components/PersonPicker";
import { CONNECTIONS, LINK_TYPES, PRELIMINARY_NOTE, findMatches, isPreliminary, nameKey, personLine } from "@/lib/names";
import { Copy, Send } from "lucide-react";
import DynamicProfileConstellation from "@/components/DynamicProfileConstellation";

const blankForm={full_name:"",birth_date:"",country:"",city:"",bio:"",spouse_name:"",relationship_note:"",achievements:"",goals:"",history_answers:["","","","",""], contributor_name:"", is_deceased:false, is_divorced:false, is_display_only:false, parents_divorced:false, is_family_member:false, pronouns:"they", veenstra_connection:"" as string, original_surname:""};
const SYMMETRIC=["sibling","half_sibling","step_sibling","other"];
type LinkRow={relation:string;person:Pick;note:string};
const fallback = "https://images.unsplash.com/photo-1500648767791-00dcc994a43b?w=300&h=300&fit=crop&crop=faces";
const todayKey = (date:string) => date.slice(5,10);
function generationFor(person:Person, all:Person[], seen=new Set<string>()):number{
 if(seen.has(person.id)) return 0;
 seen.add(person.id);
 const mother=all.find(p=>p.id===person.mother_id), father=all.find(p=>p.id===person.father_id);
 const parents=[mother,father].filter(Boolean) as Person[];
 if(!parents.length)return 0;
 return Math.max(...parents.map(p=>generationFor(p,all,new Set(seen))))+1;
}
function initials(name:string){return name.split(" ").map(x=>x[0]).slice(0,2).join("").toUpperCase();}
export default function FamilyApp(){
 const {t,lang,locale,openPicker}=useLang();
 const questions=t.questions, familyQuestions=t.familyQuestions;
 const yearsOld=(date:string|null)=>{ if(!date)return t.ageNotShared; const d=new Date(date+"T00:00:00"); if(Number.isNaN(d.getTime()))return t.ageNotShared; let a=new Date().getFullYear()-d.getFullYear(); const before=new Date().getMonth()<d.getMonth()||(new Date().getMonth()===d.getMonth()&&new Date().getDate()<d.getDate()); if(before)a--; return t.yearsOld(a); };
 const noteText=(n:string|null)=>!n?t.familyMember:n===t.preProfileDb||n==="Pre-profile — awaiting completion"?t.preProfile:n;
 const pathname=usePathname();
 const page=pathname==="/tree"?"tree":pathname==="/celebrations"?"celebrations":pathname==="/members"?"members":pathname==="/find"?"find":"home";
 const [people,setPeople]=useState<Person[]>([]);
 const [partnerships,setPartnerships]=useState<Partnership[]>([]);
 const [loading,setLoading]=useState(true);
 const [query,setQuery]=useState("");
 const [found,setFound]=useState<Person|null>(null);
 const [seedFound,setSeedFound]=useState<{name:string,date:string}|null>(null);
 const [notFound,setNotFound]=useState(false);
 const [modal,setModal]=useState<"self"|"family"|"edit"|null>(null);
 const [selected,setSelected]=useState<Person|null>(null);
 const [tab,setTab]=useState<"home"|"tree"|"celebrations">("home");
 const [notice,setNotice]=useState("");
 const [zoom,setZoom]=useState(1);
 const [showHidden,setShowHidden]=useState(false);
 const [photo,setPhoto]=useState<File|null>(null);
 const [form,setForm]=useState({...blankForm});
 const [submitting,setSubmitting]=useState(false);
 const emptyPicks={mother:emptyPick,father:emptyPick,stepmother:emptyPick,stepfather:emptyPick,spouse:emptyPick,ancestor:emptyPick};
 const [picks,setPicks]=useState<Record<keyof typeof emptyPicks,Pick>>(emptyPicks);
 const setPick=(k:keyof typeof emptyPicks)=>(v:Pick)=>setPicks(c=>({...c,[k]:v}));
 const [links,setLinks]=useState<LinkRow[]>([]);
 const [familyLinks,setFamilyLinks]=useState<FamilyLink[]>([]);
 const [dupConfirmed,setDupConfirmed]=useState(false);
 const [joinMode,setJoinMode]=useState(false);
 const [prelimComplete,setPrelimComplete]=useState(true);
 const [invites,setInvites]=useState<{id:string;name:string}[]>([]);
 const [copied,setCopied]=useState("");
 const isFam=(modal==="family"||(modal==="edit"&&!!selected?.is_family_member))&&!joinMode;
 const pickerLabels:PickerLabels={placeholder:t.pickPh,noMatch:t.pickNoMatch,addNew:t.pickAdd,invite:t.pickInvite,exists:t.pickExists,maybe:t.dupTitle,clear:t.pickClear,preliminary:t.prelimTag,willCreate:t.pickWillCreate,willInvite:t.pickWillInvite};
 const connLabel=(k?:string|null)=>k==="original"?t.vOriginal:k==="branch"?t.vBranch:k==="adopted"?t.vAdopted:k==="married_in"?t.vMarried:"";
 const connDesc=(k:string)=>k==="original"?t.vOriginalDesc:k==="branch"?t.vBranchDesc:k==="adopted"?t.vAdoptedDesc:t.vMarriedDesc;
 const linkLabel=(r:string)=>r==="sibling"?t.lSibling:r==="half_sibling"?t.lHalf:r==="step_sibling"?t.lStep:r==="guardian"?t.lGuardian:r==="godparent"?t.lGodparent:t.lOther;
 const load=async()=>{ if(!supabase){setLoading(false);return;} const [{data},{data:pLinks},{data:fLinks}]=await Promise.all([supabase.from("people").select("*").order("full_name"),supabase.from("partnerships").select("*"),supabase.from("family_links").select("*")]); setPeople((data||[]) as Person[]);setPartnerships((pLinks||[]) as Partnership[]);setFamilyLinks((fLinks||[]) as FamilyLink[]);setLoading(false); };
 useEffect(()=>{load();},[]);
 const birthdayEvents=useMemo(()=>birthdaySeed.map(([name,date])=>({name,date,type:"birthday"})),[]);
 const anniversaryEvents=useMemo(()=>anniversarySeed.map(([name,date])=>({name,date,type:"anniversary"})),[]);
 const search=()=>{const q=query.toLowerCase().trim();const searchable=people.filter(x=>!x.is_hidden);const p=searchable.find(x=>x.full_name.toLowerCase().trim()===q)||searchable.find(x=>x.full_name.toLowerCase().includes(q)&&q.length>2);const seeded=birthdaySeed.find(([n])=>n.toLowerCase()===q)||birthdaySeed.find(([n])=>n.toLowerCase().includes(q)&&q.length>2);setFound(p||null);setSeedFound(!p&&seeded?{name:seeded[0],date:seeded[1]}:null);setNotFound(!p&&!seeded&&query.trim().length>0);setSelected(p||null);};
 const resetForm=()=>{setForm({...blankForm,history_answers:["","","","",""]});setPhoto(null);setPicks(emptyPicks);setLinks([]);setDupConfirmed(false);setJoinMode(false);setPrelimComplete(true);};
 const openAdd=(kind:"self"|"family"="self")=>{resetForm();setNotice("");setModal(kind);};
 const byName=(name:string|null|undefined,list=people)=>{const k=nameKey(name||"");return k?list.find(x=>nameKey(x.full_name)===k):undefined;};
 const pickOf=(id:string|null|undefined,fallbackName?:string|null):Pick=>{const p=id?people.find(x=>x.id===id):undefined;if(p)return{id:p.id,name:p.full_name,mode:"existing"};if(fallbackName&&fallbackName.trim()){const m=byName(fallbackName);return m?{id:m.id,name:m.full_name,mode:"existing"}:{id:null,name:fallbackName.trim(),mode:"new"};}return emptyPick;};
 const openEdit=(p:Person,viaJoin=false)=>{const prelim=isPreliminary(p);
  setForm({full_name:p.full_name,birth_date:p.birth_date||"",country:p.country||"",city:p.city||"",bio:p.bio||"",spouse_name:p.spouse_name||"",relationship_note:p.relationship_note===PRELIMINARY_NOTE?"":(p.relationship_note||""),achievements:p.achievements||"",goals:p.goals||"",history_answers:p.history_answers||["","","","",""],contributor_name:"",is_deceased:!!p.is_deceased,is_divorced:!!p.is_divorced,is_display_only:viaJoin?false:!!p.is_display_only,parents_divorced:!!p.parents_divorced,is_family_member:!!p.is_family_member,pronouns:p.pronouns||"they",veenstra_connection:p.veenstra_connection||"",original_surname:p.original_surname||""});
  setPicks({mother:pickOf(p.mother_id),father:pickOf(p.father_id),stepmother:pickOf(p.stepmother_id),stepfather:pickOf(p.stepfather_id),spouse:pickOf(null,p.spouse_name),ancestor:pickOf(p.veenstra_ancestor_id,p.veenstra_ancestor_name)});
  setLinks(familyLinks.filter(l=>l.person_id===p.id||(l.related_id===p.id&&SYMMETRIC.includes(l.relation))).map(l=>({relation:l.relation,person:pickOf(l.person_id===p.id?l.related_id:l.person_id),note:l.note||""})));
  setDupConfirmed(false);setJoinMode(viaJoin);setPrelimComplete(viaJoin||!prelim);setSelected(p);setPhoto(null);setNotice("");setModal("edit");};
 const submit=async()=>{if(!form.full_name.trim()){setNotice(t.needName);return;}if(!form.contributor_name.trim()){setNotice(t.needContributor);return;}if(!supabase){setNotice(t.noDbNotice);return;}
  if(modal!=="edit"){const m=findMatches(form.full_name,people);if(form.birth_date&&m.exact.some(x=>x.birth_date===form.birth_date)){setNotice(t.dupBlocked);return;}if((m.exact.length||m.similar.length)&&!dupConfirmed){setNotice(t.dupConfirm);return;}}
  setSubmitting(true);setNotice("");
  const by=form.contributor_name.trim();
  try{let photo_url=selected?.photo_url||null;if(photo){const fd=new FormData();fd.append("file",photo);const r=await fetch("/api/upload",{method:"POST",body:fd});const j=await r.json();if(!r.ok)throw new Error(j.error||"Photo upload failed");photo_url=j.url;}
   const editing=modal==="edit"&&selected;
   const wasPrelim=!!editing&&isPreliminary(selected!);
   const stillPrelim=wasPrelim&&!prelimComplete;
   const base={full_name:form.full_name.trim().replace(/\s+/g," "),birth_date:form.birth_date||null,country:form.country||null,city:form.city||null,bio:form.bio||null,spouse_name:picks.spouse.name.trim()||null,relationship_note:form.relationship_note||(stillPrelim?PRELIMINARY_NOTE:null),achievements:form.achievements||null,goals:form.goals||null,history_answers:form.history_answers,photo_url,is_deceased:modal==="family"?form.is_deceased:(modal==="edit"?form.is_deceased:false),is_divorced:form.is_divorced,is_display_only:wasPrelim&&prelimComplete?false:form.is_display_only,is_preliminary:stillPrelim,parents_divorced:form.parents_divorced,is_family_member:modal==="family"?true:(modal==="edit"?(joinMode?false:!!selected?.is_family_member):false),pronouns:form.pronouns,veenstra_connection:form.veenstra_connection||null,original_surname:form.original_surname.trim()||null,updated_by:by,...(editing?{}:{added_by:by,duplicate_ok:dupConfirmed})};
   const result=editing?await supabase.from("people").update(base).eq("id",selected!.id).select().single():await supabase.from("people").insert(base).select().single();
   if(result.error){if(/duplicate_profile/.test(result.error.message))throw new Error(t.dupDb);throw result.error;}
   const saved=result.data as Person;
   // Everyone who is picked is an existing profile; anyone not listed becomes a preliminary profile (never a duplicate).
   const made=new Map<string,string>();const invitees=new Map<string,string>();
   const resolve=async(pk:Pick):Promise<string|null>=>{
    let id=pk.id;const name=pk.name.trim().replace(/\s+/g," ");
    if(!id){if(!name)return null;const key=nameKey(name);const ex=people.find(x=>x.id!==saved.id&&nameKey(x.full_name)===key);
     if(ex)id=ex.id;else if(made.has(key))id=made.get(key)!;else{const ins=await supabase!.from("people").insert({full_name:name,is_family_member:true,is_display_only:true,is_preliminary:true,relationship_note:PRELIMINARY_NOTE,history_answers:["","","","",""],added_by:by,updated_by:by}).select().single();if(ins.error){if(/duplicate_profile/.test(ins.error.message))throw new Error(t.dupDb);throw ins.error;}id=(ins.data as Person).id;made.set(key,id);}
     if(pk.mode==="invite"&&id&&!ex)invitees.set(id,name);}
    return id===saved.id?null:id;};
   const mother_id=await resolve(picks.mother),father_id=await resolve(picks.father),stepmother_id=await resolve(picks.stepmother),stepfather_id=await resolve(picks.stepfather),veenstra_ancestor_id=await resolve(picks.ancestor),spouseId=await resolve(picks.spouse);
   const rel=await supabase.from("people").update({mother_id,father_id,stepmother_id,stepfather_id,veenstra_ancestor_id,veenstra_ancestor_name:veenstra_ancestor_id?(picks.ancestor.name.trim()||people.find(x=>x.id===veenstra_ancestor_id)?.full_name||null):(picks.ancestor.name.trim()||null)}).eq("id",saved.id);
   if(rel.error)throw rel.error;
   // Spouse links live in their own table so one person can have several spouses over a lifetime.
   if(spouseId){const ab=[saved.id,spouseId].sort();const {error:le}=await supabase.from("partnerships").upsert({person_a_id:ab[0],person_b_id:ab[1],status:form.is_divorced?"divorced":"current",updated_by:by},{onConflict:"person_a_id,person_b_id"});if(le)throw le;}
   // Other connections (siblings, guardians, godparents ...).
   for(const row of links){if(isEmptyPick(row.person))continue;const rid=await resolve(row.person);if(!rid)continue;const sym=SYMMETRIC.includes(row.relation);const [x,y]=sym?[saved.id,rid].sort():[saved.id,rid];const {error:le}=await supabase.from("family_links").upsert({person_id:x,related_id:y,relation:row.relation,note:row.note||null,updated_by:by},{onConflict:"person_id,related_id,relation"});if(le)throw le;}
   setNotice(t.savedNotice);setModal(null);setJoinMode(false);await load();setSelected({...saved,...base,mother_id,father_id} as Person);
   if(invitees.size)setInvites([...invitees].map(([id,name])=>({id,name})));
  }catch(e:any){setNotice(e.message||t.wentWrong);}finally{setSubmitting(false);}
 };
 const joinLink=(p:Person|{id:string})=>typeof window==="undefined"?"":`${window.location.origin}/?join=${p.id}`;
 const invite=(p:Person|{id:string;name:string})=>{const person=("full_name" in p?p:null) as Person|null;const link=person&&!isPreliminary(person)?window.location.origin:joinLink(p);window.open(`https://wa.me/?text=${encodeURIComponent(t.inviteMessage(link))}`,"_blank");};
 const copyLink=async(id:string)=>{try{await navigator.clipboard.writeText(joinLink({id}));setCopied(id);setTimeout(()=>setCopied(""),2000);}catch{window.prompt("",joinLink({id}));}};
 // A link like /?join=<id> opens that preliminary profile so the person can complete it.
 const joinHandled=useRef(false);
 useEffect(()=>{if(joinHandled.current||loading||!people.length)return;const id=new URLSearchParams(window.location.search).get("join");if(!id)return;joinHandled.current=true;const p=people.find(x=>x.id===id);window.history.replaceState({},"",window.location.pathname);if(p)openEdit(p,true);},[people,loading]); // eslint-disable-line react-hooks/exhaustive-deps
 const personById=(id:string|null)=>id?people.find(p=>p.id===id):undefined;
 const visiblePeople=showHidden?people:people.filter(p=>!p.is_hidden);
 const setProfileHidden=async(p:Person,hidden:boolean)=>{if(!supabase)return;const {error}=await supabase.from("people").update({is_hidden:hidden}).eq("id",p.id);if(error){setNotice(error.message);return;}setPeople(current=>current.map(x=>x.id===p.id?{...x,is_hidden:hidden}:x));setSelected(hidden?null:{...p,is_hidden:false});setNotice(hidden?t.nowHidden(p.full_name):t.visibleAgain(p.full_name));};
 const upcoming=[...birthdayEvents,...anniversaryEvents].sort((a,b)=>todayKey("2000-"+a.date).localeCompare(todayKey("2000-"+b.date)));
 const treePeople=people;
 const nameMatches=useMemo(()=>modal&&modal!=="edit"?findMatches(form.full_name,people):{exact:[] as Person[],similar:[] as Person[]},[form.full_name,people,modal]);
 const generations=useMemo(()=>{const map=new Map<number,Person[]>();
  const levelFor=(person:Person,seen=new Set<string>()):number=>{
   if(seen.has(person.id))return 0; const next=new Set(seen);next.add(person.id);
   const parents=[people.find(x=>x.id===person.mother_id),people.find(x=>x.id===person.father_id)].filter(Boolean) as Person[];
   if(parents.length)return Math.max(...parents.map(x=>levelFor(x,next)))+1;
   const partnerLinks=partnerships.filter(x=>x.person_a_id===person.id||x.person_b_id===person.id);
   const partners=partnerLinks.map(x=>people.find(y=>y.id===(x.person_a_id===person.id?x.person_b_id:x.person_a_id))).filter(Boolean) as Person[];
   const partnerWithParents=partners.find(x=>x.mother_id||x.father_id);
   if(partnerWithParents)return levelFor(partnerWithParents,next);
   return 0;
  };
  people.forEach(p=>{const level=levelFor(p);map.set(level,[...(map.get(level)||[]),p]);});return [...map.entries()].sort((a,b)=>a[0]-b[0]);},[people,partnerships]);
 return <main>
  <button className="lang-btn lang-fab" onClick={openPicker} aria-label={t.changeLanguage} title={t.changeLanguage}><Flag lang={lang} className="lang-flag"/><span>{LANG_NAMES[lang]}</span></button>
  <header className="topbar"><div className="shell" style={{display:"flex",alignItems:"center",justifyContent:"space-between",width:"100%"}}>
   <a className="brand" href="#"><span className="brand-mark">V</span><span><strong>{t.docTitle.split(" | ")[0]}</strong><small>{t.tagline}</small></span></a>
   <nav className="nav"><a href="/">{t.navHome}</a><a href="/find">{t.navFind}</a><a href="/members">{t.navMembers}</a><a href="/tree">{t.navTree}</a><a href="/celebrations">{t.navCelebrations}</a><button className="lang-btn lang-btn-desktop" onClick={openPicker} aria-label={t.changeLanguage} title={t.changeLanguage}><Flag lang={lang} className="lang-flag"/><span>{lang.toUpperCase()}</span></button><a className="btn" href="/find">{t.navWhereAmI} <ArrowRight size={15}/></a></nav>
  </div></header>
  {page==="home"&&<section className="hero"><div className="shell hero-shell"><div className="hero-inner"><div className="hero-copy"><div className="eyebrow">{t.heroEyebrow}</div><h1 className="serif">{t.heroLine1}<br/>{t.heroLine2}</h1><p>{t.heroText}</p><div className="hero-actions"><a className="btn gold" href="/tree">{t.heroExplore} <ArrowRight size={16}/></a><button className="btn outline" onClick={()=>openAdd("self")}><Plus size={16}/> {t.heroAdd}</button></div></div><DynamicProfileConstellation people={people}/></div></div>
  </section>}
  {(page==="home"||page==="find")&&<section className="section" id="where"><div className="shell"><div className="section-head"><div><div className="eyebrow" style={{color:"var(--gold)"}}>{t.findEyebrow}</div><h2>{t.findTitle}</h2><p>{t.findText}</p></div></div>
   <div className="card"><div className="search-panel"><input className="field" placeholder={t.searchPlaceholder} value={query} onChange={e=>setQuery(e.target.value)} onKeyDown={e=>e.key==="Enter"&&search()}/><button className="btn" onClick={search}><Search size={16}/> {t.searchButton}</button></div>
    {found&&<div className="status" style={{marginTop:18}}><b>{t.foundTitle}</b> {t.foundText}</div>}
    {seedFound&&<div className="status" style={{marginTop:18}}><b>{t.seedTitle(seedFound.name)}</b> {t.seedText(seedFound.date)} <button className="btn" style={{marginLeft:10}} onClick={()=>{openAdd("self");setForm(f=>({...f,full_name:seedFound.name}));}}>{t.createProfile}</button></div>}
    {notFound&&<div className="status" style={{marginTop:18}}><b>{t.notFoundTitle}</b> {t.notFoundText} <button className="btn" style={{marginLeft:10}} onClick={()=>openAdd("self")}>{t.createProfile}</button></div>}
    {found&&<div className="card" style={{marginTop:16,display:"flex",gap:18,alignItems:"center",flexWrap:"wrap"}}><img className={`avatar ${found.is_deceased?"deceased-photo":""}`} style={{width:90,height:90}} src={found.photo_url||fallback}/><div style={{flex:1}}><h3 className="serif" style={{margin:"0 0 6px"}}>{found.full_name}</h3><div className="muted tiny">{yearsOld(found.birth_date)} · {found.birth_date||t.birthdayNotShared} · {[found.city,found.country].filter(Boolean).join(", ")||t.locationNotShared}</div><p className="tiny">{found.bio||t.storyWaiting}</p></div><button className="btn" onClick={()=>setSelected(found)}>{t.viewConnection}</button></div>}
   </div>
  </div></section>}
  {(page==="home"||page==="members")&&<section className="section" id="discover" style={{paddingTop:10}}><div className="shell"><div className="section-head"><div><div className="eyebrow" style={{color:"var(--gold)"}}>{t.membersEyebrow}</div><h2>{t.membersTitle}</h2><p>{t.membersText}</p></div><button className="btn outline" onClick={()=>openAdd("family")}><Plus size={15}/> {t.addMember}</button></div>
   {!supabase?<div className="card empty">{t.noDatabase}</div>:loading?<div className="empty">{t.loading}</div>:visiblePeople.length===0?<div className="card empty">{t.emptyPeople}</div>:<div className="people-grid">{visiblePeople.slice(0,8).map(p=><button key={p.id} className={`card person-card ${p.is_divorced?"divorced-profile":""}`} onClick={()=>setSelected(p)}><img className={`avatar ${p.is_deceased?"deceased-photo":""}`} src={p.photo_url||fallback}/><h3>{p.full_name}</h3><span className="pill">{noteText(p.relationship_note)}</span><p className="tiny muted">{p.city||t.locationNotShared}</p></button>)}</div>}
  </div></section>}
  {page==="tree"&&<section className="section" id="tree"><div className="shell"><div className="section-head"><div><div className="eyebrow" style={{color:"var(--gold)"}}>{t.treeEyebrow}</div><h2>{t.treeTitle}</h2><p>{t.treeText}</p></div><button className="btn outline" onClick={()=>setTab("tree")}>{t.openTreeView} <ArrowRight size={15}/></button></div>
   <div className="tree-box"><div className="tree-toolbar"><span className="tiny muted"><TreePine size={15} style={{display:"inline",verticalAlign:"middle"}}/> {t.familyBranches} · {visiblePeople.length} {t.profilesWord}</span><div style={{display:"flex",gap:8}}><button className="btn outline" style={{padding:8}} onClick={()=>setShowHidden(!showHidden)}>{showHidden?t.hideArchived:t.showHidden}</button><button className="btn outline" style={{padding:8}} onClick={()=>setZoom(Math.max(.65,zoom-.1))}><ZoomOut size={15}/></button><button className="btn outline" style={{padding:8}} onClick={()=>setZoom(Math.min(1.5,zoom+.1))}><ZoomIn size={15}/></button></div></div>
    <div className="tree-canvas"><div className="tree-level" style={{transform:`scale(${zoom})`,transformOrigin:"top center"}}>{visiblePeople.length===0?<div className="empty">{t.emptyBranches}</div>:generations.map(([level,members])=>{const shown=members.filter(p=>showHidden||!p.is_hidden);return shown.length?<div className="generation" key={level}><div className="generation-label">{level===0?t.genRoots:level===1?t.genChildren:t.genN(level+1)}</div><div className="tree-row">{shown.map(p=><button key={p.id} className={`tree-node ${p.is_divorced?"divorced-profile":""}`} onClick={()=>setSelected(p)}><img className={p.is_deceased?"deceased-photo":""} src={p.photo_url||fallback}/><strong>{p.full_name}</strong><small>{p.is_display_only?t.preProfile:p.is_deceased?t.rememberedWithLove:noteText(p.relationship_note)}</small>{(personById(p.mother_id||null)||personById(p.father_id||null))&&<small className="tree-parents">{t.childOf} {[personById(p.mother_id||null)?.full_name,personById(p.father_id||null)?.full_name].filter(Boolean).join(" & ")}</small>}{partnerships.filter(x=>x.person_a_id===p.id||x.person_b_id===p.id).map(link=>{const partner=people.find(x=>x.id===(link.person_a_id===p.id?link.person_b_id:link.person_a_id));return partner?<small className="tree-partner" key={link.id}>{link.status==="divorced"?t.formerSpousePrefix:t.spousePrefix}{partner.full_name}</small>:null;})}</button>)}</div></div>:null;})}</div></div>
   </div><p className="tiny muted">{t.treeNote}</p>
  </div></section>}
  {page==="celebrations"&&<section className="section" id="celebrations"><div className="shell"><div className="section-head"><div><div className="eyebrow" style={{color:"var(--gold)"}}>{t.celebEyebrow}</div><h2>{t.celebTitle}</h2><p>{t.celebText}</p></div><CalendarDays color="var(--gold)" size={30}/></div>
   <div className="calendar-grid">{upcoming.map((e,i)=><div className="card event" key={i}><div className="datebox"><b>{e.date.split("-")[1]}</b><span className="tiny">{new Date(2000,Number(e.date.split("-")[0])-1,1).toLocaleString(locale,{month:"short"})}</span></div><div><b>{e.name}</b><div className="tiny muted">{e.type==="birthday"?t.birthday:t.anniversary}</div></div></div>)}</div>
   <p className="tiny muted" style={{marginTop:16}}>{t.celebNote}</p>
  </div></section>}
  <footer className="footer"><div className="shell"><div className="brand" style={{color:"#f5efdf"}}><span className="brand-mark" style={{background:"#d0b77f",color:"#17382f"}}>V</span><span><strong style={{color:"#f5efdf"}}>{t.docTitle.split(" | ")[0]}</strong><small style={{color:"#c6d0c5"}}>{t.tagline}</small></span></div><p>{t.footerLine1}</p><p>{t.footerLine2}</p></div></footer>
  {selected&&<div className="modal-backdrop" onClick={()=>setSelected(null)}><div className="modal" onClick={e=>e.stopPropagation()}><div className="modal-head"><span className="eyebrow" style={{color:"var(--gold)"}}>{t.familyProfile}{selected.is_hidden?` · ${t.hiddenTag}`: ""}{isPreliminary(selected)?` · ${t.prelimTag}`:""}</span><button className="close" onClick={()=>setSelected(null)}><X size={17}/></button></div><div className="profile-layout"><div className="card profile-side"><img className={`profile-photo ${selected.is_deceased?"deceased-photo":""}`} src={selected.photo_url||fallback}/><div className="tiny muted">{selected.is_deceased?t.rememberedWithLove:""}{selected.is_divorced?` · ${t.divorcedTag}`:""}{selected.is_display_only?` · ${t.displayProfileTag}`:""}</div><h2 className="serif">{selected.full_name}</h2><span className="pill">{yearsOld(selected.birth_date)}</span><p className="tiny muted">{selected.birth_date||t.birthdayNotShared}<br/>{[selected.city,selected.country].filter(Boolean).join(", ")}</p><button className="btn" style={{width:"100%",marginTop:10}} onClick={()=>openEdit(selected)}>{t.updateProfile}</button><button className="btn outline" style={{width:"100%",marginTop:8}} onClick={()=>invite(selected)}>{t.inviteWhatsApp}</button><button className="btn outline" style={{width:"100%",marginTop:8}} onClick={()=>setProfileHidden(selected,!selected.is_hidden)}>{selected.is_hidden?t.restoreProfile:t.hideProfile}</button></div><div><div className="card"><h3 className="serif">{t.aboutMe}</h3><p className="tiny">{selected.bio||t.storyWaiting}</p><h3 className="serif">{t.connections}</h3><div className="tiny">{t.mother}: <b>{personById(selected.mother_id)?.full_name||t.notListed}</b></div><div className="tiny">{t.father}: <b>{personById(selected.father_id)?.full_name||t.notListed}</b></div>{selected.stepmother_id&&<div className="tiny">{t.stepmother}: <b>{personById(selected.stepmother_id)?.full_name||t.notListed}</b></div>}{selected.stepfather_id&&<div className="tiny">{t.stepfather}: <b>{personById(selected.stepfather_id)?.full_name||t.notListed}</b></div>}<div className="tiny">{t.spouseRelationships}: <b>{partnerships.filter(x=>x.person_a_id===selected.id||x.person_b_id===selected.id).map(x=>{const partner=people.find(p=>p.id===(x.person_a_id===selected.id?x.person_b_id:x.person_a_id));return partner?`${partner.full_name} (${x.status==="divorced"?t.divorcedWord:t.currentWord})`:null;}).filter(Boolean).join(", ")||selected.spouse_name||t.notListed}</b></div><div className="tiny">{t.connection}: {selected.relationship_note?noteText(selected.relationship_note):t.notShared}</div>{selected.veenstra_connection&&<div className="tiny">{t.vConnectionLine}: <b>{connLabel(selected.veenstra_connection)}</b>{selected.original_surname?<> · {t.origSurnameShort}: <b>{selected.original_surname}</b></>:null}{(personById(selected.veenstra_ancestor_id||null)?.full_name||selected.veenstra_ancestor_name)?<> · {t.connectedThrough}: <b>{personById(selected.veenstra_ancestor_id||null)?.full_name||selected.veenstra_ancestor_name}</b></>:null}</div>}{familyLinks.filter(l=>l.person_id===selected.id||l.related_id===selected.id).map(l=>{const out=l.person_id===selected.id;const other=personById(out?l.related_id:l.person_id);if(!other)return null;const label=SYMMETRIC.includes(l.relation)||out?linkLabel(l.relation):l.relation==="guardian"?t.lGuardianOf:t.lGodparentOf;return <div className="tiny" key={l.id}>{label}: <b>{other.full_name}</b>{l.note?` (${l.note})`:""}</div>;})}{selected.parents_divorced&&<div className="tiny">{t.parentsDivorcedLine}</div>}</div><div className="card" style={{marginTop:12}}>{!selected.is_display_only&&<><h3 className="serif">{selected.is_family_member?t.theirStory:t.myStory}</h3>{(selected.is_family_member?familyQuestions:questions).map((q,i)=><div className="story-item" style={{marginBottom:8}} key={q}><b>{q}</b><span className="tiny">{selected.history_answers?.[i]||t.notAnswered}</span></div>)}<h3 className="serif">{t.achievements}</h3><p className="tiny">{selected.achievements||t.notSharedYet}</p><h3 className="serif">{t.goalsAndDreams}</h3><p className="tiny">{selected.goals||t.notSharedYet}</p></>}<p className="profile-credit">{t.addedBy} <b>{selected.added_by||t.familyContributor}</b>{selected.updated_by?<> · {t.lastUpdatedBy} <b>{selected.updated_by}</b></>:null}</p></div></div></div></div></div>}
  {modal&&<div className="modal-backdrop" onClick={()=>setModal(null)}><div className="modal" onClick={e=>e.stopPropagation()}><div className="modal-head"><div><div className="eyebrow" style={{color:"var(--gold)"}}>{modal==="edit"?t.formEyebrowEdit:modal==="family"?t.formEyebrowFamily:t.formEyebrowSelf}</div><h2 className="serif" style={{margin:"6px 0"}}>{modal==="edit"?t.formTitleEdit:modal==="family"?t.formTitleFamily:t.formTitleSelf}</h2></div><button className="close" onClick={()=>setModal(null)}><X size={17}/></button></div><p className="tiny muted">{t.formPermission}</p>
   <div className="form-grid">
    <details className="form-section wide" open><summary>{t.secDetails}</summary><div className="form-section-content">
    {isFam&&<><div className="wide"><label>{t.livingOrPassed}</label><select className="field" value={form.is_deceased?"deceased":"living"} onChange={e=>setForm({...form,is_deceased:e.target.value==="deceased"})}><option value="living">{t.livingOpt}</option><option value="deceased">{t.passedOpt}</option></select></div><div className="wide"><label>{t.howAppear}</label><select className="field" value={form.is_display_only?"display":"full"} onChange={e=>setForm({...form,is_display_only:e.target.value==="display"})}><option value="full">{t.fullProfileOpt}</option><option value="display">{t.displayOnlyOpt}</option></select></div></>}
    <div className="wide"><label>{t.fullName}</label><input className="field" value={form.full_name} onChange={e=>{setForm({...form,full_name:e.target.value});setDupConfirmed(false);}} placeholder={t.fullNamePh}/></div>
    {modal!=="edit"&&!dupConfirmed&&(nameMatches.exact.length+nameMatches.similar.length>0)&&<div className="wide dup-warning"><b>{t.dupTitle}</b><p className="tiny">{nameMatches.exact.length?t.dupExact:t.dupSimilar}</p>{[...nameMatches.exact,...nameMatches.similar].slice(0,4).map(m=><div className="dup-row" key={m.id}><span><strong>{m.full_name}</strong><small>{personLine(m)||"—"}{isPreliminary(m)?` · ${t.prelimTag}`:""}</small></span><button type="button" className="btn outline" onClick={()=>{if(isPreliminary(m))openEdit(m,true);else{setModal(null);setSelected(m);}}}>{t.dupUse}</button></div>)}<button type="button" className="btn outline" style={{marginTop:8}} onClick={()=>setDupConfirmed(true)}>{t.dupDifferent}</button></div>}
    {modal==="edit"&&selected&&isPreliminary(selected)&&<div className="wide status"><b>{joinMode?t.prelimBanner:t.prelimTag}</b><div style={{marginTop:8}}><label>{t.statusLabel}</label><select className="field" value={prelimComplete?"complete":"prelim"} onChange={e=>setPrelimComplete(e.target.value==="complete")}><option value="prelim">{t.statusPrelim}</option><option value="complete">{t.statusComplete}</option></select></div></div>}<div><label>{t.birthdayLabel}</label><input className="field" type="date" value={form.birth_date} onChange={e=>setForm({...form,birth_date:e.target.value})}/></div><div><label>{t.countryLabel}</label><input className="field" value={form.country} onChange={e=>setForm({...form,country:e.target.value})} placeholder={t.countryPh}/></div><div><label>{t.cityLabel}</label><input className="field" value={form.city} onChange={e=>setForm({...form,city:e.target.value})} placeholder={t.cityPh}/></div><div><label>{t.photoLabel}</label><input className="field" type="file" accept="image/*" onChange={e=>setPhoto(e.target.files?.[0]||null)}/></div><div className="wide"><label>{isFam?t.bioFamilyLabel:t.bioSelfLabel}</label><textarea className="field" rows={2} value={form.bio} onChange={e=>setForm({...form,bio:e.target.value})} placeholder={isFam?t.bioFamilyPh:t.bioSelfPh}/></div>
    </div></details>
    <details className="form-section wide" open><summary>{t.secVeenstra}</summary><div className="form-section-content"><p className="tiny muted wide">{t.vIntro}</p>
    <div className="choice-grid wide" role="radiogroup" aria-label={t.secVeenstra}>{CONNECTIONS.map(k=><label key={k} className={`choice${form.veenstra_connection===k?" on":""}`}><input type="radio" name="veenstra_connection" checked={form.veenstra_connection===k} onChange={()=>setForm({...form,veenstra_connection:k})}/><span><b>{connLabel(k)}</b><small>{connDesc(k)}</small></span></label>)}</div>
    {form.veenstra_connection&&<><div className="wide"><label>{t.origSurnameLabel}</label><input className="field" value={form.original_surname} onChange={e=>setForm({...form,original_surname:e.target.value})} placeholder={t.origSurnamePh}/></div>
    <div className="wide"><PersonPicker people={people} value={picks.ancestor} onChange={setPick("ancestor")} excludeIds={[selected?.id]} labels={pickerLabels} label={t.ancestorLabel} hint={t.ancestorHint}/></div></>}
    </div></details>
    <details className="form-section wide"><summary>{t.secConnections}</summary><div className="form-section-content"><p className="tiny muted wide">{t.connIntro}</p>
    <div><PersonPicker people={people} value={picks.mother} onChange={setPick("mother")} excludeIds={[selected?.id,picks.father.id]} labels={pickerLabels} label={t.motherLabel}/></div>
    <div><PersonPicker people={people} value={picks.father} onChange={setPick("father")} excludeIds={[selected?.id,picks.mother.id]} labels={pickerLabels} label={t.fatherLabel}/></div>
    <div><PersonPicker people={people} value={picks.stepmother} onChange={setPick("stepmother")} excludeIds={[selected?.id]} labels={pickerLabels} label={t.stepmotherLabel}/></div>
    <div><PersonPicker people={people} value={picks.stepfather} onChange={setPick("stepfather")} excludeIds={[selected?.id]} labels={pickerLabels} label={t.stepfatherLabel}/></div>
    <div><PersonPicker people={people} value={picks.spouse} onChange={v=>{setPick("spouse")(v);setForm(f=>({...f,spouse_name:v.name}));}} excludeIds={[selected?.id]} labels={pickerLabels} label={t.spouseLabel} hint={t.spouseHint}/></div>
    <div><label>{t.spouseStatusLabel}</label><select className="field" value={form.is_divorced?"divorced":"current"} onChange={e=>setForm({...form,is_divorced:e.target.value==="divorced"})}><option value="current">{t.currentSpouseOpt}</option><option value="divorced">{t.formerSpouseOpt}</option></select></div>
    <div className="wide"><label>{t.otherConnLabel}</label><p className="tiny muted" style={{margin:"0 0 8px"}}>{t.otherConnHint}</p>
     {links.map((row,i)=><div className="link-row" key={i}><select className="field" aria-label={t.relationLabel} value={row.relation} onChange={e=>setLinks(l=>l.map((x,j)=>j===i?{...x,relation:e.target.value}:x))}>{LINK_TYPES.map(k=><option key={k} value={k}>{linkLabel(k)}</option>)}</select><PersonPicker people={people} value={row.person} onChange={v=>setLinks(l=>l.map((x,j)=>j===i?{...x,person:v}:x))} excludeIds={[selected?.id]} labels={pickerLabels}/><input className="field" value={row.note} placeholder={t.linkNotePh} onChange={e=>setLinks(l=>l.map((x,j)=>j===i?{...x,note:e.target.value}:x))}/></div>)}
     <button type="button" className="btn outline" onClick={()=>setLinks(l=>[...l,{relation:"sibling",person:emptyPick,note:""}])}><Plus size={15}/> {t.addConnection}</button></div>
    <div><label>{t.howConnectedLabel}</label><input className="field" value={form.relationship_note} onChange={e=>setForm({...form,relationship_note:e.target.value})} placeholder={t.howConnectedPh}/></div><div><label>{t.parentsDivLabel}</label><select className="field" value={form.parents_divorced?"yes":"no"} onChange={e=>setForm({...form,parents_divorced:e.target.value==="yes"})}><option value="no">{t.noUnknownOpt}</option><option value="yes">{t.yesDivOpt}</option></select></div></div></details>
    <details className="form-section wide"><summary>{t.secStory}</summary><div className="form-section-content"><div className="wide"><label>{t.achievements}</label><textarea className="field" rows={2} value={form.achievements} onChange={e=>setForm({...form,achievements:e.target.value})} placeholder={t.achievementsPh}/></div><div className="wide"><label>{t.goalsAndDreams}</label><textarea className="field" rows={2} value={form.goals} onChange={e=>setForm({...form,goals:e.target.value})} placeholder={t.goalsPh}/></div>{(isFam?familyQuestions:questions).map((q,i)=><details className="question-dropdown" key={q}><summary>{i+1}. {q}</summary><textarea className="field" rows={3} value={form.history_answers[i]||""} onChange={e=>{const a=[...form.history_answers];a[i]=e.target.value;setForm({...form,history_answers:a});}} placeholder={t.answerPh}/></details>)}</div></details>
    <details className="form-section wide"><summary>{t.secContributor}</summary><div className="form-section-content"><div className="wide"><label>{t.contributorLabel}</label><input className="field" value={form.contributor_name} onChange={e=>setForm({...form,contributor_name:e.target.value})} placeholder={t.contributorPh}/></div></div></details>
   </div>{notice&&<div className="status error">{notice}</div>}<div style={{display:"flex",gap:10,justifyContent:"end",marginTop:20,flexWrap:"wrap"}}><button className="btn outline" onClick={()=>setModal(null)}>{t.cancel}</button><button className="btn" disabled={submitting} onClick={submit}>{submitting?t.saving:t.saveProfile}</button></div></div></div>}
  {invites.length>0&&<div className="modal-backdrop" onClick={()=>setInvites([])}><div className="modal" style={{width:"min(520px,100%)"}} onClick={e=>e.stopPropagation()}><div className="modal-head"><h2 className="serif" style={{margin:0}}>{t.inviteCreatedTitle}</h2><button className="close" onClick={()=>setInvites([])}><X size={17}/></button></div><p className="tiny muted">{t.inviteCreatedText}</p>{invites.map(i=><div className="dup-row" key={i.id}><strong>{i.name}</strong><span className="invite-actions"><button className="btn" onClick={()=>invite(i)}><Send size={14}/> {t.inviteSend}</button><button className="btn outline" onClick={()=>copyLink(i.id)}><Copy size={14}/> {copied===i.id?t.linkCopied:t.inviteCopy}</button></span></div>)}<div style={{display:"flex",justifyContent:"end",marginTop:16}}><button className="btn" onClick={()=>setInvites([])}>{t.doneBtn}</button></div></div></div>}
 </main>;
}
