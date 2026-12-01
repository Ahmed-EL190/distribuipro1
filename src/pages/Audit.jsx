import { useState } from 'react';
import { useCollection } from '../lib/useCollection';
export default function Audit() {
  const { items } = useCollection('auditLog', [], 300);
  const [q, setQ] = useState('');
  const rows = [...items].sort((a, b) => (b.at || '').localeCompare(a.at || '')).filter(r => `${r.user} ${r.action} ${r.entity} ${r.detail}`.toLowerCase().includes(q.toLowerCase()));
  const when = s => s ? new Date(s).toLocaleString('pt-AO', { dateStyle: 'short', timeStyle: 'short' }) : '—';
  return (
    <div className="space-y-4">
      <div><h1 className="text-2xl font-bold text-white">Auditoria</h1><p className="text-slate-400">Registo de quem fez o quê e quando (últimos 300)</p></div>
      <input className="inp max-w-sm" placeholder="Pesquisar…" value={q} onChange={e => setQ(e.target.value)} />
      <div className="card overflow-x-auto"><table className="w-full text-sm"><thead className="text-left text-slate-400"><tr>{['Data', 'Utilizador', 'Perfil', 'Acção', 'Entidade', 'Detalhe'].map(h => <th key={h} className="p-3 font-medium">{h}</th>)}</tr></thead><tbody>
        {rows.map(r => <tr key={r.id} className="border-t border-white/5 whitespace-nowrap"><td className="p-3">{when(r.at)}</td><td className="p-3">{r.user}</td><td className="p-3">{r.role}</td><td className="p-3">{r.action}</td><td className="p-3">{r.entity}</td><td className="p-3 max-w-[22rem] truncate">{r.detail}</td></tr>)}
        {!rows.length && <tr><td colSpan={6} className="p-8 text-center text-slate-400">Sem registos de auditoria.</td></tr>}</tbody></table></div>
    </div>
  );
}
