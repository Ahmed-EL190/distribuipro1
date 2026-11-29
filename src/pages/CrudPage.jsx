import { useState } from 'react';
import { Plus, Pencil, X } from 'lucide-react';
import { useCollection } from '../lib/useCollection';
import { Badge } from '../components/ui';
export default function CrudPage({ cfg }) {
  const { items, add, update } = useCollection(cfg.col, cfg.demo);
  const [q, setQ] = useState(''), [edit, setEdit] = useState(null);
  const rows = items.filter(i => cfg.searchKeys.some(k => String(i[k] ?? '').toLowerCase().includes(q.toLowerCase())));
  const save = async e => {
    e.preventDefault();
    const d = Object.fromEntries(new FormData(e.target));
    cfg.fields.forEach(([k, , t]) => { if (t === 'number') d[k] = +d[k] || 0; });
    edit.id ? await update(edit.id, d) : await add({ ...d, ...(cfg.prefill?.() || {}), active: true });
    setEdit(null);
  };
  const cell = (r, [k, , fmt, kind]) => { const v = fmt ? fmt(r[k]) : r[k]; return kind === 'badge' ? <Badge>{v}</Badge> : v; };
  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3"><div><h1 className="text-2xl font-bold text-white">{cfg.title}</h1><p className="text-slate-400">{cfg.sub}</p></div>
        <button className="btn" onClick={() => setEdit({})}><Plus size={16} />Novo {cfg.single}</button></div>
      <input className="inp max-w-sm" placeholder="Pesquisar…" value={q} onChange={e => setQ(e.target.value)} />
      <div className="card overflow-x-auto"><table className="w-full text-sm"><thead className="text-left text-slate-400"><tr>{cfg.cols.map(c => <th key={c[0]} className="p-3 font-medium">{c[1]}</th>)}<th className="p-3 text-right">Acções</th></tr></thead>
        <tbody>{rows.map(r => <tr key={r.id} className="border-t border-white/5 hover:bg-white/[.02]">{cfg.cols.map(c => <td key={c[0]} className="p-3 whitespace-nowrap">{cell(r, c)}</td>)}
          <td className="p-3 text-right"><button aria-label="Editar" onClick={() => setEdit(r)} className="text-slate-400 hover:text-em-400"><Pencil size={16} /></button></td></tr>)}
          {!rows.length && <tr><td colSpan={9} className="p-8 text-center text-slate-400">Nenhum resultado. Crie o primeiro registo com o botão acima.</td></tr>}</tbody></table></div>
      {edit && <div className="fixed inset-0 z-50 bg-black/60 grid place-items-center p-4" onClick={() => setEdit(null)}>
        <form onClick={e => e.stopPropagation()} onSubmit={save} className="card w-full max-w-md p-6 space-y-3 max-h-[90vh] overflow-y-auto">
          <div className="flex justify-between"><h2 className="font-bold text-white">{edit.id ? 'Editar' : 'Novo'} {cfg.single}</h2><button type="button" aria-label="Fechar" onClick={() => setEdit(null)}><X size={18} /></button></div>
          {cfg.fields.map(([k, label, t, opts]) => <label key={k} className="block text-sm text-slate-300">{label}
            {t === 'select' ? <select name={k} defaultValue={edit[k] || opts[0]} className="inp mt-1">{opts.map(o => <option key={o}>{o}</option>)}</select>
              : <input name={k} type={t || 'text'} required={k === 'name' || k === 'customer'} defaultValue={edit[k] ?? ''} className="inp mt-1" />}</label>)}
          <button className="btn w-full justify-center">Guardar {cfg.single.toLowerCase()}</button></form></div>}
    </div>
  );
}
