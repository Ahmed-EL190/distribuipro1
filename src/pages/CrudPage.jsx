import { useState } from 'react';
import { Link } from 'react-router-dom';
import { Plus, Pencil, X, Package, LayoutGrid, List, ImagePlus } from 'lucide-react';
import { useCollection } from '../lib/useCollection';
import { useAuth } from '../auth/AuthContext';
import { doc, setDoc } from 'firebase/firestore';
import { db } from '../firebase';
import { useSettings } from '../lib/useSettings';
import { paidOf } from './Collections';
import BarcodeScanner from '../components/BarcodeScanner';
import { reps as dR } from '../data/demo';
import { Badge } from '../components/ui';

// Shrinks the chosen photo to max 240px JPEG (~20-40 KB) so it can live inside the Firestore document.
const shrink = file => new Promise((res, rej) => {
  const r = new FileReader();
  r.onerror = rej;
  r.onload = () => {
    const im = new Image();
    im.onerror = rej;
    im.onload = () => {
      const s = Math.min(1, 240 / Math.max(im.width, im.height)), c = document.createElement('canvas');
      c.width = Math.round(im.width * s); c.height = Math.round(im.height * s);
      const x = c.getContext('2d'); x.fillStyle = '#fff'; x.fillRect(0, 0, c.width, c.height); x.drawImage(im, 0, 0, c.width, c.height);
      res(c.toDataURL('image/jpeg', 0.75));
    };
    im.src = r.result;
  };
  r.readAsDataURL(file);
});

const choices = (cur, o, settings) => [...new Set([cur, ...(typeof o === 'string' ? settings[o] : o)].filter(Boolean))];

