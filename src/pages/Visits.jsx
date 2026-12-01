import { useState } from 'react';
import { MapPin, X, Plus } from 'lucide-react';
import { useAuth } from '../auth/AuthContext';
import { useCollection } from '../lib/useCollection';
import { customers as dC, orders as dO, products as dP } from '../data/demo';
import { kz, dt } from '../lib/format';
import { Badge } from '../components/ui';
import { paidOf } from './Collections';

export const OUTCOMES = ['Pedido Realizado', 'Sem Pedido', 'Cliente Fechado', 'Cliente Ausente', 'Reagendar', 'Outro'];
const hm = d => d ? new Date(d).toLocaleTimeString('pt-AO', { hour: '2-digit', minute: '2-digit' }) : '—';
const getPos = () => new Promise(res => {
  if (!navigator.geolocation) return res(null);
  navigator.geolocation.getCurrentPosition(p => res({ lat: p.coords.latitude, lng: p.coords.longitude }), () => res(null), { timeout: 6000 });
});

export default function Visits() {
  const { user } = useAuth();
  const { items: visits, add, update } = useCollection('visits', []);
  const { items: customers } = useCollection('customers', dC);
  const { items: orders } = useCollection('orders', dO);
  const { items: products } = useCollection('products', dP);
  const [start, setStart] = useState(false), [cid, setCid] = useState(''), [busy, setBusy] = useState(false), [err, setErr] = useState(''), [outcome, setOutcome] = useState('');
  const isRep = user.role === 'VENDEDOR';
  const mine = visits.filter(v => !isRep || v.repUid === user.uid);
  const active = visits.find(v => v.status === 'Em curso' && v.repUid === user.uid);
  const today = new Date().toISOString().slice(0, 10);
  const todays = mine.filter(v => (v.date || '').startsWith(today) && v.status === 'Concluída');
  const withOrder = todays.filter(v => v.outcome === 'Pedido Realizado').length;
  const cust = customers.find(c => c.id === cid);
  const history = cust ? orders.filter(o => o.customer === cust.name).slice(0, 3) : [];
  const owed = cust ? orders.filter(o => o.customer === cust.name && o.status !== 'Cancelado').reduce((s, o) => s + (+o.total || 0) - paidOf(o), 0) : 0;
  const myStock = products.filter(p => +(p.repStock || {})[user.name] > 0);

  const begin = async () => {
    if (!cust) return setErr('Escolha o cliente.');
    setBusy(true); setErr('');
    const gps = await getPos(), now = new Date().toISOString();
    await add({ customer: cust.name, customerId: cust.id, rep: user.name, repUid: user.uid, date: now, arrival: now, departure: null, status: 'Em curso', outcome: '', orderAmount: 0, notes: '', gps });
    setBusy(false); setStart(false); setCid('');
  };
  const finish = async e => {
    e.preventDefault();
    const f = Object.fromEntries(new FormData(e.target));
    if (!outcome) return setErr('Escolha o resultado da visita.');
    const gps = await getPos();
    await update(active.id, { outcome, orderAmount: outcome === 'Pedido Realizado' ? +f.orderAmount || 0 : 0, notes: f.notes, interested: f.interested, refused: f.refused, noPurchaseReason: f.reason || '', departure: new Date().toISOString(), departureGps: gps, status: 'Concluída' });
    setOutcome(''); setErr('');
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3"><div><h1 className="text-2xl font-bold text-white">Visitas</h1><p className="text-slate-400">Registe chegada, resultado e saída em cada cliente</p></div>
        {!active && <button className="btn py-3" onClick={() => { setErr(''); setStart(true); }}><Plus size={18} />Iniciar Visita</button>}</div>
      <div className="grid grid-cols-3 gap-3">{[['Visitas hoje', todays.length], ['Com pedido', withOrder], ['Conversão', todays.length ? Math.round(withOrder / todays.length * 100) + '%' : '—']].map(([l, v]) => <div key={l} className="card p-4"><div className="text-xs text-slate-400">{l}</div><div className="text-xl font-bold text-white">{v}</div></div>)}</div>

      {active && <form onSubmit={finish} className="card p-5 space-y-4 border-em-500/40">
        <div className="flex justify-between items-start"><div><div className="text-xs text-em-400">Visita em curso desde {hm(active.arrival)}</div><h2 className="text-lg font-bold text-white">{active.customer}</h2>{active.gps && <a className="text-xs text-slate-400 underline" target="_blank" rel="noreferrer" href={`https://maps.google.com/?q=${active.gps.lat},${active.gps.lng}`}>Ver localização registada</a>}</div><MapPin className="text-em-500" /></div>
        <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">{OUTCOMES.map(o => <button key={o} type="button" onClick={() => setOutcome(o)} className={`py-4 rounded-xl text-sm font-semibold border ${outcome === o ? 'bg-em-500 text-navy-950 border-em-500' : 'bg-navy-800 border-white/10'}`}>{o}</button>)}</div>
        {outcome === 'Pedido Realizado' && <label className="block text-sm">Valor do pedido (Kz)<input name="orderAmount" type="number" min="0" className="inp mt-1" /><span className="text-xs text-slate-400">Crie o pedido completo em Pedidos; aqui fica só o valor da visita.</span></label>}
        {['Sem Pedido', 'Outro', 'Reagendar'].includes(outcome) && <label className="block text-sm">Motivo<input name="reason" className="inp mt-1" /></label>}
        <div className="grid sm:grid-cols-2 gap-3"><label className="text-sm">Produtos de interesse<input name="interested" className="inp mt-1" /></label><label className="text-sm">Produtos recusados<input name="refused" className="inp mt-1" /></label></div>
        <label className="block text-sm">Observações<textarea name="notes" rows="2" className="inp mt-1" placeholder="Ex.: cliente pediu mais água" /></label>
        {err && <p className="text-sm text-red-400">{err}</p>}
        <button className="btn w-full justify-center py-3.5">Finalizar visita</button></form>}

      <div className="card overflow-x-auto"><table className="w-full text-sm"><thead className="text-left text-slate-400"><tr>{['Data', 'Vendedor', 'Cliente', 'Chegada', 'Saída', 'Resultado', 'Valor', 'Notas'].map(h => <th key={h} className="p-3 font-medium">{h}</th>)}</tr></thead><tbody>
        {[...mine].sort((a, b) => (b.date || '').localeCompare(a.date || '')).map(v => <tr key={v.id} className="border-t border-white/5 whitespace-nowrap"><td className="p-3">{dt(v.date)}</td><td className="p-3">{v.rep}</td><td className="p-3">{v.customer}</td><td className="p-3">{hm(v.arrival)}</td><td className="p-3">{hm(v.departure)}</td><td className="p-3">{v.status === 'Em curso' ? <Badge>Em Rota</Badge> : v.outcome}</td><td className="p-3">{v.orderAmount ? kz(v.orderAmount) : '—'}</td><td className="p-3 max-w-[16rem] truncate">{v.notes}</td></tr>)}
        {!mine.length && <tr><td colSpan={8} className="p-8 text-center text-slate-400">Ainda sem visitas. Toque em “Iniciar Visita” quando chegar a um cliente.</td></tr>}</tbody></table></div>

      {start && <div className="fixed inset-0 z-50 bg-black/60 grid place-items-center p-4" onClick={() => setStart(false)}>
        <div onClick={e => e.stopPropagation()} className="card w-full max-w-md p-6 space-y-3 max-h-[90vh] overflow-y-auto">
          <div className="flex justify-between"><h2 className="font-bold text-white">Iniciar visita</h2><button aria-label="Fechar" onClick={() => setStart(false)}><X size={18} /></button></div>
          <select className="inp py-3" value={cid} onChange={e => setCid(e.target.value)}><option value="">Seleccionar cliente…</option>{customers.map(c => <option key={c.id} value={c.id}>{c.name} — {c.zone}</option>)}</select>
          {cust && <div className="text-sm space-y-2 bg-navy-800 rounded-lg p-3">
            <div className="flex justify-between"><span className="text-slate-400">Dívida pendente</span><b className={owed > 0 ? 'text-amber-300' : ''}>{kz(owed)}</b></div>
            <div className="flex justify-between"><span className="text-slate-400">Limite de crédito</span><span>{kz(cust.creditLimit)}</span></div>
            <div className="text-slate-400">Últimas compras:</div>{history.map(o => <div key={o.id} className="flex justify-between"><span>{o.number}</span><span>{kz(o.total)}</span></div>)}{!history.length && <div>Sem compras registadas.</div>}
            {myStock.length > 0 && <><div className="text-slate-400 pt-1">O seu stock:</div>{myStock.map(p => <div key={p.id} className="flex justify-between"><span>{p.name}</span><span>{p.repStock[user.name]} un.</span></div>)}</>}</div>}
          <p className="text-xs text-slate-400">A localização GPS é registada se o navegador permitir.</p>
          {err && <p className="text-sm text-red-400">{err}</p>}
          <button className="btn w-full justify-center py-3.5" disabled={busy} onClick={begin}>{busy ? 'A iniciar…' : 'Registar chegada'}</button></div></div>}
    </div>
  );
}
