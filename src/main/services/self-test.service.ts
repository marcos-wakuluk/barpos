import type { SelfTestReport, SelfTestStep } from '@contracts/dto/system.dto.js';
import type { AppContext } from '../bootstrap/app-context.js';

const SELF_TEST_KEY = '__selftest__';

/**
 * Prueba de humo de la persistencia, ejecutable desde la UI.
 *
 * Es el criterio de salida del Sprint 0 convertido en boton: escribe, lee,
 * transacciona y borra contra la base real. Si esto pasa en la PC del cliente,
 * el riesgo R-01 (empaquetado de Prisma en Electron) esta cerrado ahi.
 */
export class SelfTestService {
  constructor(private readonly context: AppContext) {}

  async run(): Promise<SelfTestReport> {
    const startedAt = Date.now();
    const steps = await this.runSteps();

    return {
      ok: steps.every((s) => s.ok),
      totalMs: Date.now() - startedAt,
      steps,
    };
  }

  private async runSteps(): Promise<SelfTestStep[]> {
    const steps: SelfTestStep[] = [];

    steps.push(
      await this.step('Conexion Prisma', async () => {
        const rows = await this.context.database.prisma.$queryRawUnsafe<{ v: string }[]>(
          'SELECT sqlite_version() AS v;',
        );
        return `SQLite ${rows[0]?.v ?? '?'}`;
      }),
    );

    steps.push(
      await this.step('Escritura', async () => {
        await this.context.database.prisma.setting.upsert({
          where: { key: SELF_TEST_KEY },
          create: { key: SELF_TEST_KEY, value: new Date().toISOString() },
          update: { value: new Date().toISOString() },
        });
        return 'Fila escrita en settings';
      }),
    );

    steps.push(
      await this.step('Lectura', async () => {
        const row = await this.context.database.prisma.setting.findUnique({
          where: { key: SELF_TEST_KEY },
        });
        if (row === null) {
          throw new Error('No se pudo releer la fila recien escrita');
        }
        return `Valor: ${row.value}`;
      }),
    );

    steps.push(
      await this.step('Transaccion con rollback', async () => {
        const { prisma } = this.context.database;
        try {
          await prisma.$transaction(async (tx) => {
            await tx.setting.update({ where: { key: SELF_TEST_KEY }, data: { value: 'ROLLBACK' } });
            throw new Error('rollback intencional');
          });
        } catch {
          // Esperado: se fuerza el rollback a proposito.
        }
        const row = await prisma.setting.findUnique({ where: { key: SELF_TEST_KEY } });
        if (row?.value === 'ROLLBACK') {
          throw new Error('La transaccion no revirtio: la durabilidad no es confiable');
        }
        return 'El rollback revierte correctamente';
      }),
    );

    steps.push(
      await this.step('Limpieza', async () => {
        await this.context.database.prisma.setting.delete({ where: { key: SELF_TEST_KEY } });
        return 'Fila de prueba eliminada';
      }),
    );

    return steps;
  }

  private async step(name: string, work: () => Promise<string>): Promise<SelfTestStep> {
    const startedAt = performance.now();
    try {
      const detail = await work();
      return { name, ok: true, durationMs: performance.now() - startedAt, detail };
    } catch (error) {
      this.context.logger.error('Autodiagnostico fallido', error, { step: name });
      return {
        name,
        ok: false,
        durationMs: performance.now() - startedAt,
        detail: error instanceof Error ? error.message : String(error),
      };
    }
  }
}
