import type { AuthSession } from '@core/features/auth/application/auth-session.js';
import type { Clock } from '@core/shared/kernel/clock.js';
import type { Logger } from '@core/shared/kernel/logger.js';

export type SessionEndReason = 'logout' | 'inactivity';

/**
 * Estado de sesion del puesto. Vive en el proceso principal, nunca en el renderer.
 *
 * DECISION IMPORTANTE: la sesion **no sobrevive al reinicio de la aplicacion**.
 * Persistirla en disco significaria que, tras un cuelgue a las 4 AM, la app
 * vuelve abierta con el usuario del turno anterior y cualquiera que pase queda
 * operando con sus permisos. En una barra, donde la maquina esta a la vista de
 * todos, eso es un agujero real. Lo que si se recuerda es el ultimo usuario,
 * para prellenar el login: comodidad sin credencial.
 *
 * El bloqueo por inactividad cubre el otro caso: el cajero se va y deja la
 * pantalla abierta.
 */
export class SessionManager {
  private current: AuthSession | null = null;
  private lastActivityMs = 0;
  private lastUsername: string | null = null;

  constructor(
    private readonly clock: Clock,
    private readonly logger: Logger,
    private readonly onEnd: (reason: SessionEndReason, session: AuthSession) => void,
  ) {}

  start(session: AuthSession): void {
    this.current = session;
    this.lastUsername = session.username;
    this.touch();
    this.logger.info('Sesion iniciada', { username: session.username, role: session.roleName });
  }

  get(): AuthSession | null {
    return this.current;
  }

  get isActive(): boolean {
    return this.current !== null;
  }

  get suggestedUsername(): string | null {
    return this.lastUsername;
  }

  /** Marca actividad. Lo llama el middleware IPC en cada invocacion. */
  touch(): void {
    this.lastActivityMs = this.clock.monotonicMs();
  }

  /** Refresca la sesion tras un cambio de PIN, sin obligar a re-loguearse. */
  refresh(patch: Partial<AuthSession>): AuthSession | null {
    if (this.current === null) {
      return null;
    }
    this.current = { ...this.current, ...patch };
    return this.current;
  }

  end(reason: SessionEndReason): AuthSession | null {
    const ended = this.current;
    if (ended === null) {
      return null;
    }

    this.current = null;
    this.logger.info('Sesion finalizada', { username: ended.username, reason });
    this.onEnd(reason, ended);
    return ended;
  }

  /** Cierra la sesion si se supero el tiempo de inactividad. `0` desactiva. */
  enforceIdleTimeout(idleMinutes: number): void {
    if (this.current === null || idleMinutes <= 0) {
      return;
    }

    const idleMs = this.clock.monotonicMs() - this.lastActivityMs;
    if (idleMs >= idleMinutes * 60_000) {
      this.end('inactivity');
    }
  }
}
