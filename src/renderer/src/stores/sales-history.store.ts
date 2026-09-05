import { create } from 'zustand';
import type { LastSale } from '../features/pos/ticket.js';

interface SalesHistoryState {
  /** Ventas del turno, mas reciente primero. */
  readonly sales: readonly LastSale[];
  readonly addSale: (sale: LastSale) => void;
  readonly markVoided: (saleId: string) => void;
  readonly reset: () => void;
}

/**
 * Historial de ventas del turno, fuera del componente de la pantalla de venta.
 *
 * Antes vivia como `useState` dentro de `usePosActions`, asi que se perdia
 * cada vez que se navegaba a otra pestana y se volvia (el componente se
 * desmonta y remonta). El operador necesita ver todo lo que vendio en el
 * turno aunque haya ido a otra pantalla, asi que este estado tiene que vivir
 * arriba del ciclo de vida de `PosPage`.
 */
export const useSalesHistoryStore = create<SalesHistoryState>((set) => ({
  sales: [],
  addSale: (sale) => {
    set((state) => ({ sales: [sale, ...state.sales] }));
  },
  markVoided: (saleId) => {
    set((state) => ({
      sales: state.sales.map((s) => (s.id === saleId ? { ...s, voided: true } : s)),
    }));
  },
  reset: () => {
    set({ sales: [] });
  },
}));
