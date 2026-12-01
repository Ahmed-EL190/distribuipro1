import { useState } from 'react';
import { doc, collection, runTransaction, serverTimestamp, arrayUnion } from 'firebase/firestore';
import { Plus, X, Trash2, Printer, MessageCircle } from 'lucide-react';
import { db } from '../firebase';
import { useAuth } from '../auth/AuthContext';
import { useCollection } from '../lib/useCollection';
import { useSettings } from '../lib/useSettings';
import { nextNumber, safeNumber } from '../lib/counters';
import { printReceipt, whatsappUrl } from '../lib/receipt';
import { logAudit } from '../lib/audit';
import BarcodeScanner from '../components/BarcodeScanner';
import { orders as dO, products as dP, customers as dC, reps as dR } from '../data/demo';
import { kz, dt } from '../lib/format';
import { Badge } from '../components/ui';
import { applyMovement } from './Stock';
import { paidOf } from './Collections';

const STATUS = ['Novo', 'Confirmado', 'Em Preparação', 'Pronto para Entrega', 'Em Trânsito', 'Entregue', 'Cancelado'];
const PAY = ['Pago', 'Parcialmente Pago', 'Por Pagar'];
const METHODS = ['Dinheiro', 'Transferência Bancária', 'Multicaixa', 'POS', 'Outro'];
export const calc = (items, discountPct) => {
  const subtotal = items.reduce((s, i) => s + (+i.qty || 0) * (+i.price || 0), 0);
  const discount = Math.round(subtotal * Math.min(100, Math.max(0, +discountPct || 0)) / 100);
  return { subtotal, discount, total: subtotal - discount };
};

