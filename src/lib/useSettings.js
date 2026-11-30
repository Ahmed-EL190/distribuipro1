import { useEffect, useState } from 'react'
import { doc, onSnapshot } from 'firebase/firestore'
import { db } from '../firebase'

const DEFAULT_SETTINGS = {
  companyName: 'Distribuidora Exemplo, Lda.',
  nif: '',
  phone: '',
  email: '',
  address: '',
  province: 'Luanda',
  municipality: 'Talatona',
  paymentTermsDays: 30,
  monthlySalesTarget: 0,
  allowNegativeStock: false,
  paymentMethods: ['Dinheiro', 'Transferência Bancária', 'Multicaixa', 'POS', 'Outro'],
}

export function useSettings() {
  const [settings, setSettings] = useState(DEFAULT_SETTINGS)
  useEffect(() => {
    if (!db) return
    return onSnapshot(
      doc(db, 'settings', 'company'),
      (snapshot) => setSettings({ ...DEFAULT_SETTINGS, ...(snapshot.data() || {}) }),
      (error) => console.warn('settings:', error.code),
    )
  }, [])
  return { settings }
}
