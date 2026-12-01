import { Routes, Route, Navigate } from 'react-router-dom';
import { useAuth, can } from './auth/AuthContext';
import Layout from './components/Layout';
import Login from './pages/Login';
import Dashboard from './pages/Dashboard';
import CrudPage from './pages/CrudPage';
import Orders from './pages/Orders';
import Visits from './pages/Visits';
import FieldHome from './pages/FieldHome';
import Collections from './pages/Collections';
import Deliveries from './pages/Deliveries';
import Cash from './pages/Cash';
import Reports from './pages/Reports';
import Users from './pages/Users';
import Settings from './pages/Settings';
import Notifications from './pages/Notifications';
import CustomerDetail from './pages/CustomerDetail';
import RoutesPage from './pages/Routes';
import Stock from './pages/Stock';
import Audit from './pages/Audit';
import { configs } from './pages/configs';
function Guard({ k, children }) { const { user } = useAuth(); return can(user.role, k) ? children : <Navigate to="/" replace />; }
export default function App() {
  const { user, loading } = useAuth();
  if (loading) return <div className="min-h-screen grid place-items-center text-slate-400">A carregar…</div>;
  if (!user) return <Login />;
  return (
    <Layout>
      <Routes>
        <Route path="/" element={user.role === 'VENDEDOR' ? <FieldHome /> : <Dashboard />} />
        <Route path="/visitas" element={<Guard k="visitas"><Visits /></Guard>} />
        <Route path="/pedidos" element={<Guard k="pedidos"><Orders /></Guard>} />
        <Route path="/cobrancas" element={<Guard k="cobrancas"><Collections /></Guard>} />
        <Route path="/entregas" element={<Guard k="entregas"><Deliveries /></Guard>} />
        <Route path="/caixa" element={<Guard k="caixa"><Cash /></Guard>} />
        <Route path="/relatorios" element={<Guard k="relatorios"><Reports /></Guard>} />
        <Route path="/utilizadores" element={<Guard k="utilizadores"><Users /></Guard>} />
        <Route path="/definicoes" element={<Guard k="definicoes"><Settings /></Guard>} />
        <Route path="/notificacoes" element={<Notifications />} />
        <Route path="/clientes/:id" element={<Guard k="clientes"><CustomerDetail /></Guard>} />
        <Route path="/rotas" element={<Guard k="rotas"><RoutesPage /></Guard>} />
        <Route path="/auditoria" element={<Guard k="auditoria"><Audit /></Guard>} />
        <Route path="/stock" element={<Guard k="stock"><Stock /></Guard>} />
        {Object.entries(configs).filter(([k]) => k !== 'pedidos').map(([k, c]) => <Route key={k} path={'/' + k} element={<Guard k={k}><CrudPage cfg={c} /></Guard>} />)}
        <Route path="*" element={<Navigate to="/" replace />} />
      </Routes>
    </Layout>
  );
}
