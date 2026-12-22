import { DestroyRef, Injectable, computed, inject, signal } from '@angular/core';
import { Cancelable } from '../modelos/tipos';
import { fechaLarga, horaPeru, hoyPeru } from '../utiles/fechas';

const TICK_MS = 1000;

/**
 * La hora de Perú en memoria, sincronizada con la del servidor y que avanza sola.
 * Las pantallas leen hoy() y hora() en vez de calcular la fecha una sola vez al cargar,
 * y se suscriben a alCambiarDia() para pasar solas al día siguiente a medianoche.
 * Lo que cambia en la base (turnos que empiezan o terminan, reservas, asistencias) llega aparte por SignalR.
 */
@Injectable({ providedIn: 'root' })
export class Reloj {
  private desfaseMs = 0;
  private readonly marca = signal(Date.now());
  private readonly alCambiar = new Set<(nuevo: string, anterior: string) => void>();

  readonly ahora = computed(() => new Date(this.marca()));
  /** yyyy-MM-dd en Perú. Solo avisa a quien lo lee cuando cambia de día. */
  readonly hoy = computed(() => hoyPeru(this.ahora()));
  /** HH:mm en Perú. Solo avisa cuando cambia el minuto. */
  readonly hora = computed(() => horaPeru(this.ahora()).slice(0, 5));
  readonly fechaDeHoy = computed(() => fechaLarga(this.hoy()));
  /** "2026-12-22T18:30" en Perú. Solo avisa cuando cambia el minuto. */
  readonly minuto = computed(() => `${this.hoy()}T${this.hora()}`);

  /**
   * Si todavía se puede cancelar: lo que dijo la API, mientras no llegue la hora límite. Lee minuto(), así que una
   * pantalla abierta apaga el botón "Cancelar" sola cuando empieza la clase (o vence el plazo), sin esperar un error.
   */
  sigueCancelable(item: Cancelable): boolean {
    return item.puedeCancelar && (!item.cancelableHasta || this.minuto() < item.cancelableHasta.slice(0, 16));
  }

  constructor() {
    let dia = this.hoy();
    setInterval(() => {
      this.marca.set(Date.now() + this.desfaseMs);
      const nuevo = this.hoy();
      if (nuevo === dia) return;
      const anterior = dia;
      dia = nuevo;
      this.alCambiar.forEach(accion => accion(nuevo, anterior));
    }, TICK_MS);
  }

  /** Ajusta el reloj con una hora que mandó la API (SemanaDto.ahora, TvDto.horaServidor). */
  sincronizar(horaServidor: string): void {
    const servidor = new Date(horaServidor).getTime();
    if (Number.isNaN(servidor)) return;
    this.desfaseMs = servidor - Date.now();
    this.marca.set(servidor);
  }

  /** Se llama a medianoche (hora de Perú). Se da de baja sola al destruirse la pantalla. */
  alCambiarDia(accion: (nuevo: string, anterior: string) => void, destruir = inject(DestroyRef)): void {
    this.alCambiar.add(accion);
    destruir.onDestroy(() => this.alCambiar.delete(accion));
  }
}
