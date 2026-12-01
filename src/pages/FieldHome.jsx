import { Link } from 'react-router-dom';
import { MapPin, ShoppingCart, Users, Boxes } from 'lucide-react';
import { useAuth } from '../auth/AuthContext';
import { useCollection } from '../lib/useCollection';
import { orders as dO, products as dP } from '../data/demo';
import { kz } from '../lib/format';
export default function FieldHome() {
  const { user } = useAuth();
  const { items: orders } = useCollection('orders', dO);
  const { items: visits } = useCollection('visits', []);
  const { items: products } = useCollection('products', dP);
  const today = new Date().toISOString().slice(0, 10);
  const { items: pays } = useCollection('payments', []);
  const isToday = d => !d || new Date(d).toDateString() === new Date().toDateString();
  const myOrders = orders.filter(o => (o.repUid === user.uid || o.rep === user.name) && o.status !== 'Cancelado' && isToday(o.date));
  const sales = myOrders.reduce((s, o) => s + (+o.total || 0), 0);
  const collected = pays.filter(p => isToday(p.date)).reduce((s, p) => s + (+p.amount || 0), 0);
  const done = visits.filter(v => v.repUid === user.uid && v.status === 'Concluída' && (v.date || '').startsWith(today)).length;
  const units = products.reduce((s, p) => s + (+(p.repStock || {})[user.name] || 0), 0);
  const tiles = [['/visitas', 'Iniciar Visita', MapPin], ['/pedidos', 'Novo Pedido', ShoppingCart], ['/clientes', 'Ver Clientes', Users], ['/stock', 'Ver Stock', Boxes]];
  return (
    <div className="space-y-5 max-w-xl mx-auto">
      <div><h1 className="text-2xl font-bold text-white">Bom dia, {user.name} 👋</h1><p className="text-slate-400">O seu dia em resumo.</p></div>
      <div className="grid grid-cols-2 gap-3">{[['Vendas', kz(sales)], ['Cobranças', kz(collected)], ['Visitas feitas', done], ['Stock comigo', units + ' un.']].map(([l, v]) => <div key={l} className="card p-4"><div className="text-xs text-slate-400">{l}</div><div className="text-lg font-bold text-white">{v}</div></div>)}</div>
      <div className="grid grid-cols-2 gap-3">{tiles.map(([to, l, I]) => <Link key={to} to={to} className="card p-6 flex flex-col items-center gap-2 text-center hover:border-em-500/50"><I size={28} className="text-em-400" /><span className="font-semibold text-white">{l}</span></Link>)}</div>
    </div>
  );
}
