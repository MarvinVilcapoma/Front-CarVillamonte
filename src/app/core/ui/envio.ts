import { computed, signal } from '@angular/core';
import { ApiError, mensajeDe } from '../api/api-error';

/**
 * Estado de un envío a la API: si está en curso y el error que devolvió.
 * Evita repetir try/catch y el "Enviando…" en cada formulario.
 */
export class Envio {
  readonly ocupado = signal(false);
  readonly error = signal<unknown>(null);
  readonly mensaje = computed(() => this.error() ? mensajeDe(this.error()) : '');

  /** Ejecuta la acción; si falla, guarda el error y devuelve undefined. Ignora el doble clic. */
  async ejecutar<T>(accion: () => Promise<T>): Promise<T | undefined> {
    if (this.ocupado()) return undefined;
    this.ocupado.set(true);
    this.error.set(null);
    try {
      return await accion();
    } catch (error) {
      this.error.set(error);
      return undefined;
    } finally {
      this.ocupado.set(false);
    }
  }

  /** Error de un campo concreto (la API los devuelve por nombre). */
  campo(nombre: string): string | null {
    const error = this.error();
    return error instanceof ApiError ? error.campo(nombre) : null;
  }

  /** Mensaje general solo si no es de un campo (para no repetirlo). */
  readonly general = computed(() => {
    const error = this.error();
    if (error instanceof ApiError && Object.keys(error.campos).length) return '';
    return this.mensaje();
  });

  mostrarError(texto: string): void {
    this.error.set(new ApiError(400, texto));
  }

  limpiar(): void {
    this.error.set(null);
  }
}
