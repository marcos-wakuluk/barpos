import { AuthErrors } from './auth.errors.js';

const MIN_LENGTH = 4;
const MAX_LENGTH = 6;
const ADMIN_MIN_LENGTH = 6;
const DIGITS_ONLY = /^\d+$/;

const isRepeated = (pin: string): boolean => new Set(pin).size === 1;

const isSequential = (pin: string): boolean => {
  let ascending = true;
  let descending = true;
  for (let i = 1; i < pin.length; i += 1) {
    const previous = pin.charCodeAt(i - 1);
    const current = pin.charCodeAt(i);
    ascending &&= current === previous + 1;
    descending &&= current === previous - 1;
  }
  return ascending || descending;
};

/**
 * PIN numerico en claro. Vive en memoria el tiempo minimo indispensable y nunca
 * se serializa ni se loguea (el logger redacta la clave `pin`).
 *
 * Se rechazan los PIN triviales —todos iguales, secuencias— porque son
 * literalmente lo primero que prueba un companero de barra. Con 4 digitos el
 * espacio ya es chico; regalar los 20 candidatos mas obvios no tiene sentido.
 */
export class Pin {
  private constructor(private readonly value: string) {
    Object.freeze(this);
  }

  static create(raw: string, options: { requireStrong?: boolean } = {}): Pin {
    const pin = raw.trim();
    const minLength = options.requireStrong === true ? ADMIN_MIN_LENGTH : MIN_LENGTH;

    if (!DIGITS_ONLY.test(pin)) {
      throw AuthErrors.invalidPin('El PIN solo puede tener numeros');
    }
    if (pin.length < minLength || pin.length > MAX_LENGTH) {
      throw AuthErrors.invalidPin(`El PIN debe tener entre ${minLength} y ${MAX_LENGTH} digitos`);
    }
    if (isRepeated(pin)) {
      throw AuthErrors.invalidPin('El PIN no puede ser todos los digitos iguales');
    }
    if (isSequential(pin)) {
      throw AuthErrors.invalidPin('El PIN no puede ser una secuencia como 1234 o 4321');
    }

    return new Pin(pin);
  }

  /**
   * PIN tipeado para VERIFICAR, no para dar de alta. Devuelve `null` si no tiene
   * forma de PIN, en vez de lanzar: un formato invalido no es un error del
   * sistema, es simplemente una credencial que no coincide.
   *
   * Solo valida forma: digitos y longitud. Aplicar aca las reglas de fortaleza
   * seria un bug de seguridad y de negocio a la vez: revelaria por que fallo el
   * intento (formato o credencial), y dejaria afuera para siempre a un usuario
   * cuyo PIN se creo antes de que la regla existiera.
   */
  static parseForVerification(raw: string): Pin | null {
    const pin = raw.trim();
    if (!DIGITS_ONLY.test(pin) || pin.length < MIN_LENGTH || pin.length > MAX_LENGTH) {
      return null;
    }
    return new Pin(pin);
  }

  /** Unico acceso al valor. Su nombre deja claro que lo que sale es sensible. */
  reveal(): string {
    return this.value;
  }

  toString(): string {
    return '****';
  }

  toJSON(): string {
    return '****';
  }
}
