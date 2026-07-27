/**
 * Catalogo inicial de una barra de boliche argentina.
 *
 * Los colores salen de la paleta del design system (docs/08) y estan elegidos
 * para distinguirse entre si a media luz. Son un punto de partida: el cliente los
 * ajusta en la pantalla de catalogo.
 */
export interface DefaultCategory {
  readonly name: string;
  readonly color: string;
  readonly icon: string;
  readonly sortOrder: number;
}

export const DEFAULT_CATEGORIES: readonly DefaultCategory[] = [
  { name: 'Tragos', color: '#e11d48', icon: 'glass-cocktail', sortOrder: 0 },
  { name: 'Cervezas', color: '#f59e0b', icon: 'beer', sortOrder: 1 },
  { name: 'Shots', color: '#8b5cf6', icon: 'glass-shot', sortOrder: 2 },
  { name: 'Gaseosas', color: '#0ea5e9', icon: 'bottle', sortOrder: 3 },
  { name: 'Sin alcohol', color: '#10b981', icon: 'cup', sortOrder: 4 },
  { name: 'Promociones', color: '#ec4899', icon: 'star', sortOrder: 5 },
];

export const DEFAULT_TICKET_TEMPLATE = {
  name: 'Ticket estandar',
  header: 'BAR POS\n',
  footer: '\nGracias por su compra\n',
} as const;
