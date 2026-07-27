import { AsyncLocalStorage } from 'node:async_hooks';
import type { PrismaClient } from './generated/client.js';

/**
 * Cliente valido dentro de una transaccion: el mismo Prisma menos las
 * operaciones que no tienen sentido ahi adentro.
 */
export type PrismaTransactionClient = Omit<
  PrismaClient,
  '$connect' | '$disconnect' | '$transaction' | '$extends' | '$on' | '$use'
>;

/**
 * Resuelve que cliente Prisma debe usar un repositorio: el transaccional si hay
 * una transaccion en curso, o el de la conexion raiz si no la hay.
 *
 * Se resuelve con AsyncLocalStorage y no pasando `tx` por parametro a proposito:
 * de la otra forma, la firma de cada metodo de cada repositorio tendria que
 * arrastrar un parametro de infraestructura, y bastaria olvidarlo una sola vez
 * para que una escritura quede fuera de la transaccion. Con este mecanismo,
 * olvidarse es imposible.
 */
export class PrismaContext {
  private readonly storage = new AsyncLocalStorage<PrismaTransactionClient>();

  constructor(private readonly root: PrismaClient) {}

  get client(): PrismaTransactionClient {
    return this.storage.getStore() ?? this.root;
  }

  /** Solo lo usa el UnitOfWork. Ningun otro modulo debe llamarlo. */
  runWithTransaction<T>(tx: PrismaTransactionClient, work: () => Promise<T>): Promise<T> {
    return this.storage.run(tx, work);
  }

  get isInTransaction(): boolean {
    return this.storage.getStore() !== undefined;
  }
}
