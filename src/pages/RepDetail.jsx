import { useParams, Link } from 'react-router-dom';
import { ArrowLeft } from 'lucide-react';
import { useCollection } from '../lib/useCollection';
import { reps as dR, orders as dO, customers as dC, products as dP } from '../data/demo';
import { kz, dt } from '../lib/format';
import { Badge } from '../components/ui';
import { paidOf } from './Collections';

export default function RepDetail() {
  const { id } = useParams();
  const { items: reps } = useCollection('representatives', dR);
  const { items: orders } = useCollection('orders', dO);
  const { items: pays } = useCollection('payments', []);
  const { items: visits } = useCollection('visits', []);
  const { items: customers } = useCollection('customers', dC);
  const { items: products } = useCollection('products', dP);
  const r = reps.find(x => x.id === id);
  if (!r) return <p className="text-slate-400">Vendedor não encontrado. <Link to="/vendedores" className="text-em-400">Voltar</Link></p>;
  const month = new Date().toISOString().slice(0, 7);
  const mine = orders.filter(o => o.rep === r.name && o.status !== 'Cancelado');
  const monthSales = mine.filter(o => (o.date || month).startsWith(month)).reduce((s, o) => s + (+o.total || 0), 0);
  const owed = mine.reduce((s, o) => s + o.total - paidOf(o), 0);
  const myPays = pays.filter(p => p.rep === r.name), myVis = visits.filter(v => v.rep === r.name && v.status === 'Concluída');
  const conv = myVis.length ? Math.round(myVis.filter(v => v.outcome === 'Pedido Realizado').length / myVis.length * 100) : 0;
  const myCust = customers.filter(c => c.rep === r.name);
  const stock = products.map(p => [p.name, +(p.repStock || {})[r.name] || 0]).filter(x => x[1] > 0);
  const pct = +r.target ? Math.min(100, Math.round(monthSales / r.target * 100)) : 0;
  const kpis = [['Vendas do mês', kz(monthSales)], ['Meta mensal', kz(r.target)], ['Pedidos', mine.length], ['Cobrado (total)', kz(myPays.reduce((s, p) => s + (+p.amount || 0), 0))], ['Por cobrar', kz(owed)], ['Visitas / conversão', `${myVis.length} / ${conv}%`]];
  return (
    <div className="space-y-5">
      <Link to="/vendedores" className="inline-flex items-center gap-1 text-sm text-slate-400 hover:text-white"><ArrowLeft size={16} />Vendedores</Link>
      <div className="flex flex-wrap items-center justify-between gap-3"><div><h1 className="text-2xl font-bold text-white">{r.name}</h1><p className="text-slate-400">{r.phone || '—'}</p></div><Badge>{r.status}</Badge></div>
      <div className="grid grid-cols-2 xl:grid-cols-3 gap-4">{kpis.map(([l, v]) => <div key={l} className="card p-4"><div className="text-xs text-slate-400">{l}</div><div className="text-lg font-bold text-white">{v}</div></div>)}</div>
      <div className="card p-4"><div className="flex justify-between text-sm mb-2"><span>Progresso da meta</span><b>{pct}%</b></div><div className="h-2 bg-navy-800 rounded-full"><div className="h-2 bg-em-500 rounded-full" style={{ width: pct + '%' }} /></div></div>
      <div className="grid lg:grid-cols-2 gap-4">
        <div className="card overflow-x-auto"><h2 className="font-semibold text-white p-4 pb-0">Clientes atribuídos ({myCust.length})</h2><table className="w-full text-sm mt-2"><thead className="text-left text-slate-400"><tr><th className="p-3 font-medium">Cliente</th><th className="p-3 font-medium">Zona</th></tr></thead><tbody>
          {myCust.map(c => <tr key={c.id} className="border-t border-white/5"><td className="p-3"><Link to={'/clientes/' + c.id} className="text-em-400">{c.name}</Link></td><td className="p-3">{c.zone}</td></tr>)}{!myCust.length && <tr><td colSpan={2} className="p-6 text-center text-slate-400">Sem clientes atribuídos.</td></tr>}</tbody></table></div>
        <div className="card overflow-x-auto"><h2 className="font-semibold text-white p-4 pb-0">Stock com o vendedor</h2><table className="w-full text-sm mt-2"><thead className="text-left text-slate-400"><tr><th className="p-3 font-medium">Produto</th><th className="p-3 font-medium">Quantidade</th></tr></thead><tbody>
          {stock.map(([n, q]) => <tr key={n} className="border-t border-white/5"><td className="p-3">{n}</td><td className="p-3">{q}</td></tr>)}{!stock.length && <tr><td colSpan={2} className="p-6 text-center text-slate-400">Sem stock atribuído.</td></tr>}</tbody></table></div></div>
      <div className="card overflow-x-auto"><h2 className="font-semibold text-white p-4 pb-0">Últimos pedidos</h2><table className="w-full text-sm mt-2"><thead className="text-left text-slate-400"><tr>{['Nº', 'Data', 'Cliente', 'Total', 'Pagamento', 'Estado'].map(h => <th key={h} className="p-3 font-medium">{h}</th>)}</tr></thead><tbody>
        {[...mine].sort((a, b) => (b.date || '').localeCompare(a.date || '')).slice(0, 10).map(o => <tr key={o.id} className="border-t border-white/5 whitespace-nowrap"><td className="p-3">{o.number}</td><td className="p-3">{o.date ? dt(o.date) : '—'}</td><td className="p-3">{o.customer}</td><td className="p-3">{kz(o.total)}</td><td className="p-3"><Badge>{o.payment}</Badge></td><td className="p-3"><Badge>{o.status}</Badge></td></tr>)}
        {!mine.length && <tr><td colSpan={6} className="p-8 text-center text-slate-400">Sem pedidos.</td></tr>}</tbody></table></div>
    </div>
  );
}
