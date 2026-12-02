import { doc, writeBatch, serverTimestamp } from 'firebase/firestore';
import { db } from '../firebase';

// Sample data with fixed ids: loading twice overwrites the same documents instead of duplicating them.
const rep = (id, name, phone, target) => [id, { name, phone, status: 'Activo', target, sales: 0 }];
const cust = (id, name, type, zone, phone, repName, creditLimit) => [id, { name, type, zone, phone, rep: repName, creditLimit, address: zone + ', Luanda', active: true }];
const prod = (id, name, code, barcode, category, price, cost, stock, minStock, repStock = {}) => [id, { name, code, barcode, category, price, cost, stock, minStock, repStock, active: true }];

export const DEMO = {
  representatives: [
    rep('demo-r1', 'João Manuel', '+244 923 123 456', 3000000), rep('demo-r2', 'Paulo António', '+244 924 654 321', 2500000),
    rep('demo-r3', 'Manuel Pedro', '+244 925 789 012', 2500000), rep('demo-r4', 'Carlos Miguel', '+244 926 111 222', 2000000),
  ],
  customers: [
    cust('demo-c1', 'Minimercado Kiala', 'Minimercado', 'Maianga', '+244 923 111 000', 'João Manuel', 500000),
    cust('demo-c2', 'Loja da Maria', 'Mercearia', 'Talatona', '+244 924 223 000', 'Paulo António', 300000),
    cust('demo-c3', 'Merceria Nova', 'Mercearia', 'Benfica', '+244 925 789 000', 'Manuel Pedro', 200000),
    cust('demo-c4', 'Supermercado Angola', 'Supermercado', 'Talatona', '+244 927 555 000', 'Carlos Miguel', 2000000),
    cust('demo-c5', 'Restaurante Sabor do Mar', 'Restaurante', 'Ilha de Luanda', '+244 922 400 100', 'João Manuel', 400000),
    cust('demo-c6', 'Bar Chill', 'Bar', 'Viana', '+244 921 300 200', 'Paulo António', 150000),
  ],
  products: [
    prod('demo-p1', 'Água 1,5L', 'AG-15', '6001000000011', 'Água', 2000, 1400, 420, 100, { 'João Manuel': 40 }),
    prod('demo-p2', 'Água 5L', 'AG-50', '6001000000028', 'Água', 5500, 4000, 150, 50),
    prod('demo-p3', 'Sumo de Laranja 1L', 'SM-10', '6001000000035', 'Sumos', 5000, 3500, 210, 60, { 'João Manuel': 20 }),
    prod('demo-p4', 'Pepsi 33cl', 'PS-33', '6001000000042', 'Refrigerantes', 5000, 3600, 60, 80, { 'João Manuel': 30 }),
    prod('demo-p5', 'Refrigerante Laranja 33cl', 'RL-33', '6001000000059', 'Refrigerantes', 4500, 3200, 300, 80),
    prod('demo-p6', 'Maionese 500g', 'MA-50', '6001000000066', 'Molhos', 8000, 6100, 25, 40),
    prod('demo-p7', 'Ketchup 500g', 'KE-50', '6001000000073', 'Molhos', 7000, 5200, 90, 30),
    prod('demo-p8', 'Iogurte Natural 125g', 'IG-12', '6001000000080', 'Lácteos', 1500, 1000, 400, 120),
  ],
};

const need = () => { if (!db) throw new Error('O Firebase não está ligado. Esta função só funciona na versão online.'); };
export async function loadDemo() {
  need();
  const b = writeBatch(db);
  for (const [col, rows] of Object.entries(DEMO)) rows.forEach(([id, data]) => b.set(doc(db, col, id), { ...data, createdAt: serverTimestamp() }));
  await b.commit();
}
export async function removeDemo() {
  need();
  const b = writeBatch(db);
  for (const [col, rows] of Object.entries(DEMO)) rows.forEach(([id]) => b.delete(doc(db, col, id)));
  await b.commit();
}
