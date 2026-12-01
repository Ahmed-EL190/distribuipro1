import { useState } from 'react';
import { initializeApp, deleteApp } from 'firebase/app';
import { getAuth, createUserWithEmailAndPassword, signOut, sendPasswordResetEmail } from 'firebase/auth';
import { doc, setDoc } from 'firebase/firestore';
import { Plus, X } from 'lucide-react';
import { db, auth, configured } from '../firebase';
import { useAuth } from '../auth/AuthContext';
import { useCollection } from '../lib/useCollection';
import { Badge } from '../components/ui';
import { reps as dR } from '../data/demo';
import { dt } from '../lib/format';

const ROLES = ['ADMIN', 'GERENTE', 'VENDEDOR', 'ARMAZEM', 'FINANCEIRO'];
const e = import.meta.env;
export default function Users() {
  const { user } = useAuth();
  const { items, add, update } = useCollection('users', [{ id: 'demo', name: 'Administrador', email: 'admin@distribuipro.ao', role: 'ADMIN', active: true }]);
  const { items: reps } = useCollection('representatives', dR);
  const [role, setRole] = useState('ADMIN');
  const [open, setOpen] = useState(false), [err, setErr] = useState(''), [msg, setMsg] = useState(''), [busy, setBusy] = useState(false);
  const create = async ev => {
    ev.preventDefault(); setErr(''); setBusy(true);
    const f = Object.fromEntries(new FormData(ev.target));
    const fullName = f.role === 'VENDEDOR' && f.repName ? f.repName : f.name; // a vendedor account always takes the exact name of the representative profile
    try {
      if (configured) {
        // A secondary app instance creates the account without logging the admin out.
        const sec = initializeApp({ apiKey: e.VITE_FIREBASE_API_KEY, authDomain: e.VITE_FIREBASE_AUTH_DOMAIN, projectId: e.VITE_FIREBASE_PROJECT_ID, appId: e.VITE_FIREBASE_APP_ID }, 'sec' + Date.now());
        const sa = getAuth(sec), cred = await createUserWithEmailAndPassword(sa, f.email, f.password);
        await setDoc(doc(db, 'users', cred.user.uid), { name: fullName, email: f.email, role: f.role, active: true, createdAt: new Date().toISOString() });
        await signOut(sa); await deleteApp(sec);
      } else await add({ name: fullName, email: f.email, role: f.role, active: true });
      setOpen(false);
    } catch (x) { setErr(x.code === 'auth/email-already-in-use' ? 'Este email já está registado.' : x.code === 'auth/weak-password' ? 'A palavra-passe deve ter pelo menos 6 caracteres.' : 'Não foi possível criar o utilizador.'); }
    setBusy(false);
  };
  const reset = async u => { if (configured) await sendPasswordResetEmail(auth, u.email); setMsg('Email de recuperação enviado para ' + u.email + '.'); };
  return (
    <div className="space-y-4">
      <div className="flex flex-wrap justify-between gap-3"><div><h1 className="text-2xl font-bold text-white">Utilizadores</h1><p className="text-slate-400">Crie contas e controle o acesso de cada pessoa</p></div><button className="btn" onClick={() => { setErr(''); setOpen(true); }}><Plus size={16} />Novo utilizador</button></div>
      {msg && <p className="text-sm text-em-400">{msg}</p>}
      <div className="card overflow-x-auto"><table className="w-full text-sm"><thead className="text-left text-slate-400"><tr>{['Nome', 'Email', 'Perfil', 'Estado', 'Última actividade', ''].map(h => <th key={h} className="p-3 font-medium">{h}</th>)}</tr></thead><tbody>
        {items.map(u => { const self = u.id === user.uid; return <tr key={u.id} className="border-t border-white/5 whitespace-nowrap"><td className="p-3">{u.name}</td><td className="p-3">{u.email}</td>
          <td className="p-3"><select disabled={self} value={u.role} onChange={ev => update(u.id, { role: ev.target.value })} className="inp py-1.5 w-36">{ROLES.map(r => <option key={r}>{r}</option>)}</select></td>
          <td className="p-3"><Badge>{u.active === false ? 'Inactivo' : 'Activo'}</Badge></td><td className="p-3">{u.lastLogin ? dt(u.lastLogin) : '—'}</td>
          <td className="p-3 text-right space-x-3"><button className="text-em-400 text-xs underline" onClick={() => reset(u)}>Repor palavra-passe</button>{!self && <button className="text-xs underline text-slate-300" onClick={() => update(u.id, { active: u.active === false })}>{u.active === false ? 'Activar' : 'Desactivar'}</button>}</td></tr>; })}</tbody></table></div>
      {open && <div className="fixed inset-0 z-50 bg-black/60 grid place-items-center p-4" onClick={() => setOpen(false)}>
        <form onClick={ev => ev.stopPropagation()} onSubmit={create} className="card w-full max-w-md p-6 space-y-3">
          <div className="flex justify-between"><h2 className="font-bold text-white">Novo utilizador</h2><button type="button" aria-label="Fechar" onClick={() => setOpen(false)}><X size={18} /></button></div>
          <input name="name" required={role !== 'VENDEDOR'} placeholder={role === 'VENDEDOR' ? 'Nome (opcional: usa o do vendedor)' : 'Nome completo'} className="inp" /><input name="email" type="email" required placeholder="Email" className="inp" />
          <input name="password" type="password" minLength="6" required={configured} placeholder="Palavra-passe inicial (mín. 6)" className="inp" />
          <select name="role" value={role} onChange={ev => setRole(ev.target.value)} className="inp">{ROLES.map(r => <option key={r}>{r}</option>)}</select>
          {role === 'VENDEDOR' && <select name="repName" required className="inp"><option value="">Perfil de vendedor…</option>{reps.map(r => <option key={r.id}>{r.name}</option>)}</select>}
          {err && <p className="text-sm text-red-400">{err}</p>}<button className="btn w-full justify-center" disabled={busy}>{busy ? 'A criar…' : 'Criar utilizador'}</button></form></div>}
    </div>
  );
}
