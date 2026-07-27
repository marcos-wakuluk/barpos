import type { AuthSessionDto } from '@contracts/dto/auth.dto.js';

/**
 * Pantalla a la que aterriza cada usuario al iniciar sesion.
 *
 * Depende del rol porque los turnos se comparten: en una barra, el encargado
 * deja la pantalla donde estaba y se va. Sin esto, el cajero que entra despues
 * cae en la ultima ruta del anterior —posiblemente una pantalla que no puede
 * usar— y lo primero que ve es un cartel de "no tenes acceso".
 *
 * Sprint 3: quien pueda registrar ventas va a aterrizar en el POS.
 */
export const landingRouteFor = (_session: AuthSessionDto): string => '/diagnostico';
