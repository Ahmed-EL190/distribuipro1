import { useEffect, useState } from 'react';
import { collection, onSnapshot, addDoc, updateDoc, doc, serverTimestamp } from 'firebase/firestore';
import { db } from '../firebase';
// Uses Firestore when configured; otherwise in-memory demo data.
export function useCollection(name, demo) {
  const [items, setItems] = useState(db ? [] : demo);
  useEffect(() => {
    if (!db) return;
    return onSnapshot(collection(db, name), s => setItems(s.docs.map(d => ({ id: d.id, ...d.data() }))));
  }, [name]);
  const add = async v => db ? addDoc(collection(db, name), { ...v, createdAt: serverTimestamp() }) : setItems(p => [{ id: 'l' + Date.now(), ...v }, ...p]);
  const update = async (id, v) => db ? updateDoc(doc(db, name, id), v) : setItems(p => p.map(i => i.id === id ? { ...i, ...v } : i));
  return { items, add, update };
}
