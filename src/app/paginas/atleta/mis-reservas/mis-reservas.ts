import { Component, computed, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { RouterLink } from '@angular/router';
import { TarjetaPlan } from '../../../compartido/tarjeta-plan/tarjeta-plan';
import { ReservasDatos } from '../../../core/datos/reservas.datos';
import { MisPlanes } from '../../../core/datos/mis-planes';
import { ReservaDto, TurnoDto } from '../../../core/modelos/tipos';
import { recargaAgrupada } from '../../../core/utiles/recarga';
import { Reloj } from '../../../core/tiempo-real/reloj';
import { TiempoReal } from '../../../core/tiempo-real/tiempo-real';
import { FinDeLista } from '../../../compartido/fin-de-lista/fin-de-lista';
import { Avisos } from '../../../core/ui/avisos';
import { Confirmaciones } from '../../../core/ui/confirmaciones';
import { Pantalla } from '../../../core/ui/pantalla';
import { DIAS, MESES_CORTOS, aFecha, cuando, fechaCorta, horaCorta, sumarDias } from '../../../core/utiles/fechas';
import { plural } from '../../../core/utiles/textos';

const TAMANO_HISTORIAL = 15;
/** Las próximas llegan todas juntas (son como mucho las clases de sus planes): se muestran de a 10 al bajar. */
const TAMANO_PROXIMAS = 10;

type FiltroAsistencia = '' | 'Asistio' | 'Falto';

/** Próximas reservas, historial de asistencia y planes del atleta. */
@Component({
  selector: 'app-mis-reservas',
  imports: [TarjetaPlan, RouterLink, FinDeLista, FormsModule],
  templateUrl: './mis-reservas.html',
  styleUrl: './mis-reservas.scss'
})
export class MisReservas {
  private readonly reservas = inject(ReservasDatos);
  private readonly avisos = inject(Avisos);
  private readonly confirmaciones = inject(Confirmaciones);
  private readonly reloj = inject(Reloj);
  protected readonly pantalla = inject(Pantalla);

  private readonly misPlanes = inject(MisPlanes);
  protected readonly planes = this.misPlanes.planes;
  protected readonly proximas = signal<ReservaDto[]>([]);
  protected readonly historial = signal<ReservaDto[]>([]);
  protected readonly siguiente = signal<string | null>(null);
  protected readonly cargandoMas = signal(false);
  protected readonly cancelando = signal<string | null>(null);
  protected readonly pestana = signal<'proximas' | 'historial'>('proximas');
  protected readonly cantidadProximas = computed(() => plural(this.proximas().length, 'reserva'));
  private readonly mostradas = signal(TAMANO_PROXIMAS);
  protected readonly proximasVisibles = computed(() => this.proximas().slice(0, this.mostradas()));
  protected readonly hayMasProximas = computed(() => this.proximas().length > this.mostradas());

  protected readonly filtrosAsistencia: { valor: FiltroAsistencia; texto: string }[] = [
    { valor: '', texto: 'Todas' }, { valor: 'Asistio', texto: 'Asistió' }, { valor: 'Falto', texto: 'No asistió' }
  ];
  protected readonly desde = signal('');
  protected readonly hasta = signal('');
  protected readonly asistencia = signal<FiltroAsistencia>('');
  protected readonly totalHistorial = signal<number | null>(null);
  protected readonly hayFiltros = computed(() => !!(this.desde() || this.hasta() || this.asistencia()));
  protected readonly errorFechas = computed(() =>
    this.desde() && this.hasta() && this.desde() > this.hasta() ? 'La fecha final debe ser igual o posterior a la inicial.' : '');
  protected readonly horaCorta = horaCorta;
  protected readonly fechaCorta = fechaCorta;
  protected readonly plural = plural;

  constructor() {
    const tiempoReal = inject(TiempoReal);
    tiempoReal.escuchar('MisReservasCambiaron', () => void this.cargarProximas());
    tiempoReal.escuchar<TurnoDto>('TurnoActualizado', turno => this.turnoActualizado(turno));
    tiempoReal.escuchar<string[]>('HorarioCambiado', fechas => {
      if (this.proximas().some(r => fechas.includes(r.fecha))) void this.cargarProximas();
    });
    tiempoReal.alReconectar(() => void this.refrescarTodo());
    // A medianoche cambian "Hoy" y "Mañana": se recalculan solas; además se refresca por si algo pasó al historial.
    this.reloj.alCambiarDia(() => void this.refrescarTodo());
    void this.cargarProximas();
    void this.cargarHistorial();
  }

  /** Se apaga sola a la hora límite, con la página abierta. */
  protected sigueCancelable(reserva: ReservaDto): boolean {
    return this.reloj.sigueCancelable(reserva);
  }

  protected dia(reserva: ReservaDto): number {
    return aFecha(reserva.fecha).getDate();
  }

  protected mes(reserva: ReservaDto): string {
    return MESES_CORTOS[aFecha(reserva.fecha).getMonth()].toUpperCase();
  }

  protected cuando(reserva: ReservaDto): string {
    if (reserva.fase === 'EnCurso') return 'EN CURSO';
    const hoy = this.reloj.hoy();
    if (reserva.fecha === hoy || reserva.fecha === sumarDias(hoy, 1)) return cuando(reserva.fecha, hoy).toUpperCase();
    return DIAS[aFecha(reserva.fecha).getDay()].toUpperCase();
  }

  /** Una clase reservada empezó o terminó (lo avisa la API cada minuto): se mueve sola entre "En curso" y el historial. */
  private turnoActualizado(turno: TurnoDto): void {
    const reserva = this.proximas().find(r => r.turnoId === turno.id);
    if (!reserva || reserva.fase === turno.fase) return;
    if (turno.fase === 'Finalizado') return this.pasarAlHistorial(reserva);
    this.proximas.update(lista => lista.map(r => r.turnoId === turno.id ? { ...r, fase: turno.fase, descripcion: turno.descripcion } : r));
  }

  /** Terminó la clase: pasa de "Próximas" al inicio del historial sin pedir nada a la API (si no hay filtros que la oculten). */
  private pasarAlHistorial(reserva: ReservaDto): void {
    this.proximas.update(lista => lista.filter(r => r.id !== reserva.id));
    if (this.hayFiltros()) return;
    this.historial.update(lista => [{ ...reserva, fase: 'Finalizado' }, ...lista]);
    this.totalHistorial.update(total => total === null ? null : total + 1);
  }

  protected mostrarMasProximas(): void {
    this.mostradas.update(cantidad => cantidad + TAMANO_PROXIMAS);
  }

  protected cambiarFecha(campo: 'desde' | 'hasta', valor: string): void {
    this[campo].set(valor ?? '');
    void this.recargarHistorial();
  }

  protected elegirAsistencia(valor: FiltroAsistencia): void {
    this.asistencia.set(valor);
    void this.recargarHistorial();
  }

  protected limpiarFiltros(): void {
    this.desde.set('');
    this.hasta.set('');
    this.asistencia.set('');
    void this.recargarHistorial();
  }

  private async refrescarTodo(): Promise<void> {
    await Promise.all([this.cargarProximas(), this.cargarHistorial()]);
  }

  protected async cancelar(reserva: ReservaDto): Promise<void> {
    const si = await this.confirmaciones.preguntar('Cancelar reserva',
      `¿Cancelar tu reserva del turno de las ${horaCorta(reserva.horaInicio)} del ${fechaCorta(reserva.fecha)}? La clase vuelve a tu plan.`,
      { aceptar: 'Sí, cancelar', peligro: true });
    if (!si) return;
    this.cancelando.set(reserva.id);
    try {
      await this.reservas.cancelar(reserva.id);
      this.avisos.exito(`Reserva cancelada · Turno ${horaCorta(reserva.horaInicio)}`);
      await this.cargarProximas();
    } catch (error) {
      this.avisos.error(error);
      // Si ya no se podía (empezó el turno o marcaron la asistencia), la lista se pone al día.
      void this.cargarProximas();
    } finally {
      this.cancelando.set(null);
    }
  }

  protected async cargarMas(): Promise<void> {
    const cursor = this.siguiente();
    if (this.cargandoMas() || !cursor) return;
    await this.cargarPaginaHistorial(cursor);
  }

  /** Sin cursor, la primera página (con el total); con cursor, la siguiente. Siempre con los filtros elegidos. */
  private async cargarPaginaHistorial(cursor: string | null): Promise<void> {
    if (this.errorFechas()) return;
    this.cargandoMas.set(true);
    try {
      const pagina = await this.reservas.historial({
        tamano: TAMANO_HISTORIAL, cursor, conTotal: !cursor,
        desde: this.desde() || null, hasta: this.hasta() || null, situacion: this.asistencia() || null
      });
      this.historial.update(lista => cursor ? [...lista, ...pagina.items] : pagina.items);
      this.siguiente.set(pagina.siguiente);
      if (!cursor) this.totalHistorial.set(pagina.total);
    } catch (error) {
      this.avisos.error(error);
    } finally {
      this.cargandoMas.set(false);
    }
  }

  /** Agrupada: cambiar varias fechas o filtros seguidos hace un solo pedido. */
  private readonly recargarHistorial = recargaAgrupada(() => this.cargarPaginaHistorial(null));

  /** Agrupada: la cancelación propia y su aviso de SignalR hacen un solo pedido. */
  private readonly cargarSoloProximas = recargaAgrupada(async () => {
    try {
      this.proximas.set(await this.reservas.proximas());
    } catch (error) {
      this.avisos.error(error);
    }
  });

  /** Próximas y planes; los planes van al almacén compartido en el mismo instante que el aviso de plan. */
  private cargarProximas(): Promise<void> {
    void this.misPlanes.refrescar();
    return this.cargarSoloProximas();
  }

  private cargarHistorial(): Promise<void> {
    return this.recargarHistorial();
  }
}
