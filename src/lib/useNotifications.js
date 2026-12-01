import { useState } from 'react';
import { useAuth } from '../auth/AuthContext';
import { useCollection } from './useCollection';
import { orders as dO, products as dP, reps as dR } from '../data/demo';
import { paidOf } from '../pages/Collections';
import { kz } from './format';
import { useSettings } from './useSettings';

// Alerts are computed from live data; only the read/unread state is stored (per user, in this browser).
export function useNotifications() {
  const { user } = useAuth();
  const { items: products } = useCollection('products', dP);
  const { items: orders } = useCollection('orders', dO);
  const { items: dels } = useCollection('deliveries', []);
  const { items: regs } = useCollection('cashRegisters', []);
  const { items: reps } = useCollection('representatives', dR);
  const { items: visits } = useCollection('visits', []);
  const { settings } = useSettings();
  const terms = +settings.paymentTermsDays || 30;
  const key = 'dp-read:' + user.uid;
  const [read, setRead] = useState(() => { try { return JSON.parse(localStorage.getItem(key) || '[]'); } catch { return []; } });
  const persist = r => { setRead(r); try { localStorage.setItem(key, JSON.stringify(r)); } catch { /* storage unavailable */ } };
  const today = new Date().toISOString().slice(0, 10), now = new Date();
  const target = +settings.monthlySalesTarget || 0, boss = ['ADMIN', 'GERENTE'].includes(user.role);
  const monthSales = orders.filter(o => o.status !== 'Cancelado' && (o.date || '').startsWith(today.slice(0, 7))).reduce((s, o) => s + (+o.total || 0), 0);
  const list = [
    ...products.filter(p => +p.stock <= 0).map(p => ({ id: 'out:' + p.id, type: 'Stock', text: `Sem stock: ${p.name}`, link: '/stock' })),
    ...products.filter(p => +p.stock > 0 && +p.stock <= +p.minStock).map(p => ({ id: 'low:' + p.id, type: 'Stock', text: `Stock baixo: ${p.name} (${p.stock} un., mínimo ${p.minStock})`, link: '/stock' })),
    ...orders.filter(o => o.status !== 'Cancelado' && o.date && o.total - paidOf(o) > 0 && new Date(new Date(o.date).getTime() + terms * 864e5) < now).map(o => ({ id: 'debt:' + o.id, type: 'Dívidas', text: `Dívida vencida: ${o.customer} — ${kz(o.total - paidOf(o))}`, link: '/cobrancas' })),
    ...orders.filter(o => o.status === 'Novo').map(o => ({ id: 'new:' + o.id, type: 'Pedidos', text: `Novo pedido ${o.number} de ${o.customer}`, link: '/pedidos' })),
    ...dels.filter(d => ['Pendente', 'Em Preparação'].includes(d.status)).map(d => ({ id: 'del:' + d.id, type: 'Entregas', text: `Entrega pendente ${d.number} — ${d.customer}`, link: '/entregas' })),
    ...reps.filter(r => r.status === 'Em Rota' && !visits.some(v => v.rep === r.name && (v.date || '').startsWith(today))).map(r => ({ id: 'route:' + r.id + today, type: 'Rotas', text: `${r.name} ainda não iniciou visitas hoje`, link: '/visitas' })),
    ...regs.filter(r => r.status === 'Fechada' && r.difference).map(r => ({ id: 'cash:' + r.id, type: 'Caixa', text: `Diferença de caixa em ${r.date}: ${kz(r.difference)}`, link: '/caixa' })),
    ...(boss && target > 0 && monthSales >= target ? [{ id: 'target:' + today.slice(0, 7), type: 'Metas', text: 'Meta de vendas do mês atingida: ' + kz(monthSales), link: '/' }] : []),
  ].map(n => ({ ...n, read: read.includes(n.id) }));
  return { list, unread: list.filter(n => !n.read).length, mark: id => persist([...new Set([...read, id])]), markAll: () => persist(list.map(n => n.id)) };
}
