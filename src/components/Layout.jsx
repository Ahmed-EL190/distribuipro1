import { useState, useEffect } from 'react';
import { NavLink, Link } from 'react-router-dom';
import { LayoutDashboard, ShoppingCart, Users, Package, UserRound, LogOut, Menu, X, Search, Bell, Truck, Boxes, MapPin, Wallet, Landmark, BarChart3, ShieldCheck, Settings as Cog, Route as RouteIcon, History, Receipt, UserCircle } from 'lucide-react';
import { useAuth, can } from '../auth/AuthContext';
import { useNotifications } from '../lib/useNotifications';
import GlobalSearch from './GlobalSearch';
import LangToggle from './LangToggle';
const nav = [['/', 'Painel Geral', LayoutDashboard, 'painel'], ['/vendas', 'Vendas', Receipt, 'vendas'], ['/pedidos', 'Pedidos', ShoppingCart, 'pedidos'], ['/clientes', 'Clientes', Users, 'clientes'], ['/produtos', 'Produtos', Package, 'produtos'], ['/visitas', 'Visitas', MapPin, 'visitas'], ['/rotas', 'Rotas', RouteIcon, 'rotas'], ['/stock', 'Stock', Boxes, 'stock'], ['/cobrancas', 'Cobranças', Wallet, 'cobrancas'], ['/entregas', 'Entregas', Truck, 'entregas'], ['/caixa', 'Caixa', Landmark, 'caixa'], ['/relatorios', 'Relatórios', BarChart3, 'relatorios'], ['/utilizadores', 'Utilizadores', ShieldCheck, 'utilizadores'], ['/definicoes', 'Definições', Cog, 'definicoes'], ['/auditoria', 'Auditoria', History, 'auditoria'], ['/perfil', 'O meu perfil', UserCircle, 'perfil'], ['/vendedores', 'Vendedores', UserRound, 'vendedores']];
export default function Layout({ children }) {
  const { user, logout } = useAuth();
  const [open, setOpen] = useState(false);
  const { unread } = useNotifications();
  const [online, setOnline] = useState(navigator.onLine);
  useEffect(() => { const on = () => setOnline(true), off = () => setOnline(false); addEventListener('online', on); addEventListener('offline', off); return () => { removeEventListener('online', on); removeEventListener('offline', off); }; }, []);
  // Mobile: tables become stacked cards, so each cell needs its column title (data-label).
  useEffect(() => {
    let raf = 0;
    const label = () => document.querySelectorAll('table').forEach(t => {
      const hs = [...t.querySelectorAll('thead th')].map(h => h.textContent.trim());
      t.querySelectorAll('tbody tr').forEach(tr => [...tr.children].forEach((td, i) => { if (hs[i] !== undefined && td.dataset.label !== hs[i]) td.dataset.label = hs[i]; }));
    });
    const obs = new MutationObserver(() => { cancelAnimationFrame(raf); raf = requestAnimationFrame(label); });
    obs.observe(document.body, { childList: true, subtree: true });
    label();
    return () => { obs.disconnect(); cancelAnimationFrame(raf); };
  }, []);
  const Side = (
    <aside className="w-64 h-full bg-navy-900 border-r border-white/5 flex flex-col p-4">
      <div className="flex items-center gap-2 px-2 py-3 mb-4"><Truck className="text-em-500" /><div><b className="text-white">Distribui<span className="text-em-500">Pro</span></b><div className="text-xs text-slate-400">Gestão de Distribuição</div></div></div>
      <nav className="flex-1 space-y-1">
        {nav.filter(n => n[3] === 'perfil' || can(user.role, n[3])).map(([to, label, Icon]) => (
          <NavLink key={to} to={to} end={to === '/'} onClick={() => setOpen(false)} className={({ isActive }) => `flex items-center gap-3 px-3 py-2.5 rounded-lg text-sm ${isActive ? 'bg-em-600/90 text-white' : 'text-slate-300 hover:bg-white/5'}`}><Icon size={18} />{label}</NavLink>
        ))}
      </nav>
      <div className="px-1 pb-3"><LangToggle full /></div>
      <button onClick={logout} className="flex items-center gap-3 px-3 py-2.5 text-sm text-slate-400 hover:text-white"><LogOut size={18} />Sair</button>
    </aside>
  );
  return (
    <div className="min-h-screen flex">
      <div className="hidden lg:block sticky top-0 h-screen no-print">{Side}</div>
      {open && <div className="fixed inset-0 z-40 lg:hidden flex"><div className="h-full">{Side}</div><div className="flex-1 bg-black/60" onClick={() => setOpen(false)} /></div>}
      <div className="flex-1 min-w-0">
        <header className="flex items-center gap-3 px-4 lg:px-8 h-16 border-b border-white/5 no-print">
          <button className="lg:hidden" aria-label="Menu" onClick={() => setOpen(o => !o)}>{open ? <X /> : <Menu />}</button>
          <GlobalSearch />
          <LangToggle />
          <Link to="/notificacoes" aria-label="Notificações" className="relative text-slate-400"><Bell size={20} />{unread > 0 && <span className="absolute -top-1.5 -right-1.5 bg-red-500 text-white text-[10px] rounded-full min-w-4 h-4 px-1 grid place-items-center">{unread}</span>}</Link>
          <Link to="/perfil" className="text-sm text-right hidden sm:block"><div className="text-white">{user.name}</div><div className="text-xs text-slate-400">{user.role}</div></Link>
        </header>
        {!online && <div className="no-print bg-amber-400/15 text-amber-200 text-sm px-4 py-2">Sem ligação à internet. Pedidos e visitas ficam guardados e são enviados quando a rede voltar. Cobranças e movimentos de stock precisam de internet.</div>}
        <main className="p-4 lg:p-8">{children}</main>
      </div>
    </div>
  );
}
