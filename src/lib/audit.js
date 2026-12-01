import { collection, doc, setDoc, serverTimestamp } from 'firebase/firestore';
import { db } from '../firebase';
// Fire-and-forget: the audit trail must never block or break the action itself.
export function logAudit(user, action, entity, id, detail = '') {
  if (!db || !user) return;
  setDoc(doc(collection(db, 'auditLog')), { at: new Date().toISOString(), uid: user.uid, user: user.name, role: user.role, action, entity, id: id || '', detail: String(detail).slice(0, 300), createdAt: serverTimestamp() }).catch(() => {});
}
