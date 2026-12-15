"use client";
import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from "react";
import { usePathname } from "next/navigation";
import { X } from "lucide-react";
import { dictionaries, LANGS, LANG_LOCALE, LANG_NAMES, type Dict, type Lang } from "@/lib/i18n";
import { Flag } from "./Flags";

const STORAGE_KEY = "veenstra-lang";
const SHOW_AFTER_MS = 2000; // popup appears 2 seconds after arriving
const FADE_MS = 2500;       // smooth 2.5 second fade in and out

type Ctx = { lang: Lang; t: Dict; locale: string; setLang: (l: Lang) => void; openPicker: () => void };
const LanguageContext = createContext<Ctx | null>(null);

export function useLang() {
  const ctx = useContext(LanguageContext);
  if (!ctx) throw new Error("useLang must be used inside <LanguageProvider>");
  return ctx;
}

export default function LanguageProvider({ children }: { children: React.ReactNode }) {
  const [lang, setLangState] = useState<Lang>("en");
  const [mounted, setMounted] = useState(false);   // is the popup in the page?
  const [visible, setVisible] = useState(false);   // is it faded in?
  const timers = useRef<number[]>([]);
  const isAdminPage = usePathname()?.startsWith("/admin");
  const firstBtn = useRef<HTMLButtonElement>(null);

  const later = (fn: () => void, ms: number) => { timers.current.push(window.setTimeout(fn, ms)); };

  const fadeIn = useCallback(() => {
    setMounted(true);
    // two frames so the browser paints opacity 0 first, then animates to 1
    requestAnimationFrame(() => requestAnimationFrame(() => setVisible(true)));
  }, []);

  const fadeOut = useCallback(() => {
    setVisible(false);
    later(() => setMounted(false), FADE_MS);
  }, []);

  // On arrival: use the saved language, or ask after 2 seconds.
  useEffect(() => {
    let saved: string | null = null;
    try { saved = localStorage.getItem(STORAGE_KEY); } catch {}
    if (saved && (LANGS as string[]).includes(saved)) setLangState(saved as Lang);
    else if (!isAdminPage) later(fadeIn, SHOW_AFTER_MS);
    return () => { timers.current.forEach(clearTimeout); };
  }, [fadeIn, isAdminPage]);

  // Keep <html lang> and the tab title in step with the chosen language.
  useEffect(() => {
    document.documentElement.lang = lang;
    document.title = dictionaries[lang].docTitle;
  }, [lang]);

  const setLang = useCallback((l: Lang) => {
    setLangState(l);
    try { localStorage.setItem(STORAGE_KEY, l); } catch {}
  }, []);

  const choose = (l: Lang) => { setLang(l); fadeOut(); };

  // Focus the first button once it's visible, and let Esc close it.
  useEffect(() => { if (visible) firstBtn.current?.focus({ preventScroll: true }); }, [visible]);
  useEffect(() => {
    if (!visible) return;
    const onKey = (e: KeyboardEvent) => { if (e.key === "Escape") fadeOut(); };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [visible, fadeOut]);

  const value = useMemo<Ctx>(() => ({
    lang, t: dictionaries[lang], locale: LANG_LOCALE[lang], setLang,
    openPicker: () => { if (!mounted) fadeIn(); },
  }), [lang, mounted, setLang, fadeIn]);

  const t = dictionaries[lang];
  return (
    <LanguageContext.Provider value={value}>
      {children}
      {mounted && (
        <div className={`lang-overlay${visible ? " show" : ""}`} onClick={fadeOut}>
          <div className="lang-card" role="dialog" aria-modal="true" aria-label={LANG_NAMES[lang]} onClick={e => e.stopPropagation()}>
            <button className="close lang-close" onClick={fadeOut} aria-label="Close"><X size={16} /></button>
            <div className="eyebrow" style={{ color: "var(--gold)" }}>{t.popupWelcome}</div>
            <h2 className="serif lang-title">🌍</h2>
            <div className="lang-asks">{t.popupAsk.map((q, i) => <p key={i}>{q}</p>)}</div>
            <div className="lang-options">
              {LANGS.map((l, i) => (
                <button key={l} ref={i === 0 ? firstBtn : undefined} className={`lang-option${l === lang && !!safeSaved() ? " current" : ""}`} onClick={() => choose(l)}>
                  <Flag lang={l} className="lang-flag" />
                  <span>{LANG_NAMES[l]}</span>
                </button>
              ))}
            </div>
          </div>
        </div>
      )}
    </LanguageContext.Provider>
  );
}

function safeSaved() { try { return localStorage.getItem(STORAGE_KEY); } catch { return null; } }
