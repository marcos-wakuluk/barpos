import { ConflictError } from '../../kernel/errors.js';
import type { UnitOfWork } from '../../application/unit-of-work.js';
import type { PrismaContext } from './prisma-context.js';
import type { PrismaClient } from './generated/client.js';

/**
 * Implementacion del puerto UnitOfWork sobre Prisma.
 *
 * `durable` eleva synchronous a FULL solo para el commit que lo pide. Cuesta uno
 * o dos milisegundos en SSD y es exactamente lo que evita perder la ultima venta
 * ante un corte de energia (riesgo R-02). El PRAGMA se aplica FUERA de la
 * transaccion porque SQLite lo ignora si esta adentro.
 */
export class PrismaUnitOfWork implements UnitOfWork {
  constructor(
    private readonly prisma: PrismaClient,
    private readonly context: PrismaContext,
  ) {}

  async run<T>(work: () => Promise<T>, options: { durable?: boolean } = {}): Promise<T> {
    if (this.context.isInTransaction) {
      // Anidar transacciones en SQLite requiere savepoints y complica el rollback
      // parcial. Se prohibe explicitamente en vez de fallar de forma silenciosa.
      throw new ConflictError(
        'UOW_NESTED_TRANSACTION',
        'No se pueden anidar transacciones: revisa la composicion de casos de uso',
      );
    }

    if (options.durable !== true) {
      return this.execute(work);
    }

    await this.prisma.$executeRawUnsafe('PRAGMA synchronous = FULL;');
    try {
      return await this.execute(work);
    } finally {
      await this.prisma.$executeRawUnsafe('PRAGMA synchronous = NORMAL;');
    }
  }

  private execute<T>(work: () => Promise<T>): Promise<T> {
    return this.prisma.$transaction((tx) => this.context.runWithTransaction(tx, work));
  }
}