export default function CrudPage({ cfg }) {
  const { items, add, update } = useCollection(cfg.col, cfg.demo);
  const { user } = useAuth();
  const { items: reps } = useCollection('representatives', dR);
  const { settings } = useSettings();
  // With Firebase, photos live in their own documents so product lists stay light.
  const { items: imgDocs } = useCollection(cfg.fields.some(f => f[2] === 'image') ? 'productImages' : null, []);
  const imgMap = Object.fromEntries(imgDocs.map(x => [x.id, x.image]));
  const imgOf = r => r.id in imgMap ? imgMap[r.id] : r.image;
  // Customer debt is always computed from orders, never typed by hand.
  const { items: debtOrders } = useCollection(cfg.col === 'customers' ? 'orders' : null, []);
  const owed = c => debtOrders.filter(o => o.customer === c.name && o.status !== 'Cancelado').reduce((s, o) => s + (+o.total || 0) - paidOf(o), 0);
  const [q, setQ] = useState(''), [edit, setEdit] = useState(null), [img, setImg] = useState(''), [view, setView] = useState(cfg.cardView ? 'cards' : 'table'), [err, setErr] = useState('');
  const hasImg = cfg.fields.some(f => f[2] === 'image');
  const [bar, setBar] = useState(''), [scan, setScan] = useState(false);
  const rows = items.filter(i => cfg.searchKeys.some(k => String(i[k] ?? '').toLowerCase().includes(q.toLowerCase())));
  const openEdit = r => { setEdit(r); setImg(imgOf(r) || ''); setBar(r.barcode || ''); setErr(''); };
  const pick = async e => {
    const file = e.target.files?.[0]; if (!file) return;
    try { setImg(await shrink(file)); setErr(''); } catch { setErr('Não foi possível ler esta imagem. Tente outra (JPG ou PNG).'); }
  };
  const save = async e => {
    e.preventDefault();
    const d = Object.fromEntries(new FormData(e.target));
    cfg.fields.forEach(([k, , t]) => { if (t === 'number') d[k] = +d[k] || 0; });
    if (cfg.col === 'customers' && user.role === 'VENDEDOR') d.rep = user.name;
    if (hasImg && !db) d.image = img; else delete d.image;
    let id = edit.id;
    if (edit.id) await update(edit.id, d); else { const ref = await add({ ...d, ...(cfg.prefill?.() || {}), active: true }); id = ref?.id; }
    if (hasImg && db && id) await setDoc(doc(db, 'productImages', id), { image: img });
    setEdit(null);
  };
  const cell = (r, [k, , fmt, kind]) => { const raw = cfg.col === 'customers' && k === 'balance' ? owed(r) : r[k]; const v = fmt ? fmt(raw) : raw; return kind === 'badge' ? <Badge>{v}</Badge> : v; };
  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3"><div><h1 className="text-2xl font-bold text-white">{cfg.title}</h1><p className="text-slate-400">{cfg.sub}</p></div>
        <div className="flex gap-2">{cfg.cardView && <>
          <button aria-label="Ver em cartões" className={view === 'cards' ? 'btn' : 'btn2'} onClick={() => setView('cards')}><LayoutGrid size={16} /></button>
          <button aria-label="Ver em tabela" className={view === 'table' ? 'btn' : 'btn2'} onClick={() => setView('table')}><List size={16} /></button></>}
          <button className="btn" onClick={() => openEdit({})}><Plus size={16} />Novo {cfg.single}</button></div></div>
      <input className="inp max-w-sm" placeholder="Pesquisar…" value={q} onChange={e => setQ(e.target.value)} />

      {view === 'cards' && cfg.card ? <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5 gap-3">
        {rows.map(r => { const [title, price, stock, low] = cfg.card(r); return (
          <button key={r.id} onClick={() => openEdit(r)} className="card text-left overflow-hidden hover:border-em-500/50 transition-colors">
            <div className="aspect-square bg-white grid place-items-center">{imgOf(r) ? <img src={imgOf(r)} alt={title} className="w-full h-full object-contain" /> : <Package size={40} className="text-slate-300" />}</div>
            <div className="p-3"><div className="text-sm font-semibold text-white truncate">{title}</div><div className="text-sm text-slate-300">{price}</div>
              <span className={'inline-block mt-1 px-2 py-0.5 rounded-full text-xs ' + (low ? 'bg-amber-400/20 text-amber-300' : 'bg-em-500/20 text-em-400')}>{stock}</span></div></button>); })}
        {!rows.length && <p className="col-span-full p-8 text-center text-slate-400">Nenhum resultado. Crie o primeiro registo com o botão acima.</p>}</div>
      : <div className="card overflow-x-auto"><table className="w-full text-sm"><thead className="text-left text-slate-400"><tr>{hasImg && <th className="p-3 font-medium">Foto</th>}{cfg.cols.map(c => <th key={c[0]} className="p-3 font-medium">{c[1]}</th>)}<th className="p-3 text-right">Acções</th></tr></thead>
        <tbody>{rows.map(r => <tr key={r.id} className="border-t border-white/5 hover:bg-white/[.02]">{hasImg && <td className="p-3">{imgOf(r) ? <img src={imgOf(r)} alt="" className="w-10 h-10 rounded bg-white object-contain" /> : <Package size={20} className="text-slate-500" />}</td>}{cfg.cols.map(c => <td key={c[0]} className="p-3 whitespace-nowrap">{cell(r, c)}</td>)}
          <td className="p-3 text-right space-x-3">{cfg.detailBase && <Link to={cfg.detailBase + '/' + r.id} className="text-em-400 text-xs underline">Ver</Link>}<button aria-label="Editar" onClick={() => openEdit(r)} className="text-slate-400 hover:text-em-400"><Pencil size={16} /></button></td></tr>)}
          {!rows.length && <tr><td colSpan={9} className="p-8 text-center text-slate-400">Nenhum resultado. Crie o primeiro registo com o botão acima.</td></tr>}</tbody></table></div>}

      {edit && <div className="fixed inset-0 z-50 bg-black/60 grid place-items-center p-4" onClick={() => setEdit(null)}>
        <form onClick={e => e.stopPropagation()} onSubmit={save} className="card w-full max-w-md p-6 space-y-3 max-h-[90vh] overflow-y-auto">
          <div className="flex justify-between"><h2 className="font-bold text-white">{edit.id ? 'Editar' : 'Novo'} {cfg.single}</h2><button type="button" aria-label="Fechar" onClick={() => setEdit(null)}><X size={18} /></button></div>
          {cfg.fields.map(([k, label, t, opts]) => t === 'image' ? (
            <div key={k} className="text-sm text-slate-300">{label}
              <div className="mt-1 flex items-center gap-3"><div className="w-24 h-24 rounded-lg bg-white grid place-items-center overflow-hidden">{img ? <img src={img} alt="" className="w-full h-full object-contain" /> : <Package size={32} className="text-slate-300" />}</div>
                <div className="space-y-2"><label className="btn2 cursor-pointer"><ImagePlus size={16} />{img ? 'Trocar foto' : 'Escolher foto'}<input type="file" accept="image/*" className="hidden" onChange={pick} /></label>
                  {img && <button type="button" className="block text-xs text-red-300 underline" onClick={() => setImg('')}>Remover foto</button>}</div></div></div>
          ) : <label key={k} className="block text-sm text-slate-300">{label}
            {t === 'barcode' ? <div className="flex gap-2 mt-1"><input name={k} value={bar} onChange={e => setBar(e.target.value)} className="inp" /><button type="button" className="btn2 shrink-0" onClick={() => setScan(true)}>Ler código</button></div> : t === 'rep' ? <select name={k} defaultValue={edit[k] || ''} className="inp mt-1"><option value="">—</option>{reps.map(r => <option key={r.id}>{r.name}</option>)}</select> : t === 'select' ? <select name={k} defaultValue={edit[k] || choices(edit[k], opts, settings)[0]} className="inp mt-1">{choices(edit[k], opts, settings).map(o => <option key={o}>{o}</option>)}</select>
              : <input name={k} type={t || 'text'} step={t === 'number' ? 'any' : undefined} required={k === 'name' || k === 'customer'} defaultValue={edit[k] ?? ''} className="inp mt-1" />}</label>)}
          {err && <p className="text-sm text-red-400">{err}</p>}
          <button className="btn w-full justify-center">Guardar {cfg.single.toLowerCase()}</button>
          {edit.id && cfg.detailBase && <Link to={cfg.detailBase + '/' + edit.id} className="btn2 w-full justify-center">Ver detalhes</Link>}
          {edit.id && cfg.toggleActive && <button type="button" className="btn2 w-full justify-center" onClick={async () => { if (confirm((edit.active === false ? 'Activar ' : 'Desactivar ') + edit.name + '?')) { await update(edit.id, { active: edit.active === false }); setEdit(null); } }}>{edit.active === false ? 'Activar' : 'Desactivar'} {cfg.single.toLowerCase()}</button>}</form>{scan && <BarcodeScanner onCode={c => { setBar(c); setScan(false); }} onClose={() => setScan(false)} />}</div>}
    </div>
  );
}
