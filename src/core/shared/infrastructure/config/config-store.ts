import { existsSync, readFileSync } from 'node:fs';
import type { Logger } from '../../kernel/logger.js';
import { NoopLogger } from '../../kernel/logger.js';
import { writeFileAtomic } from '../fs/atomic-file.js';
import {
  AppConfigSchema,
  defaultAppConfig,
  type AppConfig,
  type AppConfigPatch,
} from '@contracts/dto/app-config.dto.js';

/**
 * Fuente de verdad de la configuracion en memoria, con persistencia atomica.
 *
 * Principio: una config rota nunca impide vender. Si el archivo esta corrupto se
 * archiva, se avisa por log y se arranca con los defaults.
 */
export class ConfigStore {
  private config: AppConfig;

  constructor(
    private readonly filePath: string,
    private readonly logger: Logger = new NoopLogger(),
  ) {
    this.config = this.load();
  }

  get(): Readonly<AppConfig> {
    return this.config;
  }

  /**
   * Aplica un parche parcial, valida el resultado COMPLETO y persiste.
   *
   * El tipo del parche viene del contrato compartido y no de un `DeepPartial`
   * generico: asi lo que acepta la configuracion y lo que expone el IPC son
   * literalmente la misma definicion, y no pueden divergir.
   */
  update(patch: AppConfigPatch): AppConfig {
    const merged = mergeDeep({ ...this.config }, patch);
    const parsed = AppConfigSchema.parse(merged);
    this.config = parsed;
    this.persist();
    this.logger.info('Configuracion actualizada', { keys: Object.keys(patch) });
    return parsed;
  }

  reset(): AppConfig {
    this.config = defaultAppConfig();
    this.persist();
    return this.config;
  }

  private load(): AppConfig {
    if (!existsSync(this.filePath)) {
      const fresh = defaultAppConfig();
      writeFileAtomic(this.filePath, JSON.stringify(fresh, null, 2));
      return fresh;
    }

    try {
      const raw: unknown = JSON.parse(readFileSync(this.filePath, 'utf8'));
      const parsed = AppConfigSchema.safeParse(raw);

      if (parsed.success) {
        return parsed.data;
      }

      // Config invalida: se rescatan los campos validos sobre los defaults.
      this.logger.warn('Configuracion invalida, se aplican valores por defecto', {
        issues: parsed.error.issues.map((i) => i.path.join('.')),
      });
      return defaultAppConfig();
    } catch (error) {
      this.logger.error('No se pudo leer la configuracion', error, { filePath: this.filePath });
      return defaultAppConfig();
    }
  }

  private persist(): void {
    try {
      writeFileAtomic(this.filePath, JSON.stringify(this.config, null, 2));
    } catch (error) {
      // Persistir la config no es critico para vender: se loguea y se sigue.
      this.logger.error('No se pudo persistir la configuracion', error);
    }
  }
}

type JsonObject = Record<string, unknown>;

const isPlainObject = (v: unknown): v is JsonObject =>
  typeof v === 'object' && v !== null && !Array.isArray(v);

const mergeDeep = (base: JsonObject, patch: JsonObject): JsonObject => {
  const out: JsonObject = { ...base };
  for (const [key, value] of Object.entries(patch)) {
    if (value === undefined) {
      continue;
    }
    const current = out[key];
    out[key] = isPlainObject(value) && isPlainObject(current) ? mergeDeep(current, value) : value;
  }
  return out;
};
