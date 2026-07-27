import type { AppError } from '../kernel/errors.js';
import type { Result } from '../kernel/result.js';

/**
 * Contrato de caso de uso. Deliberadamente ignora quien lo invoca:
 * hoy es un handler IPC, manana puede ser un endpoint HTTP o un job de sync.
 * Esa indiferencia es toda la preparacion para cloud que hace falta hoy.
 */
export interface UseCase<TInput, TOutput, TError extends AppError = AppError> {
  execute(input: TInput): Promise<Result<TOutput, TError>>;
}

/** Caso de uso sincronico. Habilitado por better-sqlite3 (ADR-003). */
export interface SyncUseCase<TInput, TOutput, TError extends AppError = AppError> {
  execute(input: TInput): Result<TOutput, TError>;
}
