import { useEffect, useState } from 'react';
import { doc, onSnapshot } from 'firebase/firestore';
import { db } from '../firebase';
export const DEFAULT_SETTINGS = {
  paymentTermsDays: 30, monthlySalesTarget: 0, allowNegativeStock: false, commissionPct: 0,
  categories: ['Bebidas', 'Água', 'Refrigerantes', 'Sumos', 'Lácteos', 'Alimentação', 'Molhos', 'Higiene', 'Outros'],
  customerTypes: ['Supermercado', 'Minimercado', 'Mercearia', 'Restaurante', 'Bar', 'Hotel', 'Distribuidor', 'Outro'],
  paymentMethods: ['Dinheiro', 'Transferência Bancária', 'Multicaixa', 'POS', 'Outro'],
};
export function useSettings() {
  const [settings, setSettings] = useState(DEFAULT_SETTINGS);
  useEffect(() => {
    if (!db) return;
    return onSnapshot(doc(db, 'settings', 'company'), d => d.exists() && setSettings({ ...DEFAULT_SETTINGS, ...d.data() }), () => {});
  }, []);
  return { settings };
}
