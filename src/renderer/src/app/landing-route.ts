import type { AuthSessionDto } from '@contracts/dto/auth.dto.js';

/**
 * Pantalla a la que aterriza cada usuario al iniciar sesion.
 *
 * Depende del rol porque los turnos se comparten: en una barra, el encargado
 * deja la pantalla donde estaba y se va. Sin esto, el cajero que entra despues
 * cae en la ultima ruta del anterior —posiblemente una pantalla que no puede
 * usar— y lo primero que ve es un cartel de "no tenes acceso".
 *
 *
 * Un administrador no aterriza en el POS: gestiona la instalacion, no vende.
 * Quien puede registrar ventas y no es administrador va directo al POS: es
 * quien va a estar tocando esa pantalla toda la noche.
 */
export const landingRouteFor = (session: AuthSessionDto): string =>
  !session.isAdmin && session.permissions.includes('sale.register') ? '/venta' : '/diagnostico';
