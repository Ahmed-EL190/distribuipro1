import { useState } from 'react';
import { ArrowUp, ArrowDown, Trash2, Check, Navigation, Map } from 'lucide-react';
import { useAuth } from '../auth/AuthContext';
import { useCollection } from '../lib/useCollection';
import { customers as dC, reps as dR } from '../data/demo';

const enc = encodeURIComponent;
const place = s => s.lat && s.lng ? `${s.lat},${s.lng}` : enc([s.name, s.zone, 'Luanda'].filter(Boolean).join(', '));
const navUrl = s => `https://www.google.com/maps/dir/?api=1&destination=${place(s)}`;
const fullUrl = st => st.length ? `https://www.google.com/maps/dir/?api=1&destination=${place(st[st.length - 1])}${st.length > 1 ? '&waypoints=' + st.slice(0, -1).map(place).join('%7C') : ''}` : '#';
const osm = s => `https://www.openstreetmap.org/export/embed.html?bbox=${s.lng - .01},${s.lat - .01},${+s.lng + .01},${+s.lat + .01}&layer=mapnik&marker=${s.lat},${s.lng}`;

export default function Routes() {
  const { user } = useAuth();
  const isRep = user.role === 'VENDEDOR';
  const { items: routes, add, update } = useCollection('routes', []);
  const { items: customers } = useCollection('customers', dC);
  const { items: reps } = useCollection('representatives', dR);
  const [rep, setRep] = useState(isRep ? user.name : reps[0]?.name || ''), [date, setDate] = useState(new Date().toISOString().slice(0, 10)), [map, setMap] = useState(null);
  const route = routes.find(r => r.rep === rep && r.date === date);
  const stops = route?.stops || [];
  const save = next => route ? update(route.id, { stops: next }) : add({ rep, date, stops: next });
  const addStop = id => { const c = customers.find(x => x.id === id); if (c && !stops.some(s => s.customerId === id)) save([...stops, { customerId: c.id, name: c.name, zone: c.zone || '', lat: c.lat || 0, lng: c.lng || 0, done: false }]); };
  const move = (i, d) => { const n = [...stops], j = i + d; if (j < 0 || j >= n.length) return; [n[i], n[j]] = [n[j], n[i]]; save(n); };
  const toggle = i => save(stops.map((s, n) => n === i ? { ...s, done: !s.done, doneAt: !s.done ? new Date().toISOString() : null } : s));
  const done = stops.filter(s => s.done).length;
  const free = customers.filter(c => !stops.some(s => s.customerId === c.id));
  const overview = routes.filter(r => r.date === date);

  return (
    <div className="space-y-5">
      <div><h1 className="text-2xl font-bold text-white">{isRep ? 'Minha Rota' : 'Rotas'}</h1><p className="text-slate-400">{isRep ? 'Clientes a visitar hoje, pela ordem' : 'Defina a ordem de visitas de cada vendedor'}</p></div>
      <div className="flex flex-wrap gap-3">
        {!isRep && <select className="inp max-w-xs" value={rep} onChange={e => setRep(e.target.value)}>{reps.map(r => <option key={r.id}>{r.name}</option>)}</select>}
        <input type="date" aria-label="Data" className="inp max-w-xs" value={date} onChange={e => setDate(e.target.value)} /></div>
      <div className="card p-4 space-y-3">
        <div className="flex flex-wrap justify-between items-center gap-3"><div><div className="font-semibold text-white">{done} de {stops.length} visitados</div><div className="h-2 w-48 bg-navy-800 rounded-full mt-2"><div className="h-2 bg-em-500 rounded-full" style={{ width: (stops.length ? done / stops.length * 100 : 0) + '%' }} /></div></div>
          {stops.length > 0 && <a className="btn" target="_blank" rel="noreferrer" href={fullUrl(stops.filter(s => !s.done).length ? stops.filter(s => !s.done) : stops)}><Navigation size={16} />Abrir rota no mapa</a>}</div>
        {stops.map((s, i) => <div key={s.customerId} className="border-t border-white/5 pt-3">
          <div className="flex items-center gap-3"><div className={'w-8 h-8 rounded-full grid place-items-center text-sm font-bold shrink-0 ' + (s.done ? 'bg-em-500 text-navy-950' : 'bg-navy-800')}>{s.done ? <Check size={16} /> : i + 1}</div>
            <div className="flex-1 min-w-0"><div className={'text-sm font-medium truncate ' + (s.done ? 'text-slate-500 line-through' : 'text-white')}>{s.name}</div><div className="text-xs text-slate-400">{s.zone}</div></div>
            <a aria-label="Navegar" className="btn2 px-3" target="_blank" rel="noreferrer" href={navUrl(s)}><Navigation size={16} /></a>
            {s.lat && s.lng ? <button aria-label="Mapa" className="btn2 px-3" onClick={() => setMap(map === s.customerId ? null : s.customerId)}><Map size={16} /></button> : null}
            <button aria-label="Marcar visitado" className="btn2 px-3" onClick={() => toggle(i)}><Check size={16} /></button>
            <button aria-label="Subir" className="text-slate-400" onClick={() => move(i, -1)}><ArrowUp size={16} /></button><button aria-label="Descer" className="text-slate-400" onClick={() => move(i, 1)}><ArrowDown size={16} /></button>
            {!isRep && <button aria-label="Remover" className="text-red-300" onClick={() => save(stops.filter((_, n) => n !== i))}><Trash2 size={16} /></button>}</div>
          {map === s.customerId && <iframe title={s.name} src={osm(s)} className="w-full h-56 rounded-lg mt-3 border-0" />}</div>)}
        {!stops.length && <p className="text-sm text-slate-400">{isRep ? 'Ainda não tem rota para este dia. Peça ao gestor para a criar.' : 'Sem clientes nesta rota. Adicione abaixo.'}</p>}</div>
      {!isRep && <div className="card p-4"><label className="text-sm text-slate-300">Adicionar cliente à rota<select className="inp mt-1" value="" onChange={e => addStop(e.target.value)}><option value="">Seleccionar cliente…</option>{free.map(c => <option key={c.id} value={c.id}>{c.name} — {c.zone}</option>)}</select></label>
        <p className="text-xs text-slate-400 mt-2">O mapa dentro da app aparece para clientes com latitude e longitude. Os outros abrem no Google Maps pelo nome e zona.</p></div>}
      {!isRep && <div className="card overflow-x-auto"><h2 className="font-semibold text-white p-4 pb-0">Rotas do dia</h2><table className="w-full text-sm mt-2"><thead className="text-left text-slate-400"><tr>{['Vendedor', 'Clientes', 'Visitados', 'Pendentes'].map(h => <th key={h} className="p-3 font-medium">{h}</th>)}</tr></thead><tbody>
        {overview.map(r => <tr key={r.id} className="border-t border-white/5"><td className="p-3">{r.rep}</td><td className="p-3">{r.stops.length}</td><td className="p-3">{r.stops.filter(s => s.done).length}</td><td className="p-3">{r.stops.filter(s => !s.done).length}</td></tr>)}
        {!overview.length && <tr><td colSpan={4} className="p-8 text-center text-slate-400">Nenhuma rota criada para este dia.</td></tr>}</tbody></table></div>}
    </div>
  );
}
