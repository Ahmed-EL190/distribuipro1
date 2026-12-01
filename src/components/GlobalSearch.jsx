import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Search } from 'lucide-react';
import { useCollection } from '../lib/useCollection';
import { customers as dC, products as dP, orders as dO } from '../data/demo';

// The data listeners only exist while the person is typing, so idle pages stay light.
function Results({ q, go }) {
  const { items: customers } = useCollection('customers', dC);
  const { items: products } = useCollection('products', dP);
  const { items: orders } = useCollection('orders', dO);
  const m = s => String(s ?? '').toLowerCase().includes(q.trim().toLowerCase());
  const groups = [
    ['Clientes', customers.filter(c => m(c.name) || m(c.phone) || m(c.zone)).slice(0, 4).map(c => ({ k: c.id, t: c.name, s: c.zone, to: '/clientes/' + c.id }))],
    ['Produtos', products.filter(p => m(p.name) || m(p.code)).slice(0, 4).map(p => ({ k: p.id, t: p.name, s: p.code, to: '/produtos' }))],
    ['Pedidos', orders.filter(o => m(o.number) || m(o.customer)).slice(0, 4).map(o => ({ k: o.id, t: o.number, s: o.customer, to: '/pedidos' }))],
  ].filter(g => g[1].length);
  return (
    <div className="absolute z-40 left-0 right-0 top-12 card p-2 max-h-80 overflow-y-auto shadow-xl">
      {groups.map(([title, rows]) => <div key={title}><div className="px-2 py-1 text-xs text-slate-400">{title}</div>
        {rows.map(r => <button key={r.k} onClick={() => go(r.to)} className="w-full text-left px-2 py-2 rounded-lg hover:bg-white/5 text-sm"><span className="text-white">{r.t}</span> <span className="text-slate-400">{r.s}</span></button>)}</div>)}
      {!groups.length && <p className="p-3 text-sm text-slate-400">Nenhum resultado.</p>}
    </div>
  );
}
export default function GlobalSearch() {
  const [q, setQ] = useState('');
  const nav = useNavigate();
  return (
    <div className="relative flex-1 min-w-0 max-w-xl">
      <Search size={16} className="absolute left-3 top-3 text-slate-500" />
      <input className="inp pl-9" placeholder="Pesquisar clientes, produtos, pedidos…" value={q} onChange={e => setQ(e.target.value)} onKeyDown={e => e.key === 'Escape' && setQ('')} />
      {q.trim().length >= 2 && <Results q={q} go={to => { nav(to); setQ(''); }} />}
    </div>
  );
}
