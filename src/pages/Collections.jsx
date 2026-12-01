import { useState } from 'react';
import { doc, collection, runTransaction, serverTimestamp } from 'firebase/firestore';
import { X } from 'lucide-react';
import { db } from '../firebase';
import { useAuth } from '../auth/AuthContext';
import { useCollection } from '../lib/useCollection';
import { orders as dO } from '../data/demo';
import { kz, dt } from '../lib/format';
import { Badge } from '../components/ui';
import { useSettings } from '../lib/useSettings';
import { nextNumber } from '../lib/counters';
import { logAudit } from '../lib/audit';

const METHODS = ['Dinheiro', 'Transferência Bancária', 'Multicaixa', 'POS', 'Outro'];
export const paidOf = o => +(o.paid ?? (o.payment === 'Pago' ? o.total : 0)) || 0;
const statusOf = (paid, total) => paid >= total ? 'Pago' : paid > 0 ? 'Parcialmente Pago' : 'Por Pagar';
const dueOf = (o, terms = 30) => o.date ? new Date(new Date(o.date).getTime() + terms * 864e5) : null;

export default function Collections() {
  const { user } = useAuth();
  const { settings } = useSettings();
  const terms = +settings.paymentTermsDays || 30;
  const { items: orders, update: updOrder } = useCollection('orders', dO);
  const { items: pays, add: addPay, update: updPay } = useCollection('payments', []);
  const [tab, setTab] = useState('Dívidas'), [target, setTarget] = useState(null), [err, setErr] = useState('');
  const canReverse = ['ADMIN', 'GERENTE', 'FINANCEIRO'].includes(user.role);
  const now = new Date(), month = now.toISOString().slice(0, 7), today = now.toISOString().slice(0, 10);
  const valid = pays; // a reversed payment and its negative reversal entry cancel each other out
  const sum = f => valid.filter(f).reduce((s, p) => s + (+p.amount || 0), 0);
  const open = orders.filter(o => o.status !== 'Cancelado' && o.total - paidOf(o) > 0);
  const debt = open.reduce((s, o) => s + o.total - paidOf(o), 0);
  const overdue = open.filter(o => dueOf(o, terms) && dueOf(o, terms) < now).reduce((s, o) => s + o.total - paidOf(o), 0);
  const byRep = Object.entries(valid.filter(p => (p.date || '').startsWith(month)).reduce((m, p) => ({ ...m, [p.rep]: (m[p.rep] || 0) + (+p.amount || 0) }), {}));

  const num = async () => 'PAG-' + String(await nextNumber('payments')).padStart(5, '0');
  // Records a payment (or a reversal, with negative amount) and updates the order balance atomically.
  const post = async (order, payment, original) => {
    if (db && !navigator.onLine) throw new Error('Sem internet: a cobrança precisa de ligação. Registe-a quando a rede voltar.');
    const apply = (o, o0) => { const paid = Math.max(0, paidOf(o) + payment.amount); return { paid, payment: statusOf(paid, o.total) }; };
    if (db) {
      await runTransaction(db, async tx => {
        const oref = doc(db, 'orders', order.id), os = await tx.get(oref), o = { id: os.id, ...os.data() };
        if (payment.amount > 0 && payment.amount > o.total - paidOf(o)) throw new Error('O valor excede a dívida em aberto (' + kz(o.total - paidOf(o)) + ').');
        tx.update(oref, apply(o));
        tx.set(doc(collection(db, 'payments')), { ...payment, createdAt: serverTimestamp() });
        if (original) tx.update(doc(db, 'payments', original.id), { status: 'Estornado', reversedBy: user.name });
      });
    } else {
      if (payment.amount > 0 && payment.amount > order.total - paidOf(order)) throw new Error('O valor excede a dívida em aberto (' + kz(order.total - paidOf(order)) + ').');
      await updOrder(order.id, apply(order)); await addPay(payment);
      if (original) await updPay(original.id, { status: 'Estornado', reversedBy: user.name });
    }
    logAudit(user, payment.type === 'Estorno' ? 'Estorno' : 'Pagamento', 'payments', '', `${payment.number} ${kz(payment.amount)} — ${payment.orderNumber}`);
  };
  const submit = async e => {
    e.preventDefault(); setErr('');
    const f = Object.fromEntries(new FormData(e.target)), amount = +f.amount, rest = target.total - paidOf(target);
    if (!(amount > 0)) return setErr('Indique um valor maior que zero.');
    try {
      await post(target, { number: await num(), date: new Date().toISOString(), customer: target.customer, orderId: target.id, orderNumber: target.number, amount, method: f.method, type: amount >= rest ? 'Pagamento total' : 'Pagamento parcial', rep: user.name, repUid: user.uid, reference: f.reference, notes: f.notes, status: 'Válido' });
      setTarget(null);
    } catch (x) { setErr(x.message); }
  };
  const reverse = async p => {
    const reason = prompt('Motivo do estorno de ' + p.number + ':'); if (!reason) return;
    const order = orders.find(o => o.id === p.orderId);
    try { await post(order, { number: (await num()) + 'E', date: new Date().toISOString(), customer: p.customer, orderId: p.orderId, orderNumber: p.orderNumber, amount: -p.amount, method: p.method, type: 'Estorno', reversalOf: p.number, rep: user.name, repUid: user.uid, notes: reason, status: 'Válido' }, p); }
    catch (x) { alert(x.message); }
  };

  const kpis = [['Cobrado hoje', kz(sum(p => (p.date || '').startsWith(today)))], ['Cobrado este mês', kz(sum(p => (p.date || '').startsWith(month)))], ['Dívida pendente', kz(debt)], ['Dívida vencida', kz(overdue)]];
  return (
    <div className="space-y-5">
      <div><h1 className="text-2xl font-bold text-white">Cobranças</h1><p className="text-slate-400">Pagamentos, dívidas em aberto e estornos rastreáveis</p></div>
      <div className="grid grid-cols-2 xl:grid-cols-4 gap-4">{kpis.map(([l, v]) => <div key={l} className="card p-4"><div className="text-xs text-slate-400">{l}</div><div className="text-xl font-bold text-white">{v}</div></div>)}</div>
      <div className="flex gap-2">{['Dívidas', 'Pagamentos', 'Por vendedor'].map(t => <button key={t} onClick={() => setTab(t)} className={tab === t ? 'btn' : 'btn2'}>{t}</button>)}</div>

      {tab === 'Dívidas' && <div className="card overflow-x-auto"><table className="w-full text-sm"><thead className="text-left text-slate-400"><tr>{['Pedido', 'Cliente', 'Original', 'Pago', 'Saldo', 'Vencimento', ''].map(h => <th key={h} className="p-3 font-medium">{h}</th>)}</tr></thead><tbody>
        {open.map(o => { const d = dueOf(o, terms), late = d && d < now; return <tr key={o.id} className="border-t border-white/5 whitespace-nowrap"><td className="p-3">{o.number}</td><td className="p-3">{o.customer}</td><td className="p-3">{kz(o.total)}</td><td className="p-3">{kz(paidOf(o))}</td><td className="p-3 font-semibold text-white">{kz(o.total - paidOf(o))}</td><td className={'p-3 ' + (late ? 'text-red-300' : '')}>{d ? dt(d) + (late ? ' (vencida)' : '') : '—'}</td><td className="p-3 text-right"><button className="btn py-1.5" onClick={() => { setErr(''); setTarget(o); }}>Registar pagamento</button></td></tr>; })}
        {!open.length && <tr><td colSpan={7} className="p-8 text-center text-slate-400">Sem dívidas em aberto.</td></tr>}</tbody></table></div>}

      {tab === 'Pagamentos' && <div className="card overflow-x-auto"><table className="w-full text-sm"><thead className="text-left text-slate-400"><tr>{['Nº', 'Data', 'Cliente', 'Pedido', 'Valor', 'Método', 'Tipo', 'Vendedor', 'Estado', ''].map(h => <th key={h} className="p-3 font-medium">{h}</th>)}</tr></thead><tbody>
        {[...pays].sort((a, b) => (b.date || '').localeCompare(a.date || '')).map(p => <tr key={p.id} className="border-t border-white/5 whitespace-nowrap"><td className="p-3">{p.number}</td><td className="p-3">{dt(p.date)}</td><td className="p-3">{p.customer}</td><td className="p-3">{p.orderNumber}</td><td className={'p-3 ' + (p.amount < 0 ? 'text-red-300' : '')}>{kz(p.amount)}</td><td className="p-3">{p.method}</td><td className="p-3">{p.type}{p.reversalOf ? ' de ' + p.reversalOf : ''}</td><td className="p-3">{p.rep}</td><td className="p-3"><Badge>{p.status === 'Estornado' ? 'Cancelado' : 'Pago'}</Badge></td>
          <td className="p-3">{canReverse && p.status === 'Válido' && p.type !== 'Estorno' && <button className="text-red-300 text-xs underline" onClick={() => reverse(p)}>Estornar</button>}</td></tr>)}
        {!pays.length && <tr><td colSpan={10} className="p-8 text-center text-slate-400">Ainda sem pagamentos. Registe o primeiro na aba Dívidas.</td></tr>}</tbody></table></div>}

      {tab === 'Por vendedor' && <div className="card p-4">{byRep.map(([r, v]) => <div key={r} className="flex justify-between py-2 border-t border-white/5 text-sm first:border-0"><span>{r}</span><b>{kz(v)}</b></div>)}{!byRep.length && <p className="text-sm text-slate-400">Sem cobranças este mês.</p>}</div>}

      {target && <div className="fixed inset-0 z-50 bg-black/60 grid place-items-center p-4" onClick={() => setTarget(null)}>
        <form onClick={e => e.stopPropagation()} onSubmit={submit} className="card w-full max-w-md p-6 space-y-3">
          <div className="flex justify-between"><div><h2 className="font-bold text-white">Registar pagamento</h2><div className="text-sm text-slate-400">{target.number} · {target.customer} · em aberto {kz(target.total - paidOf(target))}</div></div><button type="button" aria-label="Fechar" onClick={() => setTarget(null)}><X size={18} /></button></div>
          <label className="block text-sm">Valor (Kz)<input name="amount" type="number" min="1" max={target.total - paidOf(target)} defaultValue={target.total - paidOf(target)} required className="inp mt-1" /></label>
          <label className="block text-sm">Método<select name="method" className="inp mt-1">{settings.paymentMethods.map(m => <option key={m}>{m}</option>)}</select></label>
          <label className="block text-sm">Referência<input name="reference" className="inp mt-1" /></label>
          <label className="block text-sm">Notas<input name="notes" className="inp mt-1" /></label>
          {err && <p className="text-sm text-red-400">{err}</p>}
          <button className="btn w-full justify-center">Confirmar pagamento</button></form></div>}
    </div>
  );
}
