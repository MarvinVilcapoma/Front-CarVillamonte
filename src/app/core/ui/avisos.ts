import { Injectable, signal } from '@angular/core';
import { SesionTerminada, mensajeDe } from '../api/api-error';

export type TipoAviso = 'exito' | 'error' | 'advertencia' | 'info';
export interface Aviso { id: number; texto: string; tipo: TipoAviso; }

const DURACION_MS: Record<TipoAviso, number> = { exito: 3500, error: 4500, advertencia: 4000, info: 3500 };
const MAXIMO_VISIBLES = 3;

/**
 * Los avisos flotantes de abajo (toasts), al estilo de AdminHiitop y Multitech:
 * se apilan hacia arriba, cada uno se va solo y se pueden cerrar antes.
 */
@Injectable({ providedIn: 'root' })
export class Avisos {
  private siguienteId = 1;
  readonly lista = signal<Aviso[]>([]);

  exito(texto: string): void {
    this.mostrar(texto, 'exito');
  }

  /** Si la sesión terminó, no muestra nada: ya se avisó una vez al volver a Ingresar. */
  error(error: unknown): void {
    if (error instanceof SesionTerminada) return;
    this.mostrar(typeof error === 'string' ? error : mensajeDe(error), 'error');
  }

  advertencia(texto: string): void {
    this.mostrar(texto, 'advertencia');
  }

  info(texto: string): void {
    this.mostrar(texto, 'info');
  }

  cerrar(id: number): void {
    this.lista.update(avisos => avisos.filter(aviso => aviso.id !== id));
  }

  private mostrar(texto: string, tipo: TipoAviso): void {
    const id = this.siguienteId++;
    this.lista.update(avisos => [...avisos, { id, texto, tipo }].slice(-MAXIMO_VISIBLES));
    setTimeout(() => this.cerrar(id), DURACION_MS[tipo]);
  }
}
