import { z } from 'zod';
import {
  ArchiveCategoryInputSchema,
  ArchiveProductInputSchema,
  CategorySummarySchema,
  ChangePriceInputSchema,
  CreateCategoryInputSchema,
  CreateProductInputSchema,
  ProductSummarySchema,
  UpdateCategoryInputSchema,
  UpdateProductInputSchema,
  UpdateStockInputSchema,
} from '../dto/catalog.dto.js';
import {
  AddMovementInputSchema,
  CashPeekSchema,
  CashSessionCloseResultSchema,
  CashSessionSummarySchema,
  CloseCashSessionInputSchema,
  ForceCloseSessionInputSchema,
  MovementSummarySchema,
  OpenCashSessionInputSchema,
} from '../dto/cash-session.dto.js';
import {
  RegisterSaleInputSchema,
  SaleSummarySchema,
  VoidSaleInputSchema,
} from '../dto/sales.dto.js';
import { AUTHENTICATED, requires, type IpcAccess } from './access.js';

interface IpcProcedure {
  readonly input: z.ZodType;
  readonly output: z.ZodType;
  readonly access: IpcAccess;
}

/**
 * Canales del camino de venta: catalogo, caja y ventas.
 *
 * Separado de `contract.ts` solo para no exceder el limite de lineas por
 * archivo del linter; es parte del mismo contrato y se fusiona alli.
 */
export const posContract = {
  // ── Catalogo ───────────────────────────────────────────────────────────
  'catalog.categories.list': {
    input: z.void(),
    output: z.array(CategorySummarySchema),
    access: requires('catalog.read'),
  },
  'catalog.categories.create': {
    input: CreateCategoryInputSchema,
    output: CategorySummarySchema,
    access: requires('catalog.write'),
  },
  'catalog.categories.update': {
    input: UpdateCategoryInputSchema,
    output: CategorySummarySchema,
    access: requires('catalog.write'),
  },
  'catalog.categories.archive': {
    input: ArchiveCategoryInputSchema,
    output: CategorySummarySchema,
    access: requires('catalog.write'),
  },
  'catalog.products.list': {
    input: z.void(),
    output: z.array(ProductSummarySchema),
    access: requires('catalog.read'),
  },
  'catalog.products.create': {
    input: CreateProductInputSchema,
    output: ProductSummarySchema,
    access: requires('catalog.write'),
  },
  'catalog.products.update': {
    input: UpdateProductInputSchema,
    output: ProductSummarySchema,
    access: requires('catalog.write'),
  },
  'catalog.products.updateStock': {
    input: UpdateStockInputSchema,
    output: ProductSummarySchema,
    access: requires('catalog.stock'),
  },
  'catalog.products.changePrice': {
    input: ChangePriceInputSchema,
    output: ProductSummarySchema,
    access: requires('catalog.price'),
  },
  'catalog.products.archive': {
    input: ArchiveProductInputSchema,
    output: ProductSummarySchema,
    access: requires('catalog.write'),
  },

  // ── Caja ───────────────────────────────────────────────────────────────
  'cash.session.current': {
    input: z.void(),
    output: CashSessionSummarySchema.nullable(),
    access: AUTHENTICATED,
  },
  'cash.session.open': {
    input: OpenCashSessionInputSchema,
    output: CashSessionSummarySchema,
    access: requires('cash.open'),
  },
  'cash.session.close': {
    input: CloseCashSessionInputSchema,
    output: CashSessionCloseResultSchema,
    access: requires('cash.close'),
  },
  'cash.session.peek': {
    input: z.void(),
    output: CashPeekSchema,
    access: AUTHENTICATED,
  },
  'cash.session.forceClose': {
    input: ForceCloseSessionInputSchema,
    output: CashSessionSummarySchema,
    access: requires('cash.forceClose'),
  },
  'cash.session.orphans': {
    input: z.void(),
    output: z.array(CashSessionSummarySchema),
    access: requires('cash.forceClose'),
  },
  'cash.movements.list': {
    input: z.void(),
    output: z.array(MovementSummarySchema),
    access: AUTHENTICATED,
  },
  'cash.movements.add': {
    input: AddMovementInputSchema,
    output: MovementSummarySchema,
    access: requires('cash.movement'),
  },

  // ── Ventas ─────────────────────────────────────────────────────────────
  'sales.register': {
    input: RegisterSaleInputSchema,
    output: SaleSummarySchema,
    access: requires('sale.register'),
  },
  'sales.void': {
    input: VoidSaleInputSchema,
    output: SaleSummarySchema,
    access: requires('sale.void.own'),
  },
} as const satisfies Record<string, IpcProcedure>;
