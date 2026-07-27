import type { UseCase } from '../../../../shared/application/use-case.js';
import type { UnitOfWork } from '../../../../shared/application/unit-of-work.js';
import type { AppError } from '../../../../shared/kernel/errors.js';
import { isErr, ok, type Result } from '../../../../shared/kernel/result.js';
import { ADMIN_USERNAME } from '../../domain/permissions.js';
import type { AuthSession } from '../auth-session.js';
import type { Authenticator, Credentials } from '../ports/authenticator.js';
import { SettingKey, type SettingsRepository } from '../ports/settings.repository.js';

export interface LoginDependencies {
  readonly authenticator: Authenticator;
  readonly settings: SettingsRepository;
  readonly unitOfWork: UnitOfWork;
}

/**
 * Inicio de sesion.
 *
 * Corre entero dentro de una transaccion porque escribe: contador de intentos,
 * posible rehash del PIN y registro de auditoria. Un login que audita pero no
 * actualiza el contador de fallos —o al reves— deja el bloqueo progresivo roto.
 */
export class LoginUseCase implements UseCase<Credentials, AuthSession> {
  constructor(private readonly deps: LoginDependencies) {}

  async execute(input: Credentials): Promise<Result<AuthSession, AppError>> {
    return this.deps.unitOfWork.run(async () => {
      const result = await this.deps.authenticator.verify(input);
      if (isErr(result)) {
        return result;
      }

      return ok({ ...result.value, mustChangePin: await this.mustChangePin(result.value) });
    });
  }

  /**
   * El administrador arranca con un PIN aleatorio escrito en un archivo de texto
   * (ver provisioning). Mientras no lo cambie, la UI se lo exige: ese archivo
   * queda en disco y es la credencial de toda la instalacion.
   */
  private async mustChangePin(session: AuthSession): Promise<boolean> {
    if (session.username !== ADMIN_USERNAME) {
      return false;
    }
    return (await this.deps.settings.get(SettingKey.ADMIN_PIN_ROTATED)) !== 'true';
  }
}
