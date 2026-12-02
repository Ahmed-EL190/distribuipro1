import { useEffect, useState } from 'react';
import { doc, getDoc, setDoc } from 'firebase/firestore';
import { db } from '../firebase';
import { DEFAULT_SETTINGS } from '../lib/useSettings';
import { loadDemo, removeDemo } from '../lib/seed';

const FIELDS = [['companyName', 'Nome da empresa'], ['nif', 'NIF'], ['phone', 'Telefone'], ['email', 'Email'], ['address', 'Morada'], ['province', 'Província'], ['municipality', 'Município']];
const LISTS = [['categories', 'Categorias de produtos'], ['customerTypes', 'Tipos de cliente'], ['paymentMethods', 'Métodos de pagamento']];
const DEF = { companyName: 'Distribuidora Exemplo, Lda.', nif: '', phone: '', email: '', address: '', province: 'Luanda', municipality: 'Talatona', ...DEFAULT_SETTINGS };
const toTxt = s => Object.fromEntries(LISTS.map(([k]) => [k, (s[k] || DEFAULT_SETTINGS[k]).join('\n')]));

export default function Settings() {
  const [s, setS] = useState(DEF), [txt, setTxt] = useState(toTxt(DEF)), [saved, setSaved] = useState(false), [demoMsg, setDemoMsg] = useState(''), [busy, setBusy] = useState(false);
  const runDemo = async (fn, ask, done) => { if (!confirm(ask)) return; setBusy(true); setDemoMsg(''); try { await fn(); setDemoMsg(done); } catch (e) { setDemoMsg(e.message); } setBusy(false); };
  useEffect(() => { if (db) getDoc(doc(db, 'settings', 'company')).then(d => { if (d.exists()) { const v = { ...DEF, ...d.data() }; setS(v); setTxt(toTxt(v)); } }); }, []);
  const save = async ev => {
    ev.preventDefault();
    const lists = Object.fromEntries(LISTS.map(([k]) => { const a = [...new Set(txt[k].split('\n').map(x => x.trim()).filter(Boolean))]; return [k, a.length ? a : DEFAULT_SETTINGS[k]]; }));
    if (db) await setDoc(doc(db, 'settings', 'company'), { ...s, ...lists }, { merge: true });
    setSaved(true); setTimeout(() => setSaved(false), 2500);
  };
  return (
    <form onSubmit={save} className="space-y-5 max-w-2xl">
      <div><h1 className="text-2xl font-bold text-white">Definições</h1><p className="text-slate-400">Dados da empresa e regras do sistema</p></div>
      <div className="card p-5 grid sm:grid-cols-2 gap-3"><h2 className="sm:col-span-2 font-semibold text-white">Perfil da empresa</h2>
        {FIELDS.map(([k, l]) => <label key={k} className="text-sm">{l}<input className="inp mt-1" value={s[k]} onChange={ev => setS({ ...s, [k]: ev.target.value })} /></label>)}</div>
      <div className="card p-5 grid sm:grid-cols-2 gap-3"><h2 className="sm:col-span-2 font-semibold text-white">Regras do sistema</h2>
        <label className="text-sm">Prazo de pagamento (dias)<input type="number" min="0" className="inp mt-1" value={s.paymentTermsDays} onChange={ev => setS({ ...s, paymentTermsDays: +ev.target.value })} /></label>
        <label className="text-sm">Meta mensal de vendas (Kz)<input type="number" min="0" className="inp mt-1" value={s.monthlySalesTarget} onChange={ev => setS({ ...s, monthlySalesTarget: +ev.target.value })} /></label>
        <label className="text-sm">Comissão dos vendedores (% das vendas)<input type="number" min="0" max="100" step="any" className="inp mt-1" value={s.commissionPct} onChange={ev => setS({ ...s, commissionPct: +ev.target.value })} /></label>
        <label className="flex gap-2 text-sm items-center sm:self-end"><input type="checkbox" checked={s.allowNegativeStock} onChange={ev => setS({ ...s, allowNegativeStock: ev.target.checked })} />Permitir stock negativo (não recomendado)</label>
        <p className="sm:col-span-2 text-xs text-slate-400">Moeda: AOA (Kz). Formato de data: dd/mm/aaaa.</p></div>
      <div className="card p-5 grid sm:grid-cols-3 gap-3"><h2 className="sm:col-span-3 font-semibold text-white">Listas <span className="text-xs text-slate-400 font-normal">(uma opção por linha)</span></h2>
        {LISTS.map(([k, l]) => <label key={k} className="text-sm">{l}<textarea rows="8" className="inp mt-1" value={txt[k]} onChange={ev => setTxt({ ...txt, [k]: ev.target.value })} /></label>)}</div>
      <div className="card p-5 space-y-3"><h2 className="font-semibold text-white">Dados de exemplo</h2>
        <p className="text-sm text-slate-400">Cria 4 vendedores, 6 clientes e 8 produtos (com stock) para experimentar o sistema. Carregar outra vez repõe o stock de exemplo.</p>
        <div className="flex flex-wrap gap-2"><button type="button" className="btn" disabled={busy} onClick={() => runDemo(loadDemo, 'Carregar os dados de exemplo?', 'Dados de exemplo carregados.')}>Carregar dados de exemplo</button>
          <button type="button" className="btn2" disabled={busy} onClick={() => runDemo(removeDemo, 'Remover os vendedores, clientes e produtos de exemplo?', 'Dados de exemplo removidos.')}>Remover dados de exemplo</button></div>
        {demoMsg && <p className="text-sm text-em-400">{demoMsg}</p>}</div>
      <div className="flex items-center gap-3"><button className="btn">Guardar definições</button>{saved && <span className="text-sm text-em-400">Definições guardadas.</span>}</div>
    </form>
  );
}
