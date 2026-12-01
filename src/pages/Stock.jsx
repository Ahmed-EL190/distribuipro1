import { useState } from 'react';
import { doc, collection, runTransaction, serverTimestamp } from 'firebase/firestore';
import { Plus, X } from 'lucide-react';
import { db } from '../firebase';
import { useAuth } from '../auth/AuthContext';
import { useCollection } from '../lib/useCollection';
import { products as dP, reps as dR } from '../data/demo';
import { kz, dt } from '../lib/format';
import { useSettings } from '../lib/useSettings';
import { nextNumber } from '../lib/counters';

const TYPES = ['Entrada', 'Saída', 'Transferência', 'Ajuste', 'Devolução', 'Produto Danificado', 'Produto Expirado'];
const MAIN = 'Armazém Principal';

// Pure calculation: returns the new product fields, or throws a readable error.
export function applyMovement(p, type, qty, rep, allowNegative) {
  const stock = +p.stock || 0, repStock = { ...(p.repStock || {}) };
  let next = stock, from = MAIN, to = '—';
  if (type === 'Entrada') { next = stock + qty; to = MAIN; from = 'Fornecedor'; }
  else if (['Saída', 'Produto Danificado', 'Produto Expirado'].includes(type)) { next = stock - qty; to = type === 'Saída' ? 'Cliente' : 'Perda'; }
  else if (type === 'Ajuste') { next = qty; to = MAIN; from = 'Contagem'; }
  else if (type === 'Transferência') { if (!rep) throw new Error('Escolha o vendedor de destino.'); next = stock - qty; repStock[rep] = (+repStock[rep] || 0) + qty; to = 'Vendedor: ' + rep; }
  else if (type === 'Devolução') {
    if (!rep) throw new Error('Escolha o vendedor que devolve.');
    if ((+repStock[rep] || 0) < qty) throw new Error(`${rep} só tem ${+repStock[rep] || 0} un. deste produto.`);
    repStock[rep] -= qty; next = stock + qty; from = 'Vendedor: ' + rep; to = MAIN;
  }
  else if (type === 'Venda Vendedor') {
    if (!rep) throw new Error('Pedido sem vendedor.');
    const have = +repStock[rep] || 0;
    if (have < qty && !allowNegative) throw new Error(`${rep} só tem ${have} un. de ${p.name}.`);
    repStock[rep] = have - qty; from = 'Vendedor: ' + rep; to = 'Cliente';
  }
  else if (type === 'Cancelamento Vendedor') { repStock[rep] = (+repStock[rep] || 0) + qty; from = 'Cliente'; to = 'Vendedor: ' + rep; }
  if (next < 0 && !allowNegative) throw new Error(`Stock insuficiente: existem ${stock} un. em ${MAIN}.`);
  return { patch: { stock: next, repStock }, from, to, delta: next - stock };
}

