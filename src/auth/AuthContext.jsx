import { createContext, useContext, useEffect, useState } from 'react';
import { onAuthStateChanged, signInWithEmailAndPassword, signOut, sendPasswordResetEmail, setPersistence, browserLocalPersistence, browserSessionPersistence } from 'firebase/auth';
import { doc, getDoc, setDoc } from 'firebase/firestore';
import { auth, db, configured } from '../firebase';
const Ctx = createContext(null);
export const useAuth = () => useContext(Ctx);
// UI guard per role; real enforcement lives in firestore.rules
export const ACCESS = {
  ADMIN: ['*'],
  GERENTE: ['painel','pedidos','clientes','produtos','stock','visitas','rotas','cobrancas','entregas','caixa','relatorios','vendedores','vendas'],
  VENDEDOR: ['painel','pedidos','clientes','produtos','stock','visitas','rotas','cobrancas'],
  ARMAZEM: ['painel','produtos','stock','entregas','pedidos'],
  FINANCEIRO: ['painel','pedidos','clientes','cobrancas','caixa','relatorios','vendas'],
};
export const can = (role, key) => (ACCESS[role] || []).some(k => k === '*' || k === key);
export function AuthProvider({ children }) {
  const [user, setUser] = useState(null);
  const [loading, setLoading] = useState(true);
  useEffect(() => {
    if (!configured) { setLoading(false); return; }
    return onAuthStateChanged(auth, async u => {
      if (!u) { setUser(null); setLoading(false); return; }
      const p = await getDoc(doc(db, 'users', u.uid));
      if (p.data()?.active === false) { await signOut(auth); setUser(null); setLoading(false); return; }
      setDoc(doc(db, 'users', u.uid), { lastLogin: new Date().toISOString() }, { merge: true }).catch(() => {});
      setUser({ uid: u.uid, email: u.email, name: p.data()?.name || u.email, role: p.data()?.role || 'VENDEDOR' });
      setLoading(false);
    });
  }, []);
  const login = async (email, pw, remember) => {
    if (!configured) return setUser({ uid: 'demo', email, name: 'Administrador', role: 'ADMIN' });
    await setPersistence(auth, remember ? browserLocalPersistence : browserSessionPersistence);
    await signInWithEmailAndPassword(auth, email, pw);
  };
  const logout = () => configured ? signOut(auth) : setUser(null);
  const reset = email => configured ? sendPasswordResetEmail(auth, email) : Promise.resolve();
  return <Ctx.Provider value={{ user, loading, login, logout, reset }}>{children}</Ctx.Provider>;
}
