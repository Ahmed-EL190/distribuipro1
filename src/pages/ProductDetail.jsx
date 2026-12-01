import { useParams, Link } from 'react-router-dom';
import { ArrowLeft, Package } from 'lucide-react';
import { useCollection } from '../lib/useCollection';
import { products as dP, orders as dO } from '../data/demo';
import { kz, dt } from '../lib/format';

export default function ProductDetail() {
  const { id } = useParams();
  const { items: products } = useCollection('products', dP);
  const { items: imgs } = useCollection('productImages', []);
  const { items: moves } = useCollection('stockMovements', []);
  const { items: orders } = useCollection('orders', dO);
  const p = products.find(x => x.id === id);
  if (!p) return <p className="text-slate-400">Produto não encontrado. <Link to="/produtos" className="text-em-400">Voltar</Link></p>;
  const img = (imgs.find(x => x.id === id) || {}).image || p.image;
  const withReps = Object.entries(p.repStock || {}).filter(([, q]) => +q > 0);
  const repUnits = withReps.reduce((s, [, q]) => s + +q, 0);
  const cutoff = Date.now() - 30 * 864e5;
  const lines = orders.filter(o => o.status !== 'Cancelado').flatMap(o => (o.items || []).filter(i => i.productId === id).map(i => ({ ...i, date: o.date })));
  const sold = lines.reduce((s, i) => s + +i.qty, 0), revenue = lines.reduce((s, i) => s + i.qty * i.price, 0);
  const sold30 = lines.filter(i => !i.date || new Date(i.date).getTime() >= cutoff).reduce((s, i) => s + +i.qty, 0);
  const margin = (+p.price || 0) - (+p.cost || 0), pct = p.price ? Math.round(margin / p.price * 100) : 0;
  const mine = moves.filter(m => m.productId === id).sort((a, b) => (b.date || '').localeCompare(a.date || ''));
  const kpis = [['Stock no armazém', p.stock], ['Com vendedores', repUnits], ['Valor em stock (custo)', kz(((+p.stock || 0) + repUnits) * (+p.cost || 0))], ['Margem por unidade', margin ? `${kz(margin)} (${pct}%)` : '—'], ['Vendido (30 dias)', sold30], ['Receita total', kz(revenue)]];
  return (
    <div className="space-y-5">
      <Link to="/produtos" className="inline-flex items-center gap-1 text-sm text-slate-400 hover:text-white"><ArrowLeft size={16} />Produtos</Link>
      <div className="flex gap-4 items-center"><div className="w-24 h-24 rounded-xl bg-white grid place-items-center overflow-hidden shrink-0">{img ? <img src={img} alt={p.name} className="w-full h-full object-contain" /> : <Package size={36} className="text-slate-300" />}</div>
        <div><h1 className="text-2xl font-bold text-white">{p.name}</h1><p className="text-slate-400">{p.category} · {p.code || '—'}{p.barcode ? ' · ' + p.barcode : ''}</p><p className="text-sm text-slate-300">Preço {kz(p.price)} · Custo {kz(p.cost)}</p></div></div>
      <div className="grid grid-cols-2 xl:grid-cols-3 gap-4">{kpis.map(([l, v]) => <div key={l} className="card p-4"><div className="text-xs text-slate-400">{l}</div><div className="text-lg font-bold text-white">{v}</div></div>)}</div>
      <div className="grid lg:grid-cols-2 gap-4">
        <div className="card overflow-x-auto"><h2 className="font-semibold text-white p-4 pb-0">Stock com vendedores</h2><table className="w-full text-sm mt-2"><thead className="text-left text-slate-400"><tr><th className="p-3 font-medium">Vendedor</th><th className="p-3 font-medium">Quantidade</th></tr></thead><tbody>
          {withReps.map(([n, q]) => <tr key={n} className="border-t border-white/5"><td className="p-3">{n}</td><td className="p-3">{q}</td></tr>)}{!withReps.length && <tr><td colSpan={2} className="p-6 text-center text-slate-400">Nenhum vendedor tem este produto.</td></tr>}</tbody></table></div>
        <div className="card p-4"><h2 className="font-semibold text-white mb-2">Vendas</h2><div className="text-sm text-slate-300">Unidades vendidas: <b className="text-white">{sold}</b></div><div className="text-sm text-slate-300">Receita: <b className="text-white">{kz(revenue)}</b></div></div></div>
      <div className="card overflow-x-auto"><h2 className="font-semibold text-white p-4 pb-0">Histórico de movimentos</h2><table className="w-full text-sm mt-2"><thead className="text-left text-slate-400"><tr>{['Nº', 'Data', 'Tipo', 'Qtd.', 'Origem', 'Destino', 'Utilizador'].map(h => <th key={h} className="p-3 font-medium">{h}</th>)}</tr></thead><tbody>
        {mine.slice(0, 40).map(m => <tr key={m.id} className="border-t border-white/5 whitespace-nowrap"><td className="p-3">{m.number}</td><td className="p-3">{dt(m.date)}</td><td className="p-3">{m.type}</td><td className="p-3">{m.quantity}</td><td className="p-3">{m.origin}</td><td className="p-3">{m.destination}</td><td className="p-3">{m.user}</td></tr>)}
        {!mine.length && <tr><td colSpan={7} className="p-8 text-center text-slate-400">Sem movimentos.</td></tr>}</tbody></table></div>
    </div>
  );
}
