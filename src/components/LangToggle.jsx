import { Languages } from 'lucide-react';
import { getLang, setLang } from '../lib/i18n';
export default function LangToggle() {
  const ar = getLang() === 'ar';
  return <button type="button" onClick={() => setLang(ar ? 'pt' : 'ar')} className="inline-flex items-center gap-1 text-sm text-slate-300 hover:text-white px-2 py-1 rounded-lg bg-white/5" aria-label="Idioma"><Languages size={16} />{ar ? 'Português' : 'عربي'}</button>;
}
