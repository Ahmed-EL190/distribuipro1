import { useState } from 'react';
import { Link } from 'react-router-dom';
import { BarChart, Bar, XAxis, YAxis, Tooltip, ResponsiveContainer } from 'recharts';
import { TrendingUp, Wallet, ShoppingCart, MapPin, UserRound, Users } from 'lucide-react';
import { useAuth } from '../auth/AuthContext';
import { useCollection } from '../lib/useCollection';
import { useSettings } from '../lib/useSettings';
import { orders as dO, products as dP, customers as dC, reps as dR } from '../data/demo';
import { kz, dt } from '../lib/format';
import { Badge } from '../components/ui';
import { paidOf } from './Collections';

const iso = d => new Date(d.getTime() - d.getTimezoneOffset() * 6e4).toISOString().slice(0, 10);
const ld = s => iso(s ? new Date(s) : new Date()); // records without a date (demo data) count as today
const addD = (s, n) => { const d = new Date(s + 'T12:00:00'); d.setDate(d.getDate() + n); return iso(d); };
const span = (a, b) => Math.round((new Date(b) - new Date(a)) / 864e5) + 1;
const PRESETS = [['hoje', 'Hoje'], ['ontem', 'Ontem'], ['semana', 'Esta semana'], ['mes', 'Este mês'], ['custom', 'Período']];
function rangeOf(p, c) {
  const t = iso(new Date());
  if (p === 'hoje') return [t, t];
  if (p === 'ontem') return [addD(t, -1), addD(t, -1)];
  if (p === 'semana') return [addD(t, -((new Date().getDay() + 6) % 7)), t];
  if (p === 'mes') return [t.slice(0, 8) + '01', t];
  return [c.from || t, c.to || c.from || t];
}
const group = (arr, key, val) => Object.entries(arr.reduce((m, x) => { const k = key(x) || '—'; m[k] = (m[k] || 0) + val(x); return m; }, {})).map(([n, v]) => ({ n, v })).sort((a, b) => b.v - a.v).slice(0, 6);
const Var = ({ cur, prev }) => prev ? <span className={cur >= prev ? 'text-em-400' : 'text-red-300'}>{cur >= prev ? '▲' : '▼'} {Math.abs(Math.round((cur - prev) / prev * 100))}% vs. período anterior</span> : <span className="text-slate-500">sem período anterior</span>;
const Mini = ({ title, data }) => (
  <div className="card p-4"><h3 className="font-semibold text-white mb-2 text-sm">{title}</h3><div className="h-44">{data.length ? <ResponsiveContainer><BarChart data={data}><XAxis dataKey="n" stroke="#64748b" tick={{ fontSize: 10 }} interval={0} /><YAxis stroke="#64748b" tick={{ fontSize: 10 }} /><Tooltip contentStyle={{ background: '#0f2339', border: 0 }} /><Bar dataKey="v" fill="#10c97f" radius={[4, 4, 0, 0]} /></BarChart></ResponsiveContainer> : <p className="text-sm text-slate-500 pt-14 text-center">Sem dados neste período</p>}</div></div>
);
const T = ({ title, cols, rows, empty }) => (
  <div className="card overflow-x-auto"><h3 className="font-semibold text-white p-4 pb-0">{title}</h3><table className="w-full text-sm mt-2"><thead className="text-left text-slate-400"><tr>{cols.map(c => <th key={c} className="p-3 font-medium">{c}</th>)}</tr></thead><tbody>
    {rows.map((r, i) => <tr key={i} className="border-t border-white/5 whitespace-nowrap">{r.map((v, n) => <td key={n} className="p-3">{v}</td>)}</tr>)}
    {!rows.length && <tr><td colSpan={cols.length} className="p-6 text-center text-slate-400">{empty}</td></tr>}</tbody></table></div>
);

