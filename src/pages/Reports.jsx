import { useState, useMemo } from 'react';
import { BarChart, Bar, XAxis, YAxis, Tooltip, ResponsiveContainer } from 'recharts';
import { Download, Printer } from 'lucide-react';
import { useCollection } from '../lib/useCollection';
import { orders as dO, products as dP, customers as dC, reps as dR } from '../data/demo';
import { kz, dt } from '../lib/format';
import { paidOf } from './Collections';
import { useSettings } from '../lib/useSettings';

const day = d => (d || '').slice(0, 10);
const group = (arr, key, make, add) => { const m = new Map(); arr.forEach(x => { const k = key(x) || '—'; m.set(k, add(m.get(k) || make(), x)); }); return [...m.entries()]; };
const pct = (a, b) => b ? Math.round(a / b * 100) : 0;

export default function Reports() {
  const { items: orders } = useCollection('orders', dO);
  const { items: pays } = useCollection('payments', []);
  const { items: products } = useCollection('products', dP);
  const { items: moves } = useCollection('stockMovements', []);
  const { items: visits } = useCollection('visits', []);
  const { items: dels } = useCollection('deliveries', []);
  const { items: regs } = useCollection('cashRegisters', []);
  const { items: customers } = useCollection('customers', dC);
  const { items: reps } = useCollection('representatives', dR);
  const { settings } = useSettings();
  const terms = +settings.paymentTermsDays || 30, comm = +settings.commissionPct || 0;
  const [key, setKey] = useState('vendas');
  const [f, setF] = useState({ from: '', to: '', rep: '', customer: '' });
  const inR = d => (!f.from || !d || day(d) >= f.from) && (!f.to || !d || day(d) <= f.to);
  const okRep = x => !f.rep || x.rep === f.rep, okCus = x => !f.customer || x.customer === f.customer;

  const R = useMemo(() => {
    const now = new Date();
    const ord = orders.filter(o => o.status !== 'Cancelado' && inR(o.date) && okRep(o) && okCus(o));
    const pay = pays.filter(p => inR(p.date) && okRep(p) && okCus(p));
    const vis = visits.filter(v => v.status === 'Concluída' && inR(v.date) && okRep(v) && okCus(v));
    const pById = Object.fromEntries(products.map(p => [p.id, p]));
    const lines = ord.flatMap(o => (o.items || []).map(i => ({ ...i, rev: i.qty * i.price, cost: i.qty * (+pById[i.productId]?.cost || 0), cat: pById[i.productId]?.category })));
    const sumT = a => a.reduce((s, o) => s + (+o.total || 0), 0);
    const open = ord.filter(o => o.total - paidOf(o) > 0);
    const due = o => o.date && new Date(new Date(o.date).getTime() + terms * 864e5) < now;
    const dim = (arr, k, label) => { const g = group(arr, k, () => ({ n: 0, t: 0 }), (a, o) => ({ n: a.n + 1, t: a.t + (+o.total || 0) })); return { cols: [[label], ['Pedidos'], ['Total', 'kz']], rows: g.map(([k, v]) => [k, v.n, v.t]), chart: 2 }; };
    const L = (cols, rows, kpis, chart) => ({ cols, rows, kpis, chart });
    const kpiO = [['Total vendido', kz(sumT(ord))], ['Pedidos', ord.length], ['Ticket médio', kz(ord.length ? sumT(ord) / ord.length : 0)]];
    const debtRows = a => a.map(o => [o.number, o.customer, o.rep, o.total, paidOf(o), o.total - paidOf(o), o.date ? dt(new Date(new Date(o.date).getTime() + terms * 864e5)) : '—']);
    const debtCols = [['Pedido'], ['Cliente'], ['Vendedor'], ['Original', 'kz'], ['Pago', 'kz'], ['Saldo', 'kz'], ['Vencimento']];
    const prodAgg = (k) => group(lines, k, () => ({ q: 0, r: 0, c: 0 }), (a, i) => ({ q: a.q + +i.qty, r: a.r + i.rev, c: a.c + i.cost }));
    const stockV = products.map(p => { const w = Object.values(p.repStock || {}).reduce((a, b) => a + (+b || 0), 0); return [p.name, p.category, +p.stock || 0, w, ((+p.stock || 0) + w) * (+p.cost || 0)]; });
    return {
      vendas: { t: 'Relatório de vendas', ...L([['Nº'], ['Data'], ['Cliente'], ['Vendedor'], ['Total', 'kz'], ['Pagamento'], ['Estado']], ord.map(o => [o.number, o.date ? dt(o.date) : '—', o.customer, o.rep, o.total, o.payment, o.status]), kpiO) },
      vend_rep: { t: 'Vendas por vendedor', ...dim(ord, o => o.rep, 'Vendedor'), kpis: kpiO },
      vend_cli: { t: 'Vendas por cliente', ...dim(ord, o => o.customer, 'Cliente'), kpis: kpiO },
      vend_prod: { t: 'Vendas por produto', ...L([['Produto'], ['Quantidade'], ['Receita', 'kz']], prodAgg(i => i.name).map(([k, v]) => [k, v.q, v.r]), [['Receita', kz(lines.reduce((s, i) => s + i.rev, 0))], ['Unidades', lines.reduce((s, i) => s + +i.qty, 0)]], 2) },
      vend_cat: { t: 'Vendas por categoria', ...L([['Categoria'], ['Quantidade'], ['Receita', 'kz']], prodAgg(i => i.cat).map(([k, v]) => [k, v.q, v.r]), [['Receita', kz(lines.reduce((s, i) => s + i.rev, 0))]], 2) },
      cobr: { t: 'Cobranças', ...L([['Nº'], ['Data'], ['Cliente'], ['Pedido'], ['Valor', 'kz'], ['Método'], ['Vendedor']], pay.map(p => [p.number, dt(p.date), p.customer, p.orderNumber, p.amount, p.method, p.rep]), [['Total cobrado', kz(pay.reduce((s, p) => s + p.amount, 0))], ['Pagamentos', pay.length]]) },
      dividas: { t: 'Dívidas em aberto', ...L(debtCols, debtRows(open), [['Dívida total', kz(open.reduce((s, o) => s + o.total - paidOf(o), 0))], ['Pedidos em aberto', open.length]]) },
      vencidas: { t: 'Dívidas vencidas', ...L(debtCols, debtRows(open.filter(due)), [['Dívida vencida', kz(open.filter(due).reduce((s, o) => s + o.total - paidOf(o), 0))], ['Pedidos', open.filter(due).length]]) },
      inv: { t: 'Inventário', ...L([['Produto'], ['Categoria'], ['Armazém'], ['Com vendedores'], ['Mínimo']], products.map(p => [p.name, p.category, +p.stock || 0, Object.values(p.repStock || {}).reduce((a, b) => a + (+b || 0), 0), +p.minStock || 0]), [['Produtos', products.length], ['Abaixo do mínimo', products.filter(p => +p.stock <= +p.minStock).length]]) },
      mov: { t: 'Movimentos de stock', ...L([['Nº'], ['Data'], ['Produto'], ['Qtd.'], ['Tipo'], ['Origem'], ['Destino'], ['Utilizador']], moves.filter(m => inR(m.date)).map(m => [m.number, dt(m.date), m.product, m.quantity, m.type, m.origin, m.destination, m.user]), [['Movimentos', moves.filter(m => inR(m.date)).length]]) },
      val: { t: 'Valorização de stock', ...L([['Produto'], ['Categoria'], ['Armazém'], ['Com vendedores'], ['Valor (custo)', 'kz']], stockV, [['Valor total', kz(stockV.reduce((s, r) => s + r[4], 0))]], 4) },
      vis: { t: 'Visitas', ...L([['Data'], ['Vendedor'], ['Cliente'], ['Resultado'], ['Valor', 'kz']], vis.map(v => [dt(v.date), v.rep, v.customer, v.outcome, v.orderAmount || 0]), [['Visitas', vis.length]]) },
      conv: { t: 'Conversão de visitas', ...L([['Vendedor'], ['Visitas'], ['Com pedido'], ['Conversão %']], group(vis, v => v.rep, () => ({ n: 0, p: 0 }), (a, v) => ({ n: a.n + 1, p: a.p + (v.outcome === 'Pedido Realizado' ? 1 : 0) })).map(([k, v]) => [k, v.n, v.p, pct(v.p, v.n)]), [['Conversão global', pct(vis.filter(v => v.outcome === 'Pedido Realizado').length, vis.length) + '%']], 3) },
      perf: { t: 'Desempenho dos vendedores', ...L([['Vendedor'], ['Vendas', 'kz'], ['Pedidos'], ['Visitas'], ['Cobrado', 'kz']], reps.map(r => [r.name, sumT(ord.filter(o => o.rep === r.name)), ord.filter(o => o.rep === r.name).length, vis.filter(v => v.rep === r.name).length, pay.filter(p => p.rep === r.name).reduce((s, p) => s + p.amount, 0)]), [['Vendedores', reps.length]], 1) },
      ent: { t: 'Entregas', ...L([['Nº'], ['Pedido'], ['Cliente'], ['Data'], ['Motorista'], ['Estado']], dels.filter(d => inR(d.scheduledDate) && okCus(d)).map(d => [d.number, d.orderNumber, d.customer, d.scheduledDate || '—', d.driver || '—', d.status]), [['Entregas', dels.length], ['Entregues', dels.filter(d => d.status === 'Entregue').length]]) },
      caixa: { t: 'Caixa', ...L([['Data'], ['Inicial', 'kz'], ['Esperado', 'kz'], ['Contado', 'kz'], ['Diferença', 'kz'], ['Responsável'], ['Estado']], regs.filter(r => inR(r.date)).map(r => [dt(r.date), r.openingBalance, r.expected ?? 0, r.actual ?? 0, r.difference ?? 0, r.user, r.status]), [['Caixas', regs.length]]) },
      comissoes: { t: 'Comissões dos vendedores', ...L([['Vendedor'], ['Vendas', 'kz'], ['Cobrado', 'kz'], ['Comissão %'], ['Comissão', 'kz']], reps.map(r => { const sv = sumT(ord.filter(o => o.rep === r.name)); return [r.name, sv, pay.filter(p => p.rep === r.name).reduce((s, p) => s + p.amount, 0), comm, Math.round(sv * comm / 100)]; }), [['Taxa de comissão', comm + '%'], ['Total a pagar', kz(reps.reduce((s, r) => s + Math.round(sumT(ord.filter(o => o.rep === r.name)) * comm / 100), 0))]], 4) },
      margem: { t: 'Margem de lucro', ...L([['Produto'], ['Receita', 'kz'], ['Custo', 'kz'], ['Margem', 'kz'], ['Margem %']], prodAgg(i => i.name).map(([k, v]) => [k, v.r, v.c, v.r - v.c, pct(v.r - v.c, v.r)]), [['Margem total', kz(lines.reduce((s, i) => s + i.rev - i.cost, 0))]], 3) },
    };
  }, [orders, pays, products, moves, visits, dels, regs, reps, f, terms, comm]);

  const r = R[key];
  const show = (v, c) => c[1] === 'kz' ? kz(v) : v;
  const exportCsv = () => {
    const q = v => '"' + String(v ?? '').replace(/"/g, '""') + '"';
    const csv = '\ufeff' + [r.cols.map(c => q(c[0])).join(';'), ...r.rows.map(x => x.map(q).join(';'))].join('\r\n');
    const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([csv], { type: 'text/csv;charset=utf-8' })); a.download = `${key}-${new Date().toISOString().slice(0, 10)}.csv`; a.click();
  };
  return (
    <div className="space-y-5">
      <div className="flex flex-wrap justify-between gap-3 no-print"><div><h1 className="text-2xl font-bold text-white">Relatórios</h1><p className="text-slate-400">Análises com filtros, exportação CSV e impressão</p></div>
        <div className="flex gap-2"><button className="btn2" onClick={() => window.print()}><Printer size={16} />Imprimir</button><button className="btn" onClick={exportCsv}><Download size={16} />Exportar CSV</button></div></div>
      <div className="grid sm:grid-cols-2 xl:grid-cols-5 gap-3 no-print">
        <select className="inp" value={key} onChange={e => setKey(e.target.value)}>{Object.entries(R).map(([k, v]) => <option key={k} value={k}>{v.t}</option>)}</select>
        <input type="date" aria-label="De" className="inp" value={f.from} onChange={e => setF({ ...f, from: e.target.value })} /><input type="date" aria-label="Até" className="inp" value={f.to} onChange={e => setF({ ...f, to: e.target.value })} />
        <select className="inp" value={f.rep} onChange={e => setF({ ...f, rep: e.target.value })}><option value="">Todos os vendedores</option>{reps.map(x => <option key={x.id}>{x.name}</option>)}</select>
        <select className="inp" value={f.customer} onChange={e => setF({ ...f, customer: e.target.value })}><option value="">Todos os clientes</option>{customers.map(x => <option key={x.id}>{x.name}</option>)}</select></div>
      <h2 className="text-xl font-semibold text-white">{r.t}{(f.from || f.to) && <span className="text-sm text-slate-400 font-normal"> · {f.from || '…'} a {f.to || '…'}</span>}</h2>
      <div className="grid grid-cols-2 xl:grid-cols-4 gap-4">{(r.kpis || []).map(([l, v]) => <div key={l} className="card p-4"><div className="text-xs text-slate-400">{l}</div><div className="text-xl font-bold text-white">{v}</div></div>)}</div>
      {r.chart != null && r.rows.length > 0 && <div className="card p-4 h-64"><ResponsiveContainer><BarChart data={r.rows.map(x => ({ n: String(x[0]), v: x[r.chart] }))}><XAxis dataKey="n" stroke="#64748b" /><YAxis stroke="#64748b" /><Tooltip contentStyle={{ background: '#0f2339', border: 0 }} /><Bar dataKey="v" fill="#10c97f" radius={[4, 4, 0, 0]} /></BarChart></ResponsiveContainer></div>}
      <div className="card overflow-x-auto"><table className="w-full text-sm"><thead className="text-left text-slate-400"><tr>{r.cols.map(c => <th key={c[0]} className="p-3 font-medium">{c[0]}</th>)}</tr></thead><tbody>
        {r.rows.map((x, i) => <tr key={i} className="border-t border-white/5 whitespace-nowrap">{x.map((v, n) => <td key={n} className="p-3">{show(v, r.cols[n])}</td>)}</tr>)}
        {!r.rows.length && <tr><td colSpan={r.cols.length} className="p-8 text-center text-slate-400">Sem dados para estes filtros.</td></tr>}</tbody></table></div>
    </div>
  );
}
