import { useEffect, useState } from 'react';
import { collection, onSnapshot, setDoc, updateDoc, doc, query, where, orderBy, limit, serverTimestamp } from 'firebase/firestore';
import { db } from '../firebase';
import { useAuth } from '../auth/AuthContext';
import { logAudit } from './audit';

// Who may read what. 1 = everything; [field, userProp] = only documents whose field equals the user's prop.
// Firestore rules are not filters, so a VENDEDOR must ask for exactly their own documents.
const ALL = { ADMIN: 1, GERENTE: 1, FINANCEIRO: 1, ARMAZEM: 1, VENDEDOR: 1 };
const POLICY = {
  users: { ADMIN: 1 },
  auditLog: { ADMIN: 1 },
  customers: { ADMIN: 1, GERENTE: 1, FINANCEIRO: 1, VENDEDOR: ['rep', 'name'] },
  orders: { ADMIN: 1, GERENTE: 1, FINANCEIRO: 1, ARMAZEM: 1, VENDEDOR: ['rep', 'name'] },
  products: ALL, productImages: ALL, representatives: ALL, stockMovements: ALL,
  visits: { ADMIN: 1, GERENTE: 1, FINANCEIRO: 1, VENDEDOR: ['repUid', 'uid'] },
  routes: { ADMIN: 1, GERENTE: 1, VENDEDOR: ['rep', 'name'] },
  payments: { ADMIN: 1, GERENTE: 1, FINANCEIRO: 1, VENDEDOR: ['repUid', 'uid'] },
  deliveries: { ADMIN: 1, GERENTE: 1, ARMAZEM: 1, FINANCEIRO: 1 },
  cashRegisters: { ADMIN: 1, GERENTE: 1, FINANCEIRO: 1 },
  cashTransactions: { ADMIN: 1, GERENTE: 1, FINANCEIRO: 1 },
};

const AUDITED = new Set(['customers', 'products', 'orders', 'payments', 'representatives', 'users', 'deliveries', 'cashRegisters', 'cashTransactions']);

// Uses Firestore when configured; otherwise in-memory demo data. `max` = newest N documents only.
export function useCollection(name, demo, max = 0) {
  const { user } = useAuth() || {};
  const pol = db && POLICY[name] ? POLICY[name][user?.role] : 1;
  const scope = Array.isArray(pol) ? pol : null;
  const val = scope ? user[scope[1]] : null;
  const [items, setItems] = useState(db ? [] : demo);
  useEffect(() => {
    if (!db || !name) return;
    if (!pol) { setItems([]); return; }
    const ref = collection(db, name);
    const base = scope ? query(ref, where(scope[0], '==', val)) : ref;
    const q = max ? query(base, orderBy('createdAt', 'desc'), limit(max)) : base;
    return onSnapshot(q, s => setItems(s.docs.map(d => ({ id: d.id, ...d.data() }))), e => console.warn(name + ':', e.code));
  }, [name, !!pol, scope && scope[0], val, max]);
  // Offline, Firestore keeps the write in its local queue and only confirms later, so we must not wait for the server.
  const add = async v => db ? (async () => { const ref = doc(collection(db, name)); const p = setDoc(ref, { ...v, createdAt: serverTimestamp() }); if (!navigator.onLine) p.catch(e => console.warn(e.code)); else await p; if (AUDITED.has(name)) logAudit(user, 'Criar', name, ref.id, v.name || v.number || v.customer || ''); return ref; })() : (() => { const id = 'l' + Date.now() + Math.random().toString(36).slice(2, 5); setItems(p => [{ id, ...v }, ...p]); return { id }; })();
  const update = async (id, v) => db ? (() => { if (AUDITED.has(name)) logAudit(user, 'Editar', name, id, Object.keys(v).join(', ')); const p = updateDoc(doc(db, name, id), v); if (!navigator.onLine) { p.catch(e => console.warn(e.code)); return; } return p; })() : setItems(p => p.map(i => i.id === id ? { ...i, ...v } : i));
  return { items, add, update };
}
