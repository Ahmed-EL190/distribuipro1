import { useState } from 'react';
import { Truck, Eye, EyeOff } from 'lucide-react';
import { useAuth } from '../auth/AuthContext';
import { configured } from '../firebase';
import LangToggle from '../components/LangToggle';
export default function Login() {
  const { login, reset } = useAuth();
  const [f, setF] = useState({ email: '', pw: '', remember: true });
  const [show, setShow] = useState(false), [err, setErr] = useState(''), [busy, setBusy] = useState(false), [msg, setMsg] = useState('');
  const submit = async e => { e.preventDefault(); setErr(''); setBusy(true); try { await login(f.email, f.pw, f.remember); } catch { setErr('Email ou palavra-passe incorrectos.'); } setBusy(false); };
  return (
    <div className="min-h-screen grid place-items-center p-4">
      <form onSubmit={submit} className="card w-full max-w-sm p-8 space-y-4">
        <div className="flex justify-end"><LangToggle /></div>
        <div className="flex items-center gap-2 justify-center"><Truck className="text-em-500" size={32} /><b className="text-2xl text-white">Distribui<span className="text-em-500">Pro</span></b></div>
        {!configured && <p className="text-xs text-amber-300 bg-amber-400/10 rounded-lg p-2">Modo demonstração: Firebase não configurado. Qualquer email entra como Administrador.</p>}
        <input className="inp" type="email" required placeholder="Email" value={f.email} onChange={e => setF({ ...f, email: e.target.value })} />
        <div className="relative"><input className="inp pr-10" type={show ? 'text' : 'password'} required={configured} placeholder="Palavra-passe" value={f.pw} onChange={e => setF({ ...f, pw: e.target.value })} />
          <button type="button" aria-label="Mostrar palavra-passe" className="absolute right-3 top-3 text-slate-400" onClick={() => setShow(!show)}>{show ? <EyeOff size={16} /> : <Eye size={16} />}</button></div>
        <div className="flex justify-between text-sm"><label className="flex gap-2"><input type="checkbox" checked={f.remember} onChange={e => setF({ ...f, remember: e.target.checked })} />Manter sessão</label>
          <button type="button" className="text-em-400" onClick={async () => { if (!f.email) return setErr('Indique o email primeiro.'); await reset(f.email); setMsg('Enviámos um email para repor a palavra-passe.'); }}>Esqueci-me</button></div>
        {err && <p className="text-sm text-red-400">{err}</p>}{msg && <p className="text-sm text-em-400">{msg}</p>}
        <button className="btn w-full justify-center" disabled={busy}>{busy ? 'A entrar…' : 'Entrar'}</button>
      </form>
    </div>
  );
}
