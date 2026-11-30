import { useEffect, useState } from 'react';
import { doc, getDoc, setDoc } from 'firebase/firestore';
import { db } from '../firebase';
const FIELDS = [['companyName', 'Nome da empresa'], ['nif', 'NIF'], ['phone', 'Telefone'], ['email', 'Email'], ['address', 'Morada'], ['province', 'Província'], ['municipality', 'Município']];
const DEF = { companyName: 'Distribuidora Exemplo, Lda.', nif: '', phone: '', email: '', address: '', province: 'Luanda', municipality: 'Talatona', paymentTermsDays: 30, monthlySalesTarget: 0, allowNegativeStock: false };
export default function Settings() {
  const [s, setS] = useState(DEF), [saved, setSaved] = useState(false);
  useEffect(() => { if (db) getDoc(doc(db, 'settings', 'company')).then(d => d.exists() && setS({ ...DEF, ...d.data() })); }, []);
  const save = async ev => { ev.preventDefault(); if (db) await setDoc(doc(db, 'settings', 'company'), s, { merge: true }); setSaved(true); setTimeout(() => setSaved(false), 2500); };
  return (
    <form onSubmit={save} className="space-y-5 max-w-2xl">
      <div><h1 className="text-2xl font-bold text-white">Definições</h1><p className="text-slate-400">Dados da empresa e regras do sistema</p></div>
      <div className="card p-5 grid sm:grid-cols-2 gap-3"><h2 className="sm:col-span-2 font-semibold text-white">Perfil da empresa</h2>
        {FIELDS.map(([k, l]) => <label key={k} className="text-sm">{l}<input className="inp mt-1" value={s[k]} onChange={ev => setS({ ...s, [k]: ev.target.value })} /></label>)}</div>
      <div className="card p-5 grid sm:grid-cols-2 gap-3"><h2 className="sm:col-span-2 font-semibold text-white">Regras do sistema</h2>
        <label className="text-sm">Prazo de pagamento (dias)<input type="number" min="0" className="inp mt-1" value={s.paymentTermsDays} onChange={ev => setS({ ...s, paymentTermsDays: +ev.target.value })} /></label>
        <label className="text-sm">Meta mensal de vendas (Kz)<input type="number" min="0" className="inp mt-1" value={s.monthlySalesTarget} onChange={ev => setS({ ...s, monthlySalesTarget: +ev.target.value })} /></label>
        <label className="flex gap-2 text-sm items-center sm:col-span-2"><input type="checkbox" checked={s.allowNegativeStock} onChange={ev => setS({ ...s, allowNegativeStock: ev.target.checked })} />Permitir stock negativo (não recomendado)</label>
        <p className="sm:col-span-2 text-xs text-slate-400">Moeda: AOA (Kz). Formato de data: dd/mm/aaaa.</p></div>
      <div className="flex items-center gap-3"><button className="btn">Guardar definições</button>{saved && <span className="text-sm text-em-400">Definições guardadas.</span>}</div>
    </form>
  );
}
