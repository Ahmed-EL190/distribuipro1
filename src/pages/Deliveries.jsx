import { useState } from 'react';
import { X } from 'lucide-react';
import { useAuth } from '../auth/AuthContext';
import { useCollection } from '../lib/useCollection';
import { orders as dO, customers as dC } from '../data/demo';
import { dt } from '../lib/format';
import { nextNumber } from '../lib/counters';
import { Badge } from '../components/ui';

const STATUS = ['Pendente', 'Em Preparação', 'Pronto', 'Em Trânsito', 'Entregue', 'Entrega Parcial', 'Falhada', 'Cancelada'];
const ORDER_SYNC = { 'Em Preparação': 'Em Preparação', Pronto: 'Pronto para Entrega', 'Em Trânsito': 'Em Trânsito', Entregue: 'Entregue' };

export default function Deliveries() {
  const { user } = useAuth();
  const { items: dels, add, update } = useCollection('deliveries', []);
  const { items: orders, update: updOrder } = useCollection('orders', dO);
  const { items: customers } = useCollection('customers', dC);
  const [sel, setSel] = useState(null), [err, setErr] = useState(''), [sf, setSf] = useState('');
  const cur = sel && dels.find(d => d.id === sel);
  const eligible = orders.filter(o => !['Novo', 'Cancelado', 'Entregue'].includes(o.status) && o.deliveryMethod !== 'Levantamento' && !dels.some(d => d.orderId === o.id));
  const [status, setStatus] = useState(''), [got, setGot] = useState({});

  const create = async o => {
    const c = customers.find(x => x.name === o.customer);
    add({ number: 'ENT-' + String(await nextNumber('deliveries')).padStart(5, '0'), orderId: o.id, orderNumber: o.number, customer: o.customer, address: c ? `${c.zone}${c.address ? ', ' + c.address : ''}` : '', items: o.items || [], scheduledDate: o.deliveryDate || '', driver: '', vehicle: '', status: 'Pendente', notes: '', history: [{ status: 'Pendente', by: user.name, at: new Date().toISOString() }] });
  };
  const open = d => { setSel(d.id); setStatus(d.status); setErr(''); setGot(Object.fromEntries((d.items || []).map((i, n) => [n, d.delivered?.[n] ?? i.qty]))); };
  const save = async e => {
    e.preventDefault(); setErr('');
    const f = Object.fromEntries(new FormData(e.target)), items = cur.items || [];
    const delivered = Object.fromEntries(items.map((i, n) => [n, status === 'Entregue' ? +i.qty : status === 'Entrega Parcial' ? Math.min(+i.qty, Math.max(0, +got[n] || 0)) : 0]));
    const ordered = items.reduce((s, i) => s + +i.qty, 0), recv = Object.values(delivered).reduce((a, b) => a + b, 0);
    if (status === 'Entrega Parcial' && items.length && (recv <= 0 || recv >= ordered)) return setErr('Numa entrega parcial, entregue menos do que o pedido e mais do que zero.');
    if (['Entregue', 'Entrega Parcial'].includes(status) && !f.recipient) return setErr('Indique quem recebeu a mercadoria.');
    const missing = items.map((i, n) => ({ product: i.name, qty: +i.qty - (delivered[n] || 0) })).filter(m => m.qty > 0 && ['Entregue', 'Entrega Parcial'].includes(status));
    const history = status !== cur.status ? [...(cur.history || []), { status, by: user.name, at: new Date().toISOString() }] : cur.history;
    await update(cur.id, { driver: f.driver, vehicle: f.vehicle, scheduledDate: f.scheduledDate, notes: f.notes, recipient: f.recipient || '', status, delivered, missing, history });
    if (status !== cur.status && ORDER_SYNC[status]) { const o = orders.find(x => x.id === cur.orderId); if (o) await updOrder(o.id, { status: ORDER_SYNC[status], history: [...(o.history || []), { status: ORDER_SYNC[status], by: user.name + ' (entrega)', at: new Date().toISOString() }] }); }
    setSel(null);
  };
  const rows = dels.filter(d => !sf || d.status === sf);
  return (
    <div className="space-y-5">
      <div><h1 className="text-2xl font-bold text-white">Entregas</h1><p className="text-slate-400">Prepare, atribua e confirme as entregas dos pedidos</p></div>
      {eligible.length > 0 && <div className="card p-4"><h2 className="font-semibold text-white mb-2">Pedidos por agendar ({eligible.length})</h2>{eligible.map(o => <div key={o.id} className="flex justify-between items-center py-2 border-t border-white/5 text-sm"><span>{o.number} · {o.customer}</span><button className="btn py-1.5" onClick={() => create(o)}>Criar entrega</button></div>)}</div>}
      <select className="inp max-w-xs" value={sf} onChange={e => setSf(e.target.value)}><option value="">Todos os estados</option>{STATUS.map(s => <option key={s}>{s}</option>)}</select>
      <div className="card overflow-x-auto"><table className="w-full text-sm"><thead className="text-left text-slate-400"><tr>{['Nº', 'Pedido', 'Cliente', 'Morada', 'Data', 'Motorista', 'Estado'].map(h => <th key={h} className="p-3 font-medium">{h}</th>)}</tr></thead><tbody>
        {rows.map(d => <tr key={d.id} onClick={() => open(d)} className="border-t border-white/5 cursor-pointer hover:bg-white/[.03] whitespace-nowrap"><td className="p-3">{d.number}</td><td className="p-3">{d.orderNumber}</td><td className="p-3">{d.customer}</td><td className="p-3">{d.address || '—'}</td><td className="p-3">{d.scheduledDate ? dt(d.scheduledDate) : '—'}</td><td className="p-3">{d.driver || '—'}</td><td className="p-3"><Badge>{d.status}</Badge></td></tr>)}
        {!rows.length && <tr><td colSpan={7} className="p-8 text-center text-slate-400">Sem entregas. Confirme um pedido em Pedidos e crie a entrega aqui.</td></tr>}</tbody></table></div>
      {cur && <div className="fixed inset-0 z-50 bg-black/60 grid place-items-center p-4" onClick={() => setSel(null)}>
        <form onClick={e => e.stopPropagation()} onSubmit={save} className="card w-full max-w-lg p-6 space-y-3 max-h-[92vh] overflow-y-auto">
          <div className="flex justify-between"><div><h2 className="font-bold text-white">{cur.number}</h2><div className="text-sm text-slate-400">{cur.customer} · {cur.orderNumber}</div></div><button type="button" aria-label="Fechar" onClick={() => setSel(null)}><X size={18} /></button></div>
          <div className="grid sm:grid-cols-2 gap-3"><label className="text-sm">Motorista<input name="driver" defaultValue={cur.driver} className="inp mt-1" /></label><label className="text-sm">Viatura<input name="vehicle" defaultValue={cur.vehicle} className="inp mt-1" /></label>
            <label className="text-sm">Data agendada<input name="scheduledDate" type="date" defaultValue={cur.scheduledDate} className="inp mt-1" /></label>
            <label className="text-sm">Estado<select value={status} onChange={e => setStatus(e.target.value)} className="inp mt-1">{STATUS.map(s => <option key={s}>{s}</option>)}</select></label></div>
          {status === 'Entrega Parcial' && (cur.items || []).map((i, n) => <label key={n} className="flex justify-between items-center text-sm gap-3"><span>{i.name} (pedido: {i.qty})</span><input type="number" min="0" max={i.qty} value={got[n] ?? i.qty} onChange={e => setGot({ ...got, [n]: e.target.value })} className="inp w-24" /></label>)}
          {['Entregue', 'Entrega Parcial'].includes(status) && <label className="block text-sm">Recebido por (prova de entrega)<input name="recipient" defaultValue={cur.recipient} className="inp mt-1" /></label>}
          <label className="block text-sm">Notas<input name="notes" defaultValue={cur.notes} className="inp mt-1" /></label>
          {(cur.missing || []).length > 0 && <div className="text-sm text-amber-300">Em falta: {cur.missing.map(m => `${m.qty} × ${m.product}`).join(', ')}</div>}
          {err && <p className="text-sm text-red-400">{err}</p>}
          <button className="btn w-full justify-center">Guardar entrega</button></form></div>}
    </div>
  );
}
