/** Error de la API ya listo para mostrar: mensaje en español y errores por campo si los hay. */
export class ApiError extends Error {
  constructor(
    readonly status: number,
    mensaje: string,
    readonly campos: Record<string, string[]> = {}
  ) {
    super(mensaje);
  }

  /** Primer mensaje del campo, para mostrarlo junto al input. */
  campo(nombre: string): string | null {
    return this.campos[nombre]?.[0] ?? null;
  }
}

export const MENSAJE_SESION_TERMINADA = 'Tu sesión terminó. Ingresa de nuevo.';

/**
 * La sesión terminó mientras había peticiones en curso. Sesion.terminar() ya llevó a Ingresar y dio el único aviso:
 * las pantallas no deben mostrar nada más.
 */
export class SesionTerminada extends ApiError {
  constructor() {
    super(401, MENSAJE_SESION_TERMINADA);
  }
}

/** Convierte cualquier error en texto para un aviso. */
export function mensajeDe(error: unknown): string {
  if (error instanceof ApiError) return error.message;
  return 'Ocurrió un error. Inténtalo de nuevo.';
}
