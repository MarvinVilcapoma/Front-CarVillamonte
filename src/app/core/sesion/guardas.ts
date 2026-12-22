import { inject } from '@angular/core';
import { CanActivateFn, Router, RouterStateSnapshot } from '@angular/router';
import { Rol } from '../modelos/tipos';
import { Avisos } from '../ui/avisos';
import { Sesion, rutaIngresar } from './sesion';

/** Solo con sesión iniciada; si no, va a ingresar y, al entrar, vuelve al enlace que se abrió. */
export const conSesion: CanActivateFn = (_ruta, estado: RouterStateSnapshot) => {
  const sesion = inject(Sesion);
  return sesion.activa() || inject(Router).parseUrl(rutaIngresar(estado.url));
};

/** Solo sin sesión: quien ya ingresó va a su inicio. */
export const sinSesion: CanActivateFn = () => {
  const sesion = inject(Sesion);
  return !sesion.activa() || inject(Router).parseUrl(sesion.rutaDeInicio());
};

/**
 * Solo para estos roles. Ocultar botones es comodidad: la API valida siempre.
 * Sin permiso va a su pantalla de inicio. Si justamente esa es la que no puede abrir (una sesión sin un rol conocido),
 * cierra la sesión en este navegador: redirigir otra vez al inicio sería un bucle que congela la pestaña.
 */
export function conRol(...roles: Rol[]): CanActivateFn {
  return (_ruta, estado: RouterStateSnapshot) => {
    const sesion = inject(Sesion);
    if (sesion.tiene(...roles)) return true;
    const inicio = sesion.rutaDeInicio();
    if (!estado.url.startsWith(inicio)) return inject(Router).parseUrl(inicio);
    sesion.olvidar();
    inject(Avisos).error('Tu cuenta no tiene un rol con acceso. Acércate a recepción.');
    return inject(Router).parseUrl('/ingresar');
  };
}
