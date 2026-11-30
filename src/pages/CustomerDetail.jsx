import { useState } from 'react';
import { useParams, Link } from 'react-router-dom';
import { ArrowLeft, MapPin } from 'lucide-react';
import { useCollection } from '../lib/useCollection';
import { customers as dC, orders as dO } from '../data/demo';
import { kz, dt } from '../lib/format';
import { Badge } from '../components/ui';
import { paidOf } from './Collections';

const TABS = ['Resumo', 'Pedidos', 'Pagamentos', 'Dívidas', 'Visitas', 'Produtos Comprados', 'Histórico'];
const Tbl = ({ cols, rows, empty }) => (
  <div className="card overflow-x-auto"><table className="w-full text-sm"><thead className="text-left text-slate-400"><tr>{cols.map(c => <th key={c} className="p-3 font-medium">{c}</th>)}</tr></thead><tbody>
    {rows.map((r, i) => <tr key={i} className="border-t border-white/5 whitespace-nowrap">{r.map((v, n) => <td key={n} className="p-3">{v}</td>)}</tr>)}
    {!rows.length && <tr><td colSpan={cols.length} className="p-8 text-center text-slate-400">{empty}</td></tr>}</tbody></table></div>
);

export default function CustomerDetail() {
  const { id } = useParams();
  const { items: customers } = useCollection('customers', dC);
  const { items: orders } = useCollection('orders', dO);
  const { items: pays } = useCollection('payments', []);
  const { items: visits } = useCollection('visits', []);
  const [tab, setTab] = useState('Resumo');
  const c = customers.find(x => x.id === id);
  if (!c) return <p className="text-slate-400">Cliente não encontrado. <Link to="/clientes" className="text-em-400">Voltar à lista</Link></p>;

  const ord = orders.filter(o => o.customer === c.name && o.status !== 'Cancelado');
  const myPays = pays.filter(p => p.customer === c.name);
  const myVis = visits.filter(v => v.customerId === c.id || v.customer === c.name);
  const bought = ord.reduce((s, o) => s + (+o.total || 0), 0), paid = ord.reduce((s, o) => s + paidOf(o), 0), owed = bought - paid;
  const last = ord.map(o => o.date).filter(Boolean).sort().pop();
  const used = c.creditLimit ? Math.round(owed / c.creditLimit * 100) : 0;
  const lines = ord.flatMap(o => o.items || []);
  const prods = Object.entries(lines.reduce((m, i) => ({ ...m, [i.name]: { q: (m[i.name]?.q || 0) + +i.qty, v: (m[i.name]?.v || 0) + i.qty * i.price } }), {}));
  const mapUrl = c.lat && c.lng ? `https://www.google.com/maps/search/?api=1&query=${c.lat},${c.lng}` : `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent([c.name, c.zone, 'Luanda'].filter(Boolean).join(', '))}`;
  const history = [
    ...ord.map(o => ({ d: o.date, t: `Pedido ${o.number} — ${kz(o.total)} (${o.status})` })),
    ...myPays.map(p => ({ d: p.date, t: `${p.type} ${p.number} — ${kz(p.amount)}` })),
    ...myVis.map(v => ({ d: v.date, t: `Visita de ${v.rep}: ${v.outcome || 'em curso'}` })),
  ].sort((a, b) => (b.d || '').localeCompare(a.d || ''));
  const kpis = [['Total comprado', kz(bought)], ['Total pago', kz(paid)], ['Saldo em dívida', kz(owed)], ['Última compra', last ? dt(last) : '—'], ['Valor médio por pedido', kz(ord.length ? bought / ord.length : 0)], ['Limite de crédito', kz(c.creditLimit)]];

  return (
    <div className="space-y-5">
      <Link to="/clientes" className="inline-flex items-center gap-1 text-sm text-slate-400 hover:text-white"><ArrowLeft size={16} />Clientes</Link>
      <div className="flex flex-wrap items-start justify-between gap-3"><div><h1 className="text-2xl font-bold text-white">{c.name}</h1><p className="text-slate-400">{c.type} · {c.zone} · {c.phone}</p><p className="text-sm text-slate-400">Vendedor: {c.rep || '—'}</p></div>
        <div className="flex gap-2 items-center"><Badge>{c.active === false ? 'Inactivo' : 'Activo'}</Badge><a className="btn2" target="_blank" rel="noreferrer" href={mapUrl}><MapPin size={16} />Ver no mapa</a></div></div>
      <div className="flex flex-wrap gap-2">{TABS.map(t => <button key={t} onClick={() => setTab(t)} className={tab === t ? 'btn py-1.5' : 'btn2 py-1.5'}>{t}</button>)}</div>

      {tab === 'Resumo' && <><div className="grid grid-cols-2 xl:grid-cols-3 gap-4">{kpis.map(([l, v]) => <div key={l} className="card p-4"><div className="text-xs text-slate-400">{l}</div><div className="text-lg font-bold text-white">{v}</div></div>)}</div>
        {c.creditLimit > 0 && <div className="card p-4"><div className="flex justify-between text-sm mb-2"><span>Crédito utilizado</span><b className={used > 100 ? 'text-red-300' : 'text-white'}>{used}%</b></div><div className="h-2 bg-navy-800 rounded-full"><div className={'h-2 rounded-full ' + (used > 100 ? 'bg-red-500' : 'bg-em-500')} style={{ width: Math.min(100, used) + '%' }} /></div>{used > 100 && <p className="text-xs text-red-300 mt-2">O cliente ultrapassou o limite de crédito.</p>}</div>}</>}
      {tab === 'Pedidos' && <Tbl cols={['Nº', 'Data', 'Total', 'Pagamento', 'Estado']} rows={ord.map(o => [o.number, o.date ? dt(o.date) : '—', kz(o.total), <Badge key="p">{o.payment}</Badge>, <Badge key="s">{o.status}</Badge>])} empty="Sem pedidos." />}
      {tab === 'Pagamentos' && <Tbl cols={['Nº', 'Data', 'Pedido', 'Valor', 'Método']} rows={myPays.map(p => [p.number, dt(p.date), p.orderNumber, kz(p.amount), p.method])} empty="Sem pagamentos registados." />}
      {tab === 'Dívidas' && <Tbl cols={['Pedido', 'Original', 'Pago', 'Saldo']} rows={ord.filter(o => o.total - paidOf(o) > 0).map(o => [o.number, kz(o.total), kz(paidOf(o)), kz(o.total - paidOf(o))])} empty="Sem dívidas em aberto." />}
      {tab === 'Visitas' && <Tbl cols={['Data', 'Vendedor', 'Resultado', 'Valor', 'Notas']} rows={myVis.map(v => [dt(v.date), v.rep, v.outcome || 'Em curso', v.orderAmount ? kz(v.orderAmount) : '—', v.notes])} empty="Sem visitas registadas." />}
      {tab === 'Produtos Comprados' && <Tbl cols={['Produto', 'Quantidade', 'Valor']} rows={prods.map(([n, v]) => [n, v.q, kz(v.v)])} empty="Sem produtos comprados (só pedidos novos têm linhas de produtos)." />}
      {tab === 'Histórico' && <div className="card p-4">{history.map((h, i) => <div key={i} className="text-sm py-2 border-l-2 border-em-500 pl-3 mb-1"><div className="text-white">{h.t}</div><div className="text-xs text-slate-400">{h.d ? dt(h.d) : '—'}</div></div>)}{!history.length && <p className="text-slate-400 text-sm">Sem actividade.</p>}</div>}
    </div>
  );
}
