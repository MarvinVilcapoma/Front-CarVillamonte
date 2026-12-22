import { Component, ElementRef, Injector, afterNextRender, computed, inject, signal, viewChild } from '@angular/core';
import { RouterLink } from '@angular/router';
import { TarjetaPlan } from '../../../compartido/tarjeta-plan/tarjeta-plan';
import { MisPlanes } from '../../../core/datos/mis-planes';
import { ReservasDatos } from '../../../core/datos/reservas.datos';
import { DiaCalendarioDto, SemanaDto, TurnoCalendarioDto, TurnoDto } from '../../../core/modelos/tipos';
import { Sesion } from '../../../core/sesion/sesion';
import { Reloj } from '../../../core/tiempo-real/reloj';
import { TiempoReal } from '../../../core/tiempo-real/tiempo-real';
import { Avisos } from '../../../core/ui/avisos';
import { Confirmaciones } from '../../../core/ui/confirmaciones';
import { Pantalla } from '../../../core/ui/pantalla';
import { DIAS_CORTOS, aFecha, fechaCorta, horaCorta, rangoSemana, sumarDias } from '../../../core/utiles/fechas';
import { recargaAgrupada } from '../../../core/utiles/recarga';
import { profesorCorto, tamanoTexto } from '../../../core/utiles/textos';
import { AsistentesTurno } from './asistentes-turno';
import { VistaTurno, vistaDeTurno } from './celda-turno';

interface Celda { dia: DiaCalendarioDto; item: TurnoCalendarioDto | null; vista: VistaTurno | null; }
interface Fila { hora: string; fin: string; enCurso: boolean; celdas: Celda[]; }

/** Calendario semanal: el atleta reserva y cancela; el staff ve quiénes reservaron cada clase; el resto lo consulta. */
@Component({
  selector: 'app-calendario',
  imports: [TarjetaPlan, RouterLink, AsistentesTurno],
  templateUrl: './calendario.html',
  styleUrl: './calendario.scss'
})
export class Calendario {
  private readonly reservas = inject(ReservasDatos);
  private readonly tiempoReal = inject(TiempoReal);
  private readonly avisos = inject(Avisos);
  private readonly confirmaciones = inject(Confirmaciones);
  private readonly injector = inject(Injector);
  private readonly reloj = inject(Reloj);
  protected readonly sesion = inject(Sesion);
  protected readonly pantalla = inject(Pantalla);

  private readonly rejilla = viewChild<ElementRef<HTMLElement>>('rejilla');
  protected readonly semana = signal<SemanaDto | null>(null);
  private readonly misPlanes = inject(MisPlanes);
  protected readonly planes = this.misPlanes.planes;
  protected readonly cargando = signal(true);
  protected readonly diaElegido = signal<number | null>(null);
  protected readonly enviando = signal<string | null>(null);
  /** La clase cuyos asistentes ve el staff en el panel lateral. */
  protected readonly turnoAbierto = signal<TurnoDto | null>(null);
  protected readonly profesorCorto = profesorCorto;
  /** Las celdas de la rejilla son angostas: un coach de nombre largo va con letra más chica. */
  protected readonly tamanoCoach = (profesor: string | null) => tamanoTexto(profesorCorto(profesor), 12, 16);
  protected readonly horaCorta = horaCorta;

  /** Avanza solo con el reloj: a medianoche el resaltado pasa al nuevo día sin recargar. */
  protected readonly hoy = this.reloj.hoy;
  protected readonly tituloSemana = computed(() => {
    const s = this.semana();
    return s ? rangoSemana(s.desde, s.hasta) : '';
  });
  protected readonly filas = computed(() => this.armarFilas());
  protected readonly indiceDia = computed(() => this.diaElegido() ?? this.indiceDeHoy());
  protected readonly diaVisible = computed(() => this.semana()?.dias[this.indiceDia()] ?? null);

  constructor() {
    this.escucharCambios();
    void this.cargar();
  }

  protected nombreDia(dia: DiaCalendarioDto): string {
    return DIAS_CORTOS[aFecha(dia.fecha).getDay()].toUpperCase();
  }

  protected numeroDia(dia: DiaCalendarioDto): number {
    return aFecha(dia.fecha).getDate();
  }

