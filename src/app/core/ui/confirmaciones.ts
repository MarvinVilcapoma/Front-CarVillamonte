import { Injectable, signal } from '@angular/core';
import { ApiError } from '../api/api-error';

export interface Pregunta { titulo: string; mensaje: string; aceptar: string; peligro: boolean; responder: (si: boolean) => void; }

/** Pregunta "¿Seguro?" con un diálogo propio en vez de window.confirm. */
@Injectable({ providedIn: 'root' })
export class Confirmaciones {
  readonly actual = signal<Pregunta | null>(null);

  preguntar(titulo: string, mensaje: string, opciones: { aceptar?: string; peligro?: boolean } = {}): Promise<boolean> {
    return new Promise(resolver => this.actual.set({
      titulo, mensaje, aceptar: opciones.aceptar ?? 'Sí, continuar', peligro: opciones.peligro ?? false,
      responder: si => { this.actual.set(null); resolver(si); }
    }));
  }

  /**
   * Ejecuta la acción; si la API responde 409 (por ejemplo "Se cancelarían 3 reservas"),
   * muestra su mensaje y, si se acepta, la repite confirmando. Devuelve undefined si se cancela.
   */
  async conConfirmacion<T>(titulo: string, accion: (confirmar: boolean) => Promise<T>): Promise<T | undefined> {
    try {
      return await accion(false);
    } catch (error) {
      if (!(error instanceof ApiError) || error.status !== 409) throw error;
      const si = await this.preguntar(titulo, error.message, { peligro: true });
      return si ? accion(true) : undefined;
    }
  }
}
