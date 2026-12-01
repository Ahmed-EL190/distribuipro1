import { useState } from 'react';
import { Printer, MessageCircle } from 'lucide-react';
import { useCollection } from '../lib/useCollection';
import { useSettings } from '../lib/useSettings';
import { orders as dO, customers as dC, reps as dR } from '../data/demo';
import { kz, dt } from '../lib/format';
import { Badge } from '../components/ui';
import { paidOf } from './Collections';
import { printReceipt, whatsappUrl } from '../lib/receipt';

const iso = s => (s ? new Date(s) : new Date()).toISOString().slice(0, 10);
export default function Sales() {
  const { settings } = useSettings();
  const { items: orders } = useCollection('orders', dO);
  const { items: customers } = useCollection('customers', dC);
  const { items: reps } = useCollection('representatives', dR);
  const [f, setF] = useState({ from: '', to: '', customer: '', rep: '', pay: '', status: '', q: '' });
  // A sale is an order that has been confirmed (not new, not cancelled).
  const sales = orders.filter(o => !['Novo', 'Cancelado'].includes(o.status)
    && (!f.from || iso(o.date) >= f.from) && (!f.to || iso(o.date) <= f.to)
    && (!f.customer || o.customer === f.customer) && (!f.rep || o.rep === f.rep) && (!f.pay || o.payment === f.pay) && (!f.status || o.status === f.status)
    && `${o.number} ${o.customer}`.toLowerCase().includes(f.q.toLowerCase()));
  const total = sales.reduce((s, o) => s + (+o.total || 0), 0), got = sales.reduce((s, o) => s + paidOf(o), 0);
  const co = { name: settings.companyName || 'DistribuiPro', nif: settings.nif, phone: settings.phone, address: settings.address };
  const set = k => e => setF({ ...f, [k]: e.target.value });
  const kpis = [['Total vendido', kz(total)], ['Recebido', kz(got)], ['Por receber', kz(total - got)], ['Nº de vendas', sales.length]];
  return (
    <div className="space-y-5">
      <div><h1 className="text-2xl font-bold text-white">Vendas</h1><p className="text-slate-400">Pedidos confirmados e respectivos pagamentos</p></div>
      <div className="grid grid-cols-2 xl:grid-cols-4 gap-4">{kpis.map(([l, v]) => <div key={l} className="card p-4"><div className="text-xs text-slate-400">{l}</div><div className="text-xl font-bold text-white">{v}</div></div>)}</div>
      <div className="grid sm:grid-cols-2 xl:grid-cols-4 gap-3">
        <input className="inp" placeholder="Pesquisar…" value={f.q} onChange={set('q')} />
        <input type="date" aria-label="De" className="inp" value={f.from} onChange={set('from')} /><input type="date" aria-label="Até" className="inp" value={f.to} onChange={set('to')} />
        <select className="inp" value={f.customer} onChange={set('customer')}><option value="">Todos os clientes</option>{customers.map(c => <option key={c.id}>{c.name}</option>)}</select>
        <select className="inp" value={f.rep} onChange={set('rep')}><option value="">Todos os vendedores</option>{reps.map(r => <option key={r.id}>{r.name}</option>)}</select>
        <select className="inp" value={f.pay} onChange={set('pay')}><option value="">Todos os pagamentos</option>{['Pago', 'Parcialmente Pago', 'Por Pagar'].map(s => <option key={s}>{s}</option>)}</select>
        <select className="inp" value={f.status} onChange={set('status')}><option value="">Todos os estados</option>{['Confirmado', 'Em Preparação', 'Pronto para Entrega', 'Em Trânsito', 'Entregue'].map(s => <option key={s}>{s}</option>)}</select></div>
      <div className="card overflow-x-auto"><table className="w-full text-sm"><thead className="text-left text-slate-400"><tr>{['Nº', 'Data', 'Cliente', 'Vendedor', 'Total', 'Pago', 'Saldo', 'Pagamento', 'Estado', 'Recibo'].map(h => <th key={h} className="p-3 font-medium">{h}</th>)}</tr></thead><tbody>
        {sales.map(o => <tr key={o.id} className="border-t border-white/5 whitespace-nowrap"><td className="p-3">{o.number}</td><td className="p-3">{o.date ? dt(o.date) : '—'}</td><td className="p-3">{o.customer}</td><td className="p-3">{o.rep}</td><td className="p-3">{kz(o.total)}</td><td className="p-3">{kz(paidOf(o))}</td><td className="p-3">{kz(o.total - paidOf(o))}</td><td className="p-3"><Badge>{o.payment}</Badge></td><td className="p-3"><Badge>{o.status}</Badge></td>
          <td className="p-3 space-x-3"><button aria-label="Imprimir" className="text-slate-300 hover:text-em-400" onClick={() => printReceipt(o, co)}><Printer size={16} /></button><a aria-label="WhatsApp" className="inline-block text-slate-300 hover:text-em-400" target="_blank" rel="noreferrer" href={whatsappUrl(o, customers.find(c => c.name === o.customer)?.phone, co)}><MessageCircle size={16} /></a></td></tr>)}
        {!sales.length && <tr><td colSpan={10} className="p-8 text-center text-slate-400">Nenhuma venda encontrada.</td></tr>}</tbody></table></div>
    </div>
  );
}
