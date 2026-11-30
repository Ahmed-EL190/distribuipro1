import { Link } from 'react-router-dom';
import { AreaChart, Area, XAxis, YAxis, Tooltip, ResponsiveContainer } from 'recharts';
import { TrendingUp, Wallet, ShoppingCart, MapPin } from 'lucide-react';
import { useAuth } from '../auth/AuthContext';
import { useCollection } from '../lib/useCollection';
import { orders as dO, products as dP, customers as dC, reps as dR, week } from '../data/demo';
import { kz } from '../lib/format';
import { Badge } from '../components/ui';
export default function Dashboard() {
  const { user } = useAuth();
  const { items: orders } = useCollection('orders', dO);
  const { items: products } = useCollection('products', dP);
  const { items: customers } = useCollection('customers', dC);
  const { items: reps } = useCollection('representatives', dR);
  const today = orders.reduce((s, o) => s + (+o.total || 0), 0);
  const paid = orders.filter(o => o.payment === 'Pago').reduce((s, o) => s + (+o.total || 0), 0);
  const target = reps.reduce((s, r) => s + (+r.target || 0) / 30, 0) || 1;
  const pct = Math.min(100, Math.round(today / target * 100));
  const low = products.filter(p => +p.stock <= +p.minStock);
  const debtors = customers.filter(c => +c.balance > 0).sort((a, b) => b.balance - a.balance);
  const kpis = [['Vendas de Hoje', kz(today), TrendingUp], ['Cobranças de Hoje', kz(paid), Wallet], ['Pedidos', orders.length, ShoppingCart], ['Clientes Activos', customers.filter(c => c.active !== false).length, MapPin]];
  return (
    <div className="space-y-6">
      <div><h1 className="text-2xl font-bold text-white">Bom dia, {user.name} 👋</h1><p className="text-slate-400">Aqui está o resumo da operação de hoje.</p></div>
      <div className="flex flex-wrap gap-2">{[['/pedidos', 'Novo Pedido'], ['/clientes', 'Novo Cliente'], ['/produtos', 'Novo Produto']].map(([to, l]) => <Link key={to} to={to} className="btn2">{l}</Link>)}</div>
      <div className="grid grid-cols-2 xl:grid-cols-4 gap-4">{kpis.map(([l, v, I]) => <div key={l} className="card p-4 flex gap-3 items-center"><div className="p-2.5 rounded-lg bg-em-500/15 text-em-400"><I size={22} /></div><div><div className="text-xs text-slate-400">{l}</div><div className="text-lg font-bold text-white">{v}</div></div></div>)}</div>
      <div className="grid lg:grid-cols-3 gap-4">
        <div className="card p-4 lg:col-span-2"><h2 className="font-semibold text-white mb-3">Desempenho de Vendas</h2>
          <div className="h-64"><ResponsiveContainer><AreaChart data={week}><defs><linearGradient id="g" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#10c97f" stopOpacity=".4" /><stop offset="1" stopColor="#10c97f" stopOpacity="0" /></linearGradient></defs>
            <XAxis dataKey="d" stroke="#64748b" /><YAxis stroke="#64748b" unit="K" /><Tooltip contentStyle={{ background: '#0f2339', border: 0 }} /><Area dataKey="v" stroke="#2ee59d" fill="url(#g)" strokeWidth={2} /></AreaChart></ResponsiveContainer></div></div>
        <div className="card p-4"><h2 className="font-semibold text-white mb-3">Meta de Vendas</h2><div className="text-4xl font-extrabold text-em-400">{pct}%</div>
          <div className="h-2 bg-navy-800 rounded-full my-3"><div className="h-2 bg-em-500 rounded-full" style={{ width: pct + '%' }} /></div><div className="text-sm text-slate-400">{kz(today)} de {kz(target)}</div><div className="text-sm mt-2 text-amber-300">Falta atingir {kz(Math.max(0, target - today))}</div></div>
      </div>
      <div className="grid lg:grid-cols-2 gap-4">
        <div className="card p-4"><h2 className="font-semibold text-white mb-3">Últimos Pedidos</h2>{orders.slice(0, 5).map(o => <div key={o.id} className="flex justify-between items-center py-2 border-t border-white/5 text-sm"><span>{o.number} · {o.customer}</span><span className="flex gap-2 items-center">{kz(o.total)}<Badge>{o.payment}</Badge></span></div>)}</div>
        <div className="card p-4"><h2 className="font-semibold text-white mb-3">Alertas</h2>
          {low.map(p => <div key={p.id} className="py-2 border-t border-white/5 text-sm">Stock baixo: {p.name} ({p.stock} un.)</div>)}
          {debtors.map(c => <div key={c.id} className="py-2 border-t border-white/5 text-sm">Dívida: {c.name} — {kz(c.balance)}</div>)}</div>
      </div>
    </div>
  );
}
