import { useState } from 'react';
import { Link } from 'react-router-dom';
import { useNotifications } from '../lib/useNotifications';
export default function Notifications() {
  const { list, mark, markAll, unread } = useNotifications();
  const [f, setF] = useState('Todas');
  const types = ['Todas', 'Não lidas', ...new Set(list.map(n => n.type))];
  const rows = list.filter(n => f === 'Todas' || (f === 'Não lidas' ? !n.read : n.type === f));
  return (
    <div className="space-y-4 max-w-3xl">
      <div className="flex flex-wrap justify-between gap-3"><div><h1 className="text-2xl font-bold text-white">Notificações</h1><p className="text-slate-400">{unread} por ler</p></div><button className="btn2" onClick={markAll}>Marcar todas como lidas</button></div>
      <div className="flex flex-wrap gap-2">{types.map(t => <button key={t} onClick={() => setF(t)} className={f === t ? 'btn py-1.5' : 'btn2 py-1.5'}>{t}</button>)}</div>
      <div className="card">{rows.map(n => <div key={n.id} className="flex items-center justify-between gap-3 p-4 border-t border-white/5 first:border-0"><div className="flex gap-3 items-center"><span className={'w-2 h-2 rounded-full ' + (n.read ? 'bg-slate-600' : 'bg-em-500')} /><div><div className={'text-sm ' + (n.read ? 'text-slate-400' : 'text-white')}>{n.text}</div><div className="text-xs text-slate-500">{n.type}</div></div></div>
        <div className="flex gap-3 text-sm"><Link to={n.link} onClick={() => mark(n.id)} className="text-em-400">Abrir</Link>{!n.read && <button onClick={() => mark(n.id)} className="text-slate-400">Lida</button>}</div></div>)}
        {!rows.length && <p className="p-8 text-center text-slate-400">Tudo em ordem. Não há alertas.</p>}</div>
    </div>
  );
}