  protected vista(item: TurnoCalendarioDto): VistaTurno {
    const dia = this.semana()!.dias.find(d => d.fecha === item.turno.fecha);
    return vistaDeTurno(item, { finDeSemana: dia?.planRequerido === 'FinDeSemana' }, this.reloj.sigueCancelable(item));
  }

  protected esMiTurnoDeProfesor(turno: TurnoDto): boolean {
    return this.sesion.esProfesor() && turno.profesorId === this.sesion.usuario()?.id && turno.fecha === this.hoy();
  }

  protected verAsistentes(turno: TurnoDto): void {
    if (this.sesion.esStaff()) this.turnoAbierto.set(turno);
  }

  protected cambiarSemana(dias: number): void {
    const desde = this.semana()?.desde;
    this.diaElegido.set(null);
    void this.cargar(desde ? sumarDias(desde, dias) : undefined, true);
  }

  protected estaSemana(): void {
    this.diaElegido.set(null);
    void this.cargar(undefined, true);
  }

  protected async alPulsar(item: TurnoCalendarioDto): Promise<void> {
    if (this.enviando()) return;
    if (item.estado === 'Disponible') return this.reservar(item.turno);
    if (item.estado === 'Reservado' && item.miReservaId && this.reloj.sigueCancelable(item)) return this.cancelar(item);
  }

  private async reservar(turno: TurnoDto): Promise<void> {
    const si = await this.confirmaciones.preguntar('Reservar clase',
      `¿Reservar el turno de las ${horaCorta(turno.horaInicio)} del ${fechaCorta(turno.fecha)}${turno.profesor ? ' con ' + turno.profesor : ''}? Se descuenta una clase de tu plan.`,
      { aceptar: 'Sí, reservar' });
    if (!si) return;
    await this.enviar(turno.id, () => this.reservas.reservar(turno.id), `Reserva confirmada · Turno ${horaCorta(turno.horaInicio)}`);
  }

  private async cancelar(item: TurnoCalendarioDto): Promise<void> {
    const hora = horaCorta(item.turno.horaInicio);
    const si = await this.confirmaciones.preguntar('Cancelar reserva',
      `¿Cancelar tu reserva del turno de las ${hora} del ${fechaCorta(item.turno.fecha)}? La clase vuelve a tu plan.`,
      { aceptar: 'Sí, cancelar', peligro: true });
    if (!si) return;
    await this.enviar(item.turno.id, () => this.reservas.cancelar(item.miReservaId!), `Reserva cancelada · Turno ${hora}`);
  }

  private async enviar(turnoId: string, accion: () => Promise<unknown>, exito: string): Promise<void> {
    this.enviando.set(turnoId);
    try {
      await accion();
      this.avisos.exito(exito);
      await this.recargar();
    } catch (error) {
      this.avisos.error(error);
      // Si ya no se podía (empezó el turno o marcaron la asistencia), el calendario se pone al día.
      void this.recargar();
    } finally {
      this.enviando.set(null);
    }
  }

  private async cargar(fecha?: string, desplazar = true): Promise<void> {
    this.cargando.set(true);
    try {
      const [semana] = await Promise.all([this.reservas.semana(fecha), this.cargarPlanes()]);
      this.ponerSemana(semana);
      if (desplazar) this.desplazarAlAhora();
    } catch (error) {
      this.avisos.error(error);
    } finally {
      this.cargando.set(false);
    }
  }

  /**
   * Recarga sin mostrar el esqueleto ni mover la vista. Agrupada: la reserva propia y su aviso de SignalR,
   * que llegan casi juntos, hacen un solo pedido.
   */
  private readonly recargarSemana = recargaAgrupada(async () => {
    this.ponerSemana(await this.reservas.semana(this.semana()?.desde));
  });

  /**
   * Semana y planes. Los planes se piden al almacén compartido en el mismo instante que el aviso de plan,
   * así caen en la misma ventana y sale un solo pedido.
   */
  private recargar(): Promise<void> {
    if (this.sesion.esAtleta()) void this.misPlanes.refrescar();
    return this.recargarSemana();
  }

  private ponerSemana(semana: SemanaDto): void {
    this.reloj.sincronizar(semana.ahora);
    this.semana.set(semana);
  }