export default function Stock() {
  const { user } = useAuth();
  const { settings } = useSettings();
  const { items: products, update } = useCollection('products', dP);
  const { items: reps } = useCollection('representatives', dR);
  const { items: moves, add: addMove } = useCollection('stockMovements', []);
  const [open, setOpen] = useState(false), [err, setErr] = useState(''), [allowNeg, setAllowNeg] = useState(false), [tab, setTab] = useState('Todos'), [type, setType] = useState('Entrada');

  const value = products.reduce((s, p) => s + (+p.stock || 0) * (+p.cost || 0), 0);
  const low = products.filter(p => +p.stock > 0 && +p.stock <= +p.minStock);
  const out = products.filter(p => +p.stock <= 0);

  const submit = async e => {
    e.preventDefault(); setErr('');
    const f = Object.fromEntries(new FormData(e.target));
    const qty = +f.qty;
    if (!(qty >= 0) || (qty === 0 && f.type !== 'Ajuste')) return setErr('Indique uma quantidade válida.');
    const num = 'MOV-' + String(await nextNumber('movements')).padStart(5, '0');
    try {
      const build = (p) => {
        const r = applyMovement(p, f.type, qty, f.rep, (allowNeg && user.role === 'ADMIN') || settings.allowNegativeStock);
        return { r, rec: { number: num, date: new Date().toISOString(), productId: p.id, product: p.name, quantity: r.delta === 0 && f.type === 'Ajuste' ? 0 : Math.abs(f.type === 'Transferência' || f.type === 'Devolução' ? qty : r.delta), type: f.type, origin: r.from, destination: r.to, user: user.name, reason: f.reason, notes: f.notes } };
      };
      if (db) {
        await runTransaction(db, async tx => {
          const ref = doc(db, 'products', f.productId), snap = await tx.get(ref);
          const { r, rec } = build({ id: snap.id, ...snap.data() });
          tx.update(ref, r.patch);
          tx.set(doc(collection(db, 'stockMovements')), { ...rec, createdAt: serverTimestamp() });
        });
      } else {
        const p = products.find(x => x.id === f.productId), { r, rec } = build(p);
        await update(p.id, r.patch); await addMove(rec);
      }
      setOpen(false);
    } catch (x) { setErr(x.message); }
  };

  const kpis = [['Produtos', products.length], ['Valor em stock', kz(value)], ['Abaixo do mínimo', low.length], ['Sem stock', out.length]];
  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3"><div><h1 className="text-2xl font-bold text-white">Stock</h1><p className="text-slate-400">Armazém, stock dos vendedores e movimentos</p></div>
        <button className="btn" onClick={() => { setErr(''); setOpen(true); }}><Plus size={16} />Novo movimento</button></div>
      <div className="grid grid-cols-2 xl:grid-cols-4 gap-4">{kpis.map(([l, v]) => <div key={l} className="card p-4"><div className="text-xs text-slate-400">{l}</div><div className="text-xl font-bold text-white">{v}</div></div>)}</div>
      <div className="flex gap-2">{['Todos', 'Baixo', 'Sem stock'].map(t => <button key={t} onClick={() => setTab(t)} className={tab === t ? 'btn' : 'btn2'}>{t}</button>)}</div>
      <div className="card overflow-x-auto"><table className="w-full text-sm"><thead className="text-left text-slate-400"><tr>{['Produto', 'Armazém Principal', 'Com vendedores', 'Mínimo', 'Valor'].map(h => <th key={h} className="p-3 font-medium">{h}</th>)}</tr></thead><tbody>
        {products.filter(p => tab === 'Todos' || (tab === 'Baixo' ? +p.stock > 0 && +p.stock <= +p.minStock : +p.stock <= 0)).map(p => {
          const withReps = Object.values(p.repStock || {}).reduce((a, b) => a + (+b || 0), 0);
          return <tr key={p.id} className="border-t border-white/5"><td className="p-3">{p.name}</td><td className={'p-3 ' + (+p.stock <= +p.minStock ? 'text-amber-300' : '')}>{p.stock}</td><td className="p-3">{withReps}</td><td className="p-3">{p.minStock}</td><td className="p-3">{kz((+p.stock + withReps) * (+p.cost || 0))}</td></tr>;
        })}</tbody></table></div>
      <div className="card overflow-x-auto"><h2 className="font-semibold text-white p-4 pb-0">Histórico de movimentos</h2><table className="w-full text-sm mt-2"><thead className="text-left text-slate-400"><tr>{['Nº', 'Data', 'Produto', 'Qtd.', 'Tipo', 'Origem', 'Destino', 'Utilizador', 'Motivo'].map(h => <th key={h} className="p-3 font-medium">{h}</th>)}</tr></thead><tbody>
        {[...moves].sort((a, b) => (b.date || '').localeCompare(a.date || '')).map(m => <tr key={m.id} className="border-t border-white/5 whitespace-nowrap"><td className="p-3">{m.number}</td><td className="p-3">{dt(m.date)}</td><td className="p-3">{m.product}</td><td className="p-3">{m.quantity}</td><td className="p-3">{m.type}</td><td className="p-3">{m.origin}</td><td className="p-3">{m.destination}</td><td className="p-3">{m.user}</td><td className="p-3">{m.reason}</td></tr>)}
        {!moves.length && <tr><td colSpan={9} className="p-8 text-center text-slate-400">Ainda sem movimentos. Registe a primeira entrada de stock.</td></tr>}</tbody></table></div>
      {open && <div className="fixed inset-0 z-50 bg-black/60 grid place-items-center p-4" onClick={() => setOpen(false)}>
        <form onClick={e => e.stopPropagation()} onSubmit={submit} className="card w-full max-w-md p-6 space-y-3 max-h-[90vh] overflow-y-auto">
          <div className="flex justify-between"><h2 className="font-bold text-white">Novo movimento</h2><button type="button" aria-label="Fechar" onClick={() => setOpen(false)}><X size={18} /></button></div>
          <label className="block text-sm">Tipo<select name="type" value={type} onChange={e => setType(e.target.value)} className="inp mt-1">{TYPES.map(t => <option key={t}>{t}</option>)}</select></label>
          <label className="block text-sm">Produto<select name="productId" required className="inp mt-1">{products.map(p => <option key={p.id} value={p.id}>{p.name} ({p.stock} un.)</option>)}</select></label>
          <label className="block text-sm">{type === 'Ajuste' ? 'Quantidade contada' : 'Quantidade'}<input name="qty" type="number" min="0" required className="inp mt-1" /></label>
          {['Transferência', 'Devolução'].includes(type) && <label className="block text-sm">Vendedor<select name="rep" className="inp mt-1">{reps.map(r => <option key={r.id}>{r.name}</option>)}</select></label>}
          <label className="block text-sm">Motivo<input name="reason" required className="inp mt-1" placeholder="Ex.: compra ao fornecedor" /></label>
          <label className="block text-sm">Notas<input name="notes" className="inp mt-1" /></label>
          {user.role === 'ADMIN' && <label className="flex gap-2 text-xs text-slate-400"><input type="checkbox" checked={allowNeg} onChange={e => setAllowNeg(e.target.checked)} />Permitir stock negativo neste movimento</label>}
          {err && <p className="text-sm text-red-400">{err}</p>}
          <button className="btn w-full justify-center">Registar movimento</button></form></div>}
    </div>
  );
}
