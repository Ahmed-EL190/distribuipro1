import { doc, runTransaction } from 'firebase/firestore';
import { db } from '../firebase';
const local = {};
// Atomic counter: two people saving at the same moment never get the same number.
export async function nextNumber(name, seed = 0) {
  if (!db) { local[name] = (local[name] ?? seed) + 1; return local[name]; }
  return runTransaction(db, async tx => {
    const ref = doc(db, 'counters', name), s = await tx.get(ref);
    const v = (s.exists() ? s.data().value : seed) + 1;
    tx.set(ref, { value: v });
    return v;
  });
}

// Like nextNumber, but never blocks the rep: without a connection it uses a temporary OFF- number.
export async function safeNumber(name, seed = 0) {
  const temp = () => 'OFF-' + Date.now().toString(36).toUpperCase();
  if (db && !navigator.onLine) return temp();
  try { return await Promise.race([nextNumber(name, seed), new Promise((_, rej) => setTimeout(() => rej(new Error('timeout')), 5000))]); }
  catch { return temp(); }
}
