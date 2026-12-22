import { HttpErrorResponse, HttpInterceptorFn } from '@angular/common/http';
import { inject } from '@angular/core';
import { catchError, throwError } from 'rxjs';
import { environment } from '../../../environments/environment';
import { Sesion } from '../sesion/sesion';
import { ApiError, SesionTerminada } from './api-error';

/** Agrega el token a las llamadas a la API y convierte sus errores en ApiError. */
export const apiInterceptor: HttpInterceptorFn = (peticion, siguiente) => {
  const sesion = inject(Sesion);
  if (!peticion.url.startsWith(environment.urlApi)) return siguiente(peticion);

  const token = sesion.token();
  const conToken = token ? peticion.clone({ setHeaders: { Authorization: `Bearer ${token}` } }) : peticion;

  return siguiente(conToken).pipe(
    catchError((error: unknown) => {
      if (!(error instanceof HttpErrorResponse)) return throwError(() => error);
      if (error.status === 401 && token) return throwError(() => terminarSesion(sesion, token, error));
      return throwError(() => aApiError(error));
    })
  );
};

/**
 * La API ya no acepta este token: se cierra la sesión (si sigue siendo la misma) con el motivo que dé la API
 * (por ejemplo, que la cuenta ya no está habilitada) y el error no muestra más avisos.
 */
function terminarSesion(sesion: Sesion, token: string, error: HttpErrorResponse): SesionTerminada {
  if (sesion.token() === token) sesion.terminar(cuerpoDe(error).detail);
  return new SesionTerminada();
}

function aApiError(error: HttpErrorResponse): ApiError {
  const cuerpo = cuerpoDe(error);
  return new ApiError(error.status, cuerpo.detail ?? mensajePorEstado(error.status), cuerpo.errors ?? {});
}

/** El problem+json de la API, o vacío si la respuesta no trae uno (sin conexión, proxy, etc.). */
function cuerpoDe(error: HttpErrorResponse): { detail?: string; errors?: Record<string, string[]> } {
  return (typeof error.error === 'object' && error.error) || {};
}

function mensajePorEstado(status: number): string {
  if (status === 0) return 'No hay conexión con el servidor. Revisa tu internet.';
  if (status === 403) return 'No tienes permiso para hacer esto.';
  if (status === 429) return 'Demasiados intentos. Espera un minuto.';
  return 'Ocurrió un error. Inténtalo de nuevo.';
}
