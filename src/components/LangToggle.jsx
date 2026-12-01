import { getLang, setLang } from "../lib/i18n";

// Two-option pill: the active language is highlighted. dir=ltr keeps the order PT | عربي even in right-to-left mode.
export default function LangToggle({ full = false }) {
  const cur = getLang();
  const opt = (code, label, arabic) => (
    <button type="button" aria-pressed={cur === code} onClick={() => cur !== code && setLang(code)}
      className={"flex-1 px-3.5 py-1.5 rounded-full text-[13px] leading-none font-bold transition-all " + (cur === code ? "bg-em-500 text-navy-950 shadow-md shadow-em-500/20" : "text-slate-300 hover:text-white")}
      style={arabic ? { fontFamily: "Cairo, sans-serif", fontSize: 14 } : undefined}>{label}</button>
  );
  return (
    <div dir="ltr" role="group" aria-label="Idioma / اللغة" className={"inline-flex items-center gap-0.5 p-[3px] rounded-full bg-navy-800 border border-white/10 " + (full ? "w-full" : "")}>
      {opt("pt", "PT", false)}{opt("ar", "عربي", true)}
    </div>
  );
}