export default function Dashboard() {
  const { user } = useAuth();
  const { settings } = useSettings();
  const { items: orders } = useCollection('orders', dO);
  const { items: products } = useCollection('products', dP);
  const { items: customers } = useCollection('customers', dC);
  const { items: reps } = useCollection('representatives', dR);
  const { items: pays } = useCollection('payments', []);
  const { items: visits } = useCollection('visits', []);
  const [preset, setPreset] = useState('hoje'), [custom, setCustom] = useState({ from: '', to: '' });
  const [from, to] = rangeOf(preset, custom), n = span(from, to), pFrom = addD(from, -n), pTo = addD(from, -1);
  const inR = (s, a, b) => { const d = ld(s); return d >= a && d <= b; };
  const sum = (arr, f = x => x.total) => arr.reduce((s, x) => s + (+f(x) || 0), 0);
  const live = orders.filter(o => o.status !== 'Cancelado');
  const cur = live.filter(o => inR(o.date, from, to)), prv = live.filter(o => inR(o.date, pFrom, pTo));
  const sales = sum(cur), prevSales = sum(prv);
  const coll = sum(pays.filter(p => inR(p.date, from, to)), p => p.amount), prevColl = sum(pays.filter(p => inR(p.date, pFrom, pTo)), p => p.amount);
  const vis = visits.filter(v => v.status === 'Concluída' && inR(v.date, from, to));
  const today = iso(new Date()), monthFrom = today.slice(0, 8) + '01';
  const monthSales = sum(live.filter(o => inR(o.date, monthFrom, today)));
  const target = +settings.monthlySalesTarget || sum(reps, r => r.target), pct = target ? Math.min(100, Math.round(monthSales / target * 100)) : 0;
  const cFrom = from === to ? addD(to, -6) : (n > 60 ? addD(to, -59) : from), days = [];
  for (let d = cFrom; d <= to && days.length < 62; d = addD(d, 1)) days.push(d);
  const series = days.map(d => ({ n: d.slice(8) + '/' + d.slice(5, 7), v: sum(live.filter(o => ld(o.date) === d)) }));
  const pById = Object.fromEntries(products.map(p => [p.id, p])), lines = cur.flatMap(o => o.items || []);
  const open = live.filter(o => o.total - paidOf(o) > 0);
  const h = new Date().getHours(), hello = h < 12 ? 'Bom dia' : h < 19 ? 'Boa tarde' : 'Boa noite';
  const kpis = [['Vendas', kz(sales), <Var key="a" cur={sales} prev={prevSales} />, TrendingUp], ['Cobranças', kz(coll), <Var key="b" cur={coll} prev={prevColl} />, Wallet],
    ['Pedidos', cur.length, <Var key="c" cur={cur.length} prev={prv.length} />, ShoppingCart], ['Visitas realizadas', vis.length, '', MapPin],
    ['Vendedores activos', reps.filter(r => r.status !== 'Inactivo').length, '', UserRound], ['Clientes activos', customers.filter(c => c.active !== false).length, '', Users]];
  const byDate = (a, b) => (b.date || '').localeCompare(a.date || '');
  return (
    <div className="space-y-6">
      <div><h1 className="text-2xl font-bold text-white">{hello}, {user.name} 👋</h1><p className="text-slate-400">{new Date().toLocaleDateString('pt-AO', { weekday: 'long', day: '2-digit', month: 'long', year: 'numeric' })}</p></div>
      <div className="flex flex-wrap gap-2">{PRESETS.map(([k, l]) => <button key={k} onClick={() => setPreset(k)} className={preset === k ? 'btn py-1.5' : 'btn2 py-1.5'}>{l}</button>)}
        {preset === 'custom' && <><input type="date" aria-label="De" className="inp w-auto" value={custom.from} onChange={e => setCustom({ ...custom, from: e.target.value })} /><input type="date" aria-label="Até" className="inp w-auto" value={custom.to} onChange={e => setCustom({ ...custom, to: e.target.value })} /></>}</div>
      <div className="flex flex-wrap gap-2">{[['/pedidos', 'Novo Pedido'], ['/clientes', 'Novo Cliente'], ['/visitas', 'Registar Visita'], ['/cobrancas', 'Registar Cobrança'], ['/stock', 'Transferir Stock']].map(([to2, l]) => <Link key={to2} to={to2} className="btn2">{l}</Link>)}</div>
      <div className="grid grid-cols-2 xl:grid-cols-3 gap-4">{kpis.map(([l, v, d, I]) => <div key={l} className="card p-4 flex gap-3 items-center"><div className="p-2.5 rounded-lg bg-em-500/15 text-em-400"><I size={22} /></div><div className="min-w-0"><div className="text-xs text-slate-400">{l}</div><div className="text-lg font-bold text-white">{v}</div><div className="text-xs">{d}</div></div></div>)}</div>
      <div className="grid lg:grid-cols-3 gap-4">
        <div className="card p-4 lg:col-span-2"><h2 className="font-semibold text-white mb-3">Desempenho de vendas <span className="text-xs text-slate-400 font-normal">por dia</span></h2><div className="h-64"><ResponsiveContainer><BarChart data={series}><XAxis dataKey="n" stroke="#64748b" tick={{ fontSize: 11 }} /><YAxis stroke="#64748b" /><Tooltip contentStyle={{ background: '#0f2339', border: 0 }} /><Bar dataKey="v" fill="#10c97f" radius={[4, 4, 0, 0]} /></BarChart></ResponsiveContainer></div></div>
        <div className="card p-4"><h2 className="font-semibold text-white mb-3">Meta do mês</h2><div className="text-4xl font-extrabold text-em-400">{pct}%</div><div className="h-2 bg-navy-800 rounded-full my-3"><div className="h-2 bg-em-500 rounded-full" style={{ width: pct + '%' }} /></div>
          <div className="text-sm text-slate-400">{kz(monthSales)} de {kz(target)}</div><div className="text-sm mt-2 text-amber-300">Falta atingir {kz(Math.max(0, target - monthSales))}</div>{!+settings.monthlySalesTarget && <p className="text-xs text-slate-500 mt-2">Defina a meta em Definições.</p>}</div></div>
      <div className="grid md:grid-cols-3 gap-4"><Mini title="Vendas por vendedor" data={group(cur, o => o.rep, o => o.total)} /><Mini title="Vendas por produto" data={group(lines, i => i.name, i => i.qty * i.price)} /><Mini title="Vendas por categoria" data={group(lines, i => pById[i.productId]?.category, i => i.qty * i.price)} /></div>
      <div className="grid lg:grid-cols-2 gap-4">
        <T title="Desempenho dos vendedores" cols={['Vendedor', 'Pedidos', 'Vendas', 'Estado']} rows={reps.map(r => [r.name, cur.filter(o => o.rep === r.name).length, kz(sum(cur.filter(o => o.rep === r.name))), <Badge key="s">{r.status}</Badge>])} empty="Sem vendedores." />
        <T title="Últimos pedidos" cols={['Nº', 'Cliente', 'Valor', 'Pagamento']} rows={[...orders].sort(byDate).slice(0, 5).map(o => [o.number, o.customer, kz(o.total), <Badge key="p">{o.payment}</Badge>])} empty="Sem pedidos." />
        <T title="Últimas cobranças" cols={['Nº', 'Cliente', 'Valor', 'Data']} rows={[...pays].sort(byDate).slice(0, 5).map(p => [p.number, p.customer, kz(p.amount), dt(p.date)])} empty="Sem cobranças." />
        <T title="Clientes com dívidas pendentes" cols={['Cliente', 'Em dívida']} rows={group(open, o => o.customer, o => o.total - paidOf(o)).map(x => [x.n, kz(x.v)])} empty="Sem dívidas." />
        <T title="Produtos com stock baixo" cols={['Produto', 'Stock', 'Mínimo']} rows={products.filter(p => +p.stock <= +p.minStock).slice(0, 6).map(p => [p.name, p.stock, p.minStock])} empty="Stock em ordem." /></div>
    </div>
  );
}