export default function Orders() {
  const { user } = useAuth();
  const { settings } = useSettings();
  const { items: orders, add, update } = useCollection('orders', dO);
  const { items: products, update: updProduct } = useCollection('products', dP);
  const { items: customers } = useCollection('customers', dC);
  const { items: reps } = useCollection('representatives', dR);
  const { add: addMove } = useCollection('stockMovements', []);
  const { add: addPay } = useCollection('payments', []);
  const [q, setQ] = useState(''), [sf, setSf] = useState(''), [form, setForm] = useState(null), [sel, setSel] = useState(null), [err, setErr] = useState(''), [scanOrd, setScanOrd] = useState(false);
  const isRep = user.role === 'VENDEDOR';
  const canDiscount = ['ADMIN', 'GERENTE'].includes(user.role);
  const rows = orders.filter(o => (!sf || o.status === sf) && `${o.number} ${o.customer} ${o.rep}`.toLowerCase().includes(q.toLowerCase()));
  const cur = sel && orders.find(o => o.id === sel);
  const avail = p => form.source === 'rep' ? +(p.repStock || {})[form.rep] || 0 : +p.stock || 0;

  // Stock is taken exactly once (stockDeducted) from the chosen source, and given back once on cancellation.
  const changeStatus = async (o, status) => {
    setErr('');
    const lines = o.items || [];
    const deduct = !o.stockDeducted && !['Novo', 'Cancelado'].includes(status) && lines.length > 0;
    const restore = o.stockDeducted && status === 'Cancelado';
    const entry = { status, by: user.name, at: new Date().toISOString() };
    const useRep = o.stockSource === 'rep';
    try {
      const nums = [];
      if (deduct || restore) for (let i = 0; i < lines.length; i++) nums.push('MOV-' + String(await nextNumber('movements')).padStart(5, '0'));
      const plan = getP => lines.map((i, n) => {
        const p = getP(i.productId);
        const type = deduct ? (useRep ? 'Venda Vendedor' : 'Saída') : (useRep ? 'Cancelamento Vendedor' : 'Entrada');
        const r = applyMovement(p, type, +i.qty, o.rep, settings.allowNegativeStock);
        return { p, r, rec: { number: nums[n], date: new Date().toISOString(), productId: i.productId, product: i.name, quantity: +i.qty, type: deduct ? 'Saída' : 'Entrada', origin: deduct ? r.from : 'Pedido ' + o.number, destination: deduct ? 'Pedido ' + o.number : r.to, user: user.name, reason: (deduct ? 'Pedido ' : 'Cancelamento ') + o.number } };
      });
      const patch = { status, ...(deduct ? { stockDeducted: true } : {}), ...(restore ? { stockDeducted: false } : {}) };
      if (db) {
        await runTransaction(db, async tx => {
          const snaps = {};
          if (deduct || restore) for (const i of lines) snaps[i.productId] = await tx.get(doc(db, 'products', i.productId));
          const ops = deduct || restore ? plan(id => ({ id, ...snaps[id].data() })) : [];
          ops.forEach(({ p, r, rec }) => { tx.update(doc(db, 'products', p.id), r.patch); tx.set(doc(collection(db, 'stockMovements')), { ...rec, createdAt: serverTimestamp() }); });
          tx.update(doc(db, 'orders', o.id), { ...patch, history: arrayUnion(entry) });
        });
      } else {
        if (deduct || restore) for (const { p, r, rec } of plan(id => products.find(x => x.id === id))) { await updProduct(p.id, r.patch); await addMove(rec); }
        await update(o.id, { ...patch, history: [...(o.history || []), entry] });
      }
      logAudit(user, 'Estado do pedido', 'orders', o.id, `${o.number}: ${o.status} → ${status}`);
    } catch (x) { setErr(x.message); }
  };

  const save = async e => {
    e.preventDefault(); setErr('');
    const f = form, lines = f.items.filter(i => i.productId && +i.qty > 0);
    if (!f.customer || !lines.length) return setErr('Escolha o cliente e pelo menos um produto com quantidade.');
    if (f.source === 'rep' && !f.rep) return setErr('Escolha o vendedor.');
    const cu = customers.find(c => c.name === f.customer), t0 = calc(lines, f.discountPct);
    if (cu && +cu.creditLimit > 0 && f.payment !== 'Pago') {
      const owed = orders.filter(o => o.customer === cu.name && o.status !== 'Cancelado').reduce((s, o) => s + (+o.total || 0) - paidOf(o), 0);
      if (owed + t0.total > +cu.creditLimit) {
        const msg = `Limite de crédito excedido: dívida ${kz(owed)} + este pedido ${kz(t0.total)} > limite ${kz(cu.creditLimit)}.`;
        if (!canDiscount) return setErr(msg);
        if (!confirm(msg + '\n\nContinuar mesmo assim?')) return;
      }
    }
    const paid = f.payment === 'Pago' ? t0.total : f.payment === 'Parcialmente Pago' ? Math.round(+f.paidAmount || 0) : 0;
    if (f.payment === 'Parcialmente Pago' && !(paid > 0 && paid < t0.total)) return setErr('Indique o valor já pago (maior que zero e menor que o total).');
    const t = calc(lines, f.discountPct), num = await safeNumber('orders', 1000);
    const ref = await add({ number: '#PED-' + num, paid, date: new Date().toISOString(), customer: f.customer, rep: f.rep, stockSource: f.source, items: lines.map(i => ({ ...i, qty: +i.qty, price: +i.price })), ...t, discountPct: +f.discountPct || 0, paymentMethod: f.paymentMethod, payment: f.payment, deliveryMethod: f.deliveryMethod, deliveryDate: f.deliveryDate, notes: f.notes, status: 'Novo', stockDeducted: false, history: [{ status: 'Novo', by: user.name, at: new Date().toISOString() }] });
    // The amount paid at the time of the order is also recorded as a payment, so Cobranças and Caixa see it.
    if (paid > 0) {
      const pn = await safeNumber('payments');
      await addPay({ number: 'PAG-' + (typeof pn === 'number' ? String(pn).padStart(5, '0') : pn), date: new Date().toISOString(), customer: f.customer, orderId: ref?.id || '', orderNumber: '#PED-' + num, amount: paid, method: f.paymentMethod, type: paid >= t.total ? 'Pagamento total' : 'Pagamento parcial', rep: user.name, repUid: user.uid, reference: '', notes: 'Registado no pedido', status: 'Válido' });
    }
    setForm(null);
  };
  const setItem = (idx, k, v) => setForm(f => ({ ...f, items: f.items.map((it, n) => n !== idx ? it : k === 'productId' ? { ...it, productId: v, name: products.find(p => p.id === v)?.name, price: products.find(p => p.id === v)?.price || 0 } : { ...it, [k]: v }) }));
  const tot = form ? calc(form.items, form.discountPct) : null;
  const onScan = code => {
    setScanOrd(false);
    const p = products.find(x => String(x.barcode || '') === String(code));
    if (!p) return setErr('Nenhum produto com o código ' + code + '.');
    setForm(f => {
      const i = f.items.findIndex(it => it.productId === p.id);
      if (i >= 0) return { ...f, items: f.items.map((it, n) => n === i ? { ...it, qty: +it.qty + 1 } : it) };
      const line = { productId: p.id, name: p.name, qty: 1, price: p.price || 0 }, empty = f.items.findIndex(it => !it.productId);
      return empty >= 0 ? { ...f, items: f.items.map((it, n) => n === empty ? line : it) } : { ...f, items: [...f.items, line] };
    });
  };

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3"><div><h1 className="text-2xl font-bold text-white">Pedidos</h1><p className="text-slate-400">O stock é descontado quando o gestor confirma o pedido.</p></div>
        <button className="btn" onClick={() => { setErr(''); setForm({ customer: '', rep: isRep ? user.name : reps[0]?.name || '', source: isRep ? 'rep' : 'main', items: [{ productId: '', qty: 1, price: 0 }], discountPct: 0, paymentMethod: settings.paymentMethods[0], payment: 'Por Pagar', paidAmount: '', deliveryMethod: 'Entrega', deliveryDate: '', notes: '' }); }}><Plus size={16} />Novo Pedido</button></div>
      <div className="flex flex-wrap gap-2"><input className="inp max-w-xs" placeholder="Pesquisar…" value={q} onChange={e => setQ(e.target.value)} />
        <select className="inp max-w-xs" value={sf} onChange={e => setSf(e.target.value)}><option value="">Todos os estados</option>{STATUS.map(s => <option key={s}>{s}</option>)}</select></div>
      <div className="card overflow-x-auto"><table className="w-full text-sm"><thead className="text-left text-slate-400"><tr>{['Nº', 'Data', 'Cliente', 'Vendedor', 'Total', 'Pagamento', 'Estado'].map(h => <th key={h} className="p-3 font-medium">{h}</th>)}</tr></thead><tbody>
        {rows.map(o => <tr key={o.id} onClick={() => setSel(o.id)} className="border-t border-white/5 hover:bg-white/[.03] cursor-pointer whitespace-nowrap"><td className="p-3">{o.number}</td><td className="p-3">{o.date ? dt(o.date) : '—'}</td><td className="p-3">{o.customer}</td><td className="p-3">{o.rep}</td><td className="p-3">{kz(o.total)}</td><td className="p-3"><Badge>{o.payment}</Badge></td><td className="p-3"><Badge>{o.status}</Badge></td></tr>)}
        {!rows.length && <tr><td colSpan={7} className="p-8 text-center text-slate-400">Nenhum pedido encontrado.</td></tr>}</tbody></table></div>

      {form && <div className="fixed inset-0 z-50 bg-black/60 grid place-items-center p-4" onClick={() => setForm(null)}>
        <form onClick={e => e.stopPropagation()} onSubmit={save} className="card w-full max-w-2xl p-6 space-y-3 max-h-[92vh] overflow-y-auto">
          <div className="flex justify-between"><h2 className="font-bold text-white">Novo Pedido</h2><button type="button" aria-label="Fechar" onClick={() => setForm(null)}><X size={18} /></button></div>
          <div className="grid sm:grid-cols-2 gap-3">
            <label className="text-sm">Cliente<select className="inp mt-1" value={form.customer} onChange={e => setForm({ ...form, customer: e.target.value })}><option value="">Seleccionar…</option>{customers.filter(c => c.active !== false).map(c => <option key={c.id}>{c.name}</option>)}</select></label>
            <label className="text-sm">Vendedor<select className="inp mt-1" disabled={isRep} value={form.rep} onChange={e => setForm({ ...form, rep: e.target.value })}>{reps.map(r => <option key={r.id}>{r.name}</option>)}</select></label>
            {!isRep && <label className="text-sm sm:col-span-2">Sai do stock de<select className="inp mt-1" value={form.source} onChange={e => setForm({ ...form, source: e.target.value })}><option value="main">Armazém Principal</option><option value="rep">Stock do vendedor ({form.rep || '—'})</option></select></label>}</div>
          <div className="space-y-2">{form.items.map((it, n) => { const p = products.find(x => x.id === it.productId); return (
            <div key={n} className="grid grid-cols-12 gap-2 items-center">
              <select className="inp col-span-6" value={it.productId} onChange={e => setItem(n, 'productId', e.target.value)}><option value="">Produto…</option>{products.filter(p => p.active !== false).map(p => <option key={p.id} value={p.id}>{p.name} ({avail(p)} un.)</option>)}</select>
              <input className="inp col-span-2" type="number" min="1" value={it.qty} onChange={e => setItem(n, 'qty', e.target.value)} aria-label="Quantidade" />
              <input className="inp col-span-3" type="number" min="0" value={it.price} readOnly={!canDiscount} onChange={e => setItem(n, 'price', e.target.value)} aria-label="Preço" />
              <button type="button" aria-label="Remover" className="col-span-1 text-slate-400" onClick={() => setForm({ ...form, items: form.items.filter((_, i) => i !== n) })}><Trash2 size={16} /></button>
              {p && +it.qty > avail(p) && <p className="col-span-12 text-xs text-amber-300">Atenção: só existem {avail(p)} un. disponíveis nesta origem.</p>}</div>); })}
            <button type="button" className="btn2" onClick={() => setForm({ ...form, items: [...form.items, { productId: '', qty: 1, price: 0 }] })}><Plus size={14} />Adicionar produto</button> <button type="button" className="btn2" onClick={() => setScanOrd(true)}>Ler código</button></div>
          <div className="grid sm:grid-cols-3 gap-3">
            <label className="text-sm">Desconto (%)<input className="inp mt-1" type="number" min="0" max="100" disabled={!canDiscount} value={form.discountPct} onChange={e => setForm({ ...form, discountPct: e.target.value })} /></label>
            <label className="text-sm">Método de pagamento<select className="inp mt-1" value={form.paymentMethod} onChange={e => setForm({ ...form, paymentMethod: e.target.value })}>{settings.paymentMethods.map(m => <option key={m}>{m}</option>)}</select></label>
            <label className="text-sm">Pagamento<select className="inp mt-1" value={form.payment} onChange={e => setForm({ ...form, payment: e.target.value })}>{PAY.map(m => <option key={m}>{m}</option>)}</select></label>
            {form.payment === 'Parcialmente Pago' && <label className="text-sm">Valor já pago (Kz)<input className="inp mt-1" type="number" min="1" value={form.paidAmount} onChange={e => setForm({ ...form, paidAmount: e.target.value })} /></label>}
            <label className="text-sm">Entrega<select className="inp mt-1" value={form.deliveryMethod} onChange={e => setForm({ ...form, deliveryMethod: e.target.value })}><option>Entrega</option><option>Levantamento</option></select></label>
            <label className="text-sm">Data de entrega<input className="inp mt-1" type="date" value={form.deliveryDate} onChange={e => setForm({ ...form, deliveryDate: e.target.value })} /></label>
            <label className="text-sm">Notas<input className="inp mt-1" value={form.notes} onChange={e => setForm({ ...form, notes: e.target.value })} /></label></div>
          <div className="text-sm text-right space-y-0.5"><div className="text-slate-400">Subtotal: {kz(tot.subtotal)}</div><div className="text-slate-400">Desconto: −{kz(tot.discount)}</div><div className="text-lg font-bold text-white">Total: {kz(tot.total)}</div></div>
          {err && <p className="text-sm text-red-400">{err}</p>}
          <button className="btn w-full justify-center">Criar pedido</button></form>{scanOrd && <BarcodeScanner onCode={onScan} onClose={() => setScanOrd(false)} />}</div>}

      {cur && <div className="fixed inset-0 z-50 bg-black/60 flex justify-end" onClick={() => setSel(null)}>
        <div onClick={e => e.stopPropagation()} className="card w-full max-w-md h-full overflow-y-auto p-6 space-y-4 rounded-none">
          <div className="flex justify-between"><div><h2 className="font-bold text-white text-lg">{cur.number}</h2><div className="text-sm text-slate-400">{cur.customer} · {cur.rep}</div></div><button aria-label="Fechar" onClick={() => setSel(null)}><X size={18} /></button></div>
          <div className="flex flex-wrap gap-2">
            {!isRep && String(cur.number).includes('OFF-') && <button className="btn2" onClick={async () => { const n = await nextNumber('orders', 1000); await update(cur.id, { number: '#PED-' + n }); logAudit(user, 'Número definitivo', 'orders', cur.id, '#PED-' + n); }}>Atribuir número definitivo</button>}
            <button className="btn2" onClick={() => printReceipt(cur, { name: settings.companyName || 'DistribuiPro', nif: settings.nif, phone: settings.phone, address: settings.address })}><Printer size={16} />Imprimir recibo</button>
            <a className="btn" target="_blank" rel="noreferrer" href={whatsappUrl(cur, customers.find(c => c.name === cur.customer)?.phone, { name: settings.companyName || 'DistribuiPro' })}><MessageCircle size={16} />WhatsApp</a></div>
          <div><div className="text-xs text-slate-400 mb-1">Estado do pedido</div>
            <select className="inp" disabled={isRep} value={cur.status} onChange={e => { if (e.target.value === 'Cancelado' && !confirm('Cancelar este pedido? O stock descontado será devolvido.')) return; changeStatus(cur, e.target.value); }}>{STATUS.map(s => <option key={s}>{s}</option>)}</select>
            {isRep && <p className="text-xs text-slate-400 mt-1">Só o gestor confirma o pedido.</p>}
            {err && <p className="text-sm text-red-400 mt-2">{err}</p>}
            <p className="text-xs text-slate-400 mt-1">{cur.stockDeducted ? 'Stock já descontado' : 'Stock ainda não descontado'} · origem: {cur.stockSource === 'rep' ? 'stock do vendedor' : 'Armazém Principal'}</p></div>
          <div>{(cur.items || []).map((i, n) => <div key={n} className="flex justify-between text-sm py-1.5 border-t border-white/5"><span>{i.qty} × {i.name}</span><span>{kz(i.qty * i.price)}</span></div>)}
            {!(cur.items || []).length && <p className="text-sm text-slate-400">Sem linhas de produtos.</p>}
            <div className="border-t border-white/5 pt-2 text-sm text-right"><div className="text-slate-400">Subtotal {kz(cur.subtotal ?? cur.total)} · Desconto {kz(cur.discount || 0)}</div><div className="font-bold text-white">Total {kz(cur.total)}</div></div></div>
          <div className="text-sm text-slate-300 space-y-1"><div>Pagamento: <Badge>{cur.payment}</Badge> {cur.paymentMethod}</div><div>Entrega: {cur.deliveryMethod || '—'} {cur.deliveryDate && '· ' + dt(cur.deliveryDate)}</div>{cur.notes && <div>Notas: {cur.notes}</div>}</div>
          <div><h3 className="font-semibold text-white mb-2">Histórico</h3>{[...(cur.history || [])].reverse().map((h, n) => <div key={n} className="text-sm py-1.5 border-l-2 border-em-500 pl-3 mb-1"><b>{h.status}</b><div className="text-xs text-slate-400">{h.by} · {dt(h.at)}</div></div>)}</div>
        </div></div>}
    </div>
  );
}
