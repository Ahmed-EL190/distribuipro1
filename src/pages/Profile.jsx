import { useState } from 'react';
import { useAuth } from '../auth/AuthContext';
import LangToggle from '../components/LangToggle';
export default function Profile() {
  const { user, reset } = useAuth();
  const [msg, setMsg] = useState('');
  return (
    <div className="space-y-5 max-w-lg">
      <div><h1 className="text-2xl font-bold text-white">O meu perfil</h1><p className="text-slate-400">A sua conta e preferências</p></div>
      <div className="card p-5 space-y-3 text-sm">
        <div className="flex justify-between"><span className="text-slate-400">Nome</span><b className="text-white">{user.name}</b></div>
        <div className="flex justify-between"><span className="text-slate-400">Email</span><b className="text-white">{user.email}</b></div>
        <div className="flex justify-between"><span className="text-slate-400">Perfil de acesso</span><b className="text-white">{user.role}</b></div>
        <div className="flex justify-between items-center"><span className="text-slate-400">Idioma</span><LangToggle /></div></div>
      <div className="card p-5 space-y-3"><h2 className="font-semibold text-white">Palavra-passe</h2><p className="text-sm text-slate-400">Enviamos um email com um link para definir uma nova palavra-passe.</p>
        <button className="btn" onClick={async () => { await reset(user.email); setMsg('Email enviado para ' + user.email + '.'); }}>Enviar email de alteração</button>{msg && <p className="text-sm text-em-400">{msg}</p>}</div>
    </div>
  );
}
