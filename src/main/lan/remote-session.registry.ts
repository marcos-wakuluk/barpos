import crypto from 'node:crypto';
import type { AuthSession } from '@core/features/auth/application/auth-session.js';

/**
 * Sesiones de los puestos CLIENT conectados por LAN.
 *
 * `SessionManager` (main/session) alcanza para el puesto local porque hay un
 * solo usuario operando esa maquina a la vez. El servidor LAN es distinto: en
 * un mismo momento puede haber un cajero en la barra 1 y un barman en la
 * barra 2, cada uno con su propia sesion. Por eso esto es un mapa por token y
 * no un valor unico.
 *
 * Vive solo en memoria: si el servidor se reinicia, todos los puestos
 * reconectan con un nuevo login. Es aceptable — un reinicio del servidor LAN
 * ya es un evento visible para todos, a diferencia de perder la sesion local.
 */
export class RemoteSessionRegistry {
  private readonly sessions = new Map<string, AuthSession>();

  register(session: AuthSession): string {
    const token = crypto.randomUUID();
    this.sessions.set(token, session);
    return token;
  }

  resolve(token: string | null): AuthSession | null {
    if (token === null || token.trim() === '') {
      return null;
    }
    return this.sessions.get(token) ?? null;
  }

  /** Tras un cambio de PIN o de permisos: la proxima llamada ya ve la sesion nueva. */
  replace(token: string, session: AuthSession): void {
    if (this.sessions.has(token)) {
      this.sessions.set(token, session);
    }
  }

  revoke(token: string): void {
    this.sessions.delete(token);
  }

  get activeCount(): number {
    return this.sessions.size;
  }
}