  /** A medianoche: si se veía la semana que terminó, pasa a la nueva; si no, solo refresca los estados. */
  private alCambiarDia(nuevo: string, anterior: string): void {
    const semana = this.semana();
    const veiaHoy = !!semana && anterior >= semana.desde && anterior <= semana.hasta;
    if (veiaHoy && nuevo > semana!.hasta) {
      this.diaElegido.set(null);
      void this.cargar(undefined, true);
      return;
    }
    void this.recargar();
  }

  private async cargarPlanes(): Promise<void> {
    if (this.sesion.esAtleta()) await this.misPlanes.refrescar();
  }

  private escucharCambios(): void {
    this.reloj.alCambiarDia((nuevo, anterior) => this.alCambiarDia(nuevo, anterior));
    this.tiempoReal.escuchar<TurnoDto>('TurnoActualizado', turno => this.actualizarTurno(turno));
    this.tiempoReal.escuchar<string[]>('HorarioCambiado', fechas => {
      const s = this.semana();
      if (s && fechas.some(f => f >= s.desde && f <= s.hasta)) void this.recargar();
    });
    this.tiempoReal.escuchar('MisReservasCambiaron', () => void this.recargar());
    this.tiempoReal.alReconectar(() => void this.recargar());
  }

  /** Reemplaza el turno y ajusta su estado; si se liberó un cupo, solo la API sabe si el plan alcanza. */
  private actualizarTurno(turno: TurnoDto): void {
    const semana = this.semana();
    const item = semana?.dias.flatMap(d => d.turnos).find(x => x.turno.id === turno.id);
    if (!semana || !item) return;
    const estabaLleno = item.estado === 'Lleno';
    if (estabaLleno && turno.libres > 0 && turno.fase === 'Programado') return void this.recargarSemana();
    const estado = this.estadoTrasCambio(item, turno);
    this.semana.set(reemplazarTurno(semana, { ...item, turno, estado }));
  }

  private estadoTrasCambio(item: TurnoCalendarioDto, turno: TurnoDto): TurnoCalendarioDto['estado'] {
    if (item.estado === null || item.miReservaId !== null) return item.estado;
    if (turno.fase !== 'Programado') return 'Cerrado';
    if (item.estado === 'Disponible' && turno.libres === 0) return 'Lleno';
    return item.estado;
  }

  private armarFilas(): Fila[] {
    const semana = this.semana();
    if (!semana) return [];
    const horas = [...new Set(semana.dias.flatMap(d => d.turnos.map(t => t.turno.horaInicio)))].sort();
    return horas.map(hora => this.armarFila(semana, hora));
  }

  private armarFila(semana: SemanaDto, hora: string): Fila {
    const celdas = semana.dias.map(dia => {
      const item = dia.turnos.find(t => t.turno.horaInicio === hora) ?? null;
      return { dia, item, vista: item ? this.vista(item) : null };
    });
    const enCurso = celdas.some(c => c.dia.fecha === this.hoy() && c.item?.turno.fase === 'EnCurso');
    const fin = celdas.find(c => c.item)?.item?.turno.horaFin ?? hora;
    return { hora: horaCorta(hora), fin: horaCorta(fin), enCurso, celdas };
  }

  private indiceDeHoy(): number {
    const indice = this.semana()?.dias.findIndex(d => d.fecha === this.hoy()) ?? -1;
    return Math.max(0, indice);
  }

  /** Lleva la vista al primer turno de hoy que aún no termina. */
  private desplazarAlAhora(): void {
    afterNextRender(() => {
      const contenedor = this.rejilla()?.nativeElement;
      const fila = contenedor?.querySelector<HTMLElement>('[data-ahora]');
      if (contenedor && fila) contenedor.scrollTop = Math.max(0, fila.offsetTop - 120);
    }, { injector: this.injector });
  }
}

function reemplazarTurno(semana: SemanaDto, nuevo: TurnoCalendarioDto): SemanaDto {
  return {
    ...semana,
    dias: semana.dias.map(dia => ({
      ...dia,
      turnos: dia.turnos.map(t => t.turno.id === nuevo.turno.id ? nuevo : t)
    }))
  };
}
