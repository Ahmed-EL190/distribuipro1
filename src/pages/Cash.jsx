import { useState } from 'react';
import { useAuth } from '../auth/AuthContext';
import { useCollection } from '../lib/useCollection';
import { kz, dt } from '../lib/format';
import { nextNumber } from '../lib/counters';
import { Badge } from '../components/ui';

const TYPES = { Recebimento: 1, Pagamento: -1, 'Depósito bancário': -1, Transferência: -1 };
const CATS = ['Vendas', 'Combustível', 'Salários', 'Fornecedores', 'Despesas gerais', 'Banco', 'Outro'];
const hm = d => new Date(d).toLocaleTimeString('pt-AO', { hour: '2-digit', minute: '2-digit' });

export default function Cash() {
  const { user } = useAuth();
  const { items: regs, add: addReg, update: updReg } = useCollection('cashRegisters', []);
  const { items: txs, add: addTx } = useCollection('cashTransactions', []);
  const { items: pays } = useCollection('payments', []);
  const [err, setErr] = useState('');
  const reg = regs.find(r => r.status === 'Aberta');
  const myTx = reg ? txs.filter(t => t.registerId === reg.id) : [];
  // Cash payments registered in Cobranças since opening (reversals are negative, so they net out).
  const cashPays = reg ? pays.filter(p => p.method === 'Dinheiro' && p.date >= reg.openedAt).reduce((s, p) => s + (+p.amount || 0), 0) : 0;
  const inflow = myTx.filter(t => TYPES[t.type] > 0).reduce((s, t) => s + t.amount, 0) + cashPays;
  const outflow = myTx.filter(t => TYPES[t.type] < 0).reduce((s, t) => s + t.amount, 0);
  const expected = reg ? (+reg.openingBalance || 0) + inflow - outflow : 0;

  const open = async e => { e.preventDefault(); const f = Object.fromEntries(new FormData(e.target)); await addReg({ date: new Date().toISOString().slice(0, 10), openedAt: new Date().toISOString(), openingBalance: +f.opening || 0, user: user.name, status: 'Aberta' }); };
  const tx = async e => {
    e.preventDefault(); setErr('');
    const f = Object.fromEntries(new FormData(e.target)), amount = +f.amount;
    if (!(amount > 0)) return setErr('Indique um valor maior que zero.');
    if (TYPES[f.type] < 0 && amount > expected) return setErr('Saldo de caixa insuficiente: ' + kz(expected) + ' disponíveis.');
    await addTx({ number: 'CX-' + String(await nextNumber('cash')).padStart(5, '0'), registerId: reg.id, date: new Date().toISOString(), type: f.type, amount, method: 'Dinheiro', category: f.category, user: user.name, notes: f.notes });
    e.target.reset();
  };
  const close = async e => {
    e.preventDefault(); const f = Object.fromEntries(new FormData(e.target)), actual = +f.actual;
    if (!(actual >= 0) || f.actual === '') return setErr('Indique o valor contado.');
    if (!confirm('Fechar a caixa? Esta acção não pode ser desfeita.')) return;
    await updReg(reg.id, { status: 'Fechada', closedAt: new Date().toISOString(), inflow, outflow, expected, actual, difference: actual - expected, closeNotes: f.notes });
  };
  return (
    <div className="space-y-5">
      <div><h1 className="text-2xl font-bold text-white">Caixa</h1><p className="text-slate-400">Abertura, movimentos em dinheiro e reconciliação diária</p></div>
      {!reg ? <form onSubmit={open} className="card p-5 max-w-sm space-y-3"><h2 className="font-semibold text-white">Abrir caixa</h2><label className="block text-sm">Saldo inicial (Kz)<input name="opening" type="number" min="0" required className="inp mt-1" /></label><button className="btn w-full justify-center">Abrir caixa</button></form> : <>
        <div className="grid grid-cols-2 xl:grid-cols-4 gap-4">{[['Saldo inicial', kz(reg.openingBalance)], ['Entradas', kz(inflow)], ['Saídas', kz(outflow)], ['Saldo esperado', kz(expected)]].map(([l, v]) => <div key={l} className="card p-4"><div className="text-xs text-slate-400">{l}</div><div className="text-xl font-bold text-white">{v}</div></div>)}</div>
        <p className="text-xs text-slate-400">As entradas incluem {kz(cashPays)} de cobranças em dinheiro registadas em Cobranças.</p>
        <div className="grid lg:grid-cols-2 gap-4">
          <form onSubmit={tx} className="card p-5 space-y-3"><h2 className="font-semibold text-white">Novo movimento</h2>
            <div className="grid grid-cols-2 gap-3"><label className="text-sm">Tipo<select name="type" className="inp mt-1">{Object.keys(TYPES).map(t => <option key={t}>{t}</option>)}</select></label><label className="text-sm">Valor (Kz)<input name="amount" type="number" min="1" required className="inp mt-1" /></label>
              <label className="text-sm">Categoria<select name="category" className="inp mt-1">{CATS.map(c => <option key={c}>{c}</option>)}</select></label><label className="text-sm">Notas<input name="notes" className="inp mt-1" /></label></div>
            {err && <p className="text-sm text-red-400">{err}</p>}<button className="btn w-full justify-center">Registar movimento</button></form>
          <form onSubmit={close} className="card p-5 space-y-3"><h2 className="font-semibold text-white">Fechar caixa</h2>
            <label className="block text-sm">Dinheiro contado (Kz)<input name="actual" type="number" min="0" className="inp mt-1" /></label><label className="block text-sm">Notas<input name="notes" className="inp mt-1" /></label>
            <button className="btn2 w-full justify-center">Fechar e reconciliar</button></form></div></>}
      <div className="card overflow-x-auto"><h2 className="font-semibold text-white p-4 pb-0">Movimentos</h2><table className="w-full text-sm mt-2"><thead className="text-left text-slate-400"><tr>{['Nº', 'Data', 'Tipo', 'Valor', 'Categoria', 'Utilizador', 'Notas'].map(h => <th key={h} className="p-3 font-medium">{h}</th>)}</tr></thead><tbody>
        {[...txs].reverse().map(t => <tr key={t.id} className="border-t border-white/5 whitespace-nowrap"><td className="p-3">{t.number}</td><td className="p-3">{dt(t.date)} {hm(t.date)}</td><td className="p-3">{t.type}</td><td className={'p-3 ' + (TYPES[t.type] > 0 ? 'text-em-400' : 'text-red-300')}>{TYPES[t.type] > 0 ? '+' : '−'}{kz(t.amount)}</td><td className="p-3">{t.category}</td><td className="p-3">{t.user}</td><td className="p-3">{t.notes}</td></tr>)}
        {!txs.length && <tr><td colSpan={7} className="p-8 text-center text-slate-400">Sem movimentos de caixa.</td></tr>}</tbody></table></div>
      <div className="card overflow-x-auto"><h2 className="font-semibold text-white p-4 pb-0">Histórico de caixas</h2><table className="w-full text-sm mt-2"><thead className="text-left text-slate-400"><tr>{['Data', 'Inicial', 'Entradas', 'Saídas', 'Esperado', 'Contado', 'Diferença', 'Responsável', 'Estado'].map(h => <th key={h} className="p-3 font-medium">{h}</th>)}</tr></thead><tbody>
        {[...regs].reverse().map(r => <tr key={r.id} className="border-t border-white/5 whitespace-nowrap"><td className="p-3">{dt(r.date)}</td><td className="p-3">{kz(r.openingBalance)}</td><td className="p-3">{r.status === 'Fechada' ? kz(r.inflow) : '—'}</td><td className="p-3">{r.status === 'Fechada' ? kz(r.outflow) : '—'}</td><td className="p-3">{r.status === 'Fechada' ? kz(r.expected) : '—'}</td><td className="p-3">{r.status === 'Fechada' ? kz(r.actual) : '—'}</td><td className={'p-3 ' + (r.difference ? 'text-amber-300' : '')}>{r.status === 'Fechada' ? kz(r.difference) : '—'}</td><td className="p-3">{r.user}</td><td className="p-3"><Badge>{r.status === 'Aberta' ? 'Activo' : 'Inactivo'}</Badge></td></tr>)}
        {!regs.length && <tr><td colSpan={9} className="p-8 text-center text-slate-400">Ainda sem caixas.</td></tr>}</tbody></table></div>
    </div>
  );
}
