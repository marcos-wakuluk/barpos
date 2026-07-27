import { createWriteStream, readdirSync, statSync, unlinkSync, type WriteStream } from 'node:fs';
import { join } from 'node:path';
import { LogLevel, type LogContext, type Logger, type LogLevelName } from '../../kernel/logger.js';
import { ensureDir } from '../fs/atomic-file.js';
import { formatRecord } from './log-record.js';

export interface FileLoggerOptions {
  readonly dir: string;
  readonly level: LogLevelName;
  readonly maxFileSizeMb: number;
  readonly retentionDays: number;
  readonly console: boolean;
}

const FILE_PREFIX = 'barpos-';
const FILE_EXT = '.log';
const MS_PER_DAY = 86_400_000;

/**
 * Logger estructurado sin dependencias (ADR-018).
 *
 * `pino` resuelve esto muy bien fuera de Electron, pero sus transports corren en
 * un worker que carga un archivo por ruta, y empaquetado esa ruta cae dentro del
 * app.asar, que no es un filesystem real. Falla solo en produccion. 150 lineas
 * propias son mas baratas que depurar eso en la PC de un cliente.
 */
export class FileLogger implements Logger {
  private stream: WriteStream | null = null;
  private currentDay = '';
  private currentBytes = 0;
  private rotationIndex = 0;

  constructor(
    private readonly options: FileLoggerOptions,
    private readonly bindings: LogContext = {},
  ) {
    ensureDir(options.dir);
  }

  trace(message: string, context?: LogContext): void {
    this.write('trace', message, context);
  }
  debug(message: string, context?: LogContext): void {
    this.write('debug', message, context);
  }
  info(message: string, context?: LogContext): void {
    this.write('info', message, context);
  }
  warn(message: string, context?: LogContext): void {
    this.write('warn', message, context);
  }
  error(message: string, error?: unknown, context?: LogContext): void {
    this.write('error', message, context, error);
  }

  child(bindings: LogContext): Logger {
    const child = new FileLogger(this.options, { ...this.bindings, ...bindings });
    child.adopt(this);
    return child;
  }

  /** Los hijos comparten el stream del padre: un unico descriptor por proceso. */
  private adopt(parent: FileLogger): void {
    this.stream = parent.stream;
    this.currentDay = parent.currentDay;
  }

  private write(level: LogLevelName, message: string, context?: LogContext, error?: unknown): void {
    if (LogLevel[level] < LogLevel[this.options.level]) {
      return;
    }

    const time = new Date();
    const line = formatRecord({
      level,
      message,
      time,
      bindings: this.bindings,
      ...(context === undefined ? {} : { context }),
      ...(error === undefined ? {} : { error }),
    });

    if (this.options.console) {
      process.stdout.write(line);
    }

    try {
      this.ensureStream(time).write(line);
      this.currentBytes += Buffer.byteLength(line);
    } catch (writeError) {
      // Si el log falla, la aplicacion sigue. Nunca al reves.
      process.stderr.write(`[logger] ${String(writeError)}\n`);
    }
  }

  private ensureStream(time: Date): WriteStream {
    const day = time.toISOString().slice(0, 10);
    const maxBytes = this.options.maxFileSizeMb * 1024 * 1024;

    if (this.stream !== null && day === this.currentDay && this.currentBytes < maxBytes) {
      return this.stream;
    }

    if (day !== this.currentDay) {
      this.rotationIndex = 0;
      this.prune(time);
    } else {
      this.rotationIndex += 1;
    }

    this.stream?.end();
    this.currentDay = day;
    this.currentBytes = 0;

    const suffix = this.rotationIndex === 0 ? '' : `.${String(this.rotationIndex)}`;
    const file = join(this.options.dir, `${FILE_PREFIX}${day}${suffix}${FILE_EXT}`);
    this.stream = createWriteStream(file, { flags: 'a', encoding: 'utf8' });
    this.stream.on('error', (e) => process.stderr.write(`[logger] ${e.message}\n`));
    return this.stream;
  }

  /** Borra los logs mas viejos que la retencion configurada. */
  private prune(now: Date): void {
    const cutoff = now.getTime() - this.options.retentionDays * MS_PER_DAY;
    try {
      for (const name of readdirSync(this.options.dir)) {
        if (!name.startsWith(FILE_PREFIX) || !name.endsWith(FILE_EXT)) {
          continue;
        }
        const path = join(this.options.dir, name);
        if (statSync(path).mtimeMs < cutoff) {
          unlinkSync(path);
        }
      }
    } catch (error) {
      process.stderr.write(`[logger] prune: ${String(error)}\n`);
    }
  }

  close(): void {
    this.stream?.end();
    this.stream = null;
  }
}
