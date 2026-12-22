import { Component, DestroyRef, computed, inject, input, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { InsigniaFase } from '../../../compartido/insignia-fase/insignia-fase';
import { AtletasDatos } from '../../../core/datos/atletas.datos';
import { ReservasDatos } from '../../../core/datos/reservas.datos';
import { TurnosDatos } from '../../../core/datos/turnos.datos';
import { AsistenciaCambiadaDto, AtletaCheckInDto, AtletaDto, ListaCheckInDto, TurnoDto } from '../../../core/modelos/tipos';
import { Sesion } from '../../../core/sesion/sesion';
import { Reloj } from '../../../core/tiempo-real/reloj';
import { TiempoReal } from '../../../core/tiempo-real/tiempo-real';
import { Avisos } from '../../../core/ui/avisos';
import { Confirmaciones } from '../../../core/ui/confirmaciones';
import { Pantalla } from '../../../core/ui/pantalla';
import { coincide } from '../../../core/utiles/buscar';
import { horaCorta } from '../../../core/utiles/fechas';
import { lineaProfesor, plural } from '../../../core/utiles/textos';

const ESPERA_BUSQUEDA_MS = 300;

/** Asistencia real en recepción. El staff ve todos los turnos de hoy; el profesor, solo los suyos. */
@Component({
  selector: 'app-checkin',
  imports: [FormsModule, InsigniaFase],
  templateUrl: './checkin.html',
  styleUrl: './checkin.scss'
})
export class CheckIn {
  private readonly turnosDatos = inject(TurnosDatos);
  private readonly reloj = inject(Reloj);
  private readonly reservasDatos = inject(ReservasDatos);
  private readonly atletasDatos = inject(AtletasDatos);
  private readonly avisos = inject(Avisos);
  private readonly confirmaciones = inject(Confirmaciones);
  protected readonly sesion = inject(Sesion);
  protected readonly pantalla = inject(Pantalla);

  /** ?turno= en la URL, por ejemplo desde el calendario del profesor. */
  readonly turno = input<string>();

  protected readonly turnos = signal<TurnoDto[]>([]);
  protected readonly elegidoId = signal<string | null>(null);
  protected readonly lista = signal<ListaCheckInDto | null>(null);
  protected readonly busqueda = signal('');
  protected readonly extras = signal<AtletaDto[]>([]);
  protected readonly enviando = signal<string | null>(null);
  protected readonly cargando = signal(true);
  protected readonly horaCorta = horaCorta;
  protected readonly plural = plural;
  protected readonly lineaProfesor = lineaProfesor;
  private temporizadorBusqueda?: ReturnType<typeof setTimeout>;

  protected readonly elegido = computed(() => this.turnos().find(t => t.id === this.elegidoId()) ?? null);
  protected readonly presentes = computed(() => this.lista()?.atletas.filter(a => a.asistio).length ?? 0);
  protected readonly filas = computed(() => {
    const atletas = this.lista()?.atletas ?? [];
    return atletas.filter(a => coincide(this.busqueda(), a.nombre, a.documento)).sort((a, b) => a.nombre.localeCompare(b.nombre));
  });
  protected readonly hayPendientes = computed(() => this.lista()?.atletas.some(a => !a.asistio) ?? false);

  constructor() {
    this.escucharCambios();
    inject(DestroyRef).onDestroy(() => clearTimeout(this.temporizadorBusqueda));
    void this.cargarTurnos();
  }

  protected elegir(turno: TurnoDto): void {
    this.elegidoId.set(turno.id);
    this.limpiarBusqueda();
    void this.cargarLista();
  }

  protected irAEnCurso(): void {
    const turno = turnoPorDefecto(this.turnos());
    if (turno) this.elegir(turno);
  }

  protected alBuscar(texto: string): void {
    this.busqueda.set(texto);
    clearTimeout(this.temporizadorBusqueda);
    if (!this.sesion.esStaff() || texto.trim().length < 2) return this.extras.set([]);
    this.temporizadorBusqueda = setTimeout(() => void this.buscarSinReserva(texto.trim()), ESPERA_BUSQUEDA_MS);
  }

  protected async alternar(atleta: AtletaCheckInDto): Promise<void> {
    const si = atleta.asistio
      ? await this.confirmaciones.preguntar('Quitar asistencia', `¿Quitar la asistencia de ${atleta.nombre}?`, { aceptar: 'Sí, quitar', peligro: true })
      : await this.confirmaciones.preguntar('Marcar asistencia', `¿Marcar que ${atleta.nombre} asistió a esta clase?`, { aceptar: 'Sí, asistió' });
    if (!si) return;
    const actualizado = await this.enviar(atleta.reservaId, () => this.turnosDatos.marcarAsistencia(atleta.reservaId, !atleta.asistio));
    if (!actualizado) return;
    this.aplicarCambio(actualizado);
    if (actualizado.asistio) this.avisos.exito(`${atleta.nombre} · asistencia registrada`);
    else this.avisos.info(`${atleta.nombre} · se quitó la asistencia`);
  }

  protected async todosAsistieron(): Promise<void> {
    const si = await this.confirmaciones.preguntar('Asistieron todos',
      '¿Marcar como presentes a todos los que reservaron esta clase?', { aceptar: 'Sí, marcar a todos' });
    if (!si) return;
    const turnoId = this.elegidoId()!;
    const lista = await this.enviar('todos', () => this.turnosDatos.asistieronTodos(turnoId));
    if (lista) { this.lista.set(lista); this.avisos.exito('Todos los que reservaron quedaron presentes'); }
  }

  protected async agregar(atleta: AtletaDto): Promise<void> {
    const si = await this.confirmaciones.preguntar('Agregar a la clase',
      `${atleta.nombre} no reservó esta clase. ¿Agregarlo y marcarlo presente? Se descuenta una clase de su plan.`, { aceptar: 'Sí, agregar' });
    if (!si) return;
    const turnoId = this.elegidoId()!;
    const agregado = await this.enviar(atleta.id, () => this.turnosDatos.agregarSinReserva(turnoId, atleta.id));
    if (!agregado) return;
    this.aplicarCambio(agregado);
    this.limpiarBusqueda();
    if (agregado.sinSaldo) this.avisos.error(`${atleta.nombre} se agregó sin clases disponibles en su plan`);
    else this.avisos.exito(`${atleta.nombre} · agregado y presente`);
  }

  private async enviar<T>(clave: string, accion: () => Promise<T>): Promise<T | undefined> {
    this.enviando.set(clave);
    try {
      return await accion();
    } catch (error) {
      this.avisos.error(error);
      return undefined;
    } finally {
      this.enviando.set(null);
    }
  }

  private async cargarTurnos(): Promise<void> {
    try {
      const turnos = this.sesion.esStaff() ? await this.turnosDatos.delDia(this.reloj.hoy()) : await this.misTurnosDeHoy();
      this.turnos.set(turnos);
      this.elegirInicial(turnos);
    } catch (error) {
      this.avisos.error(error);
    } finally {
      this.cargando.set(false);
    }
  }

  /** El profesor no puede listar todos los turnos: toma los suyos del calendario de hoy. */
  private async misTurnosDeHoy(): Promise<TurnoDto[]> {
    const hoy = this.reloj.hoy();
    const semana = await this.reservasDatos.semana(hoy);
    const miId = this.sesion.usuario()?.id;
    return semana.dias.find(d => d.fecha === hoy)?.turnos.map(t => t.turno).filter(t => t.profesorId === miId) ?? [];
  }

  private elegirInicial(turnos: TurnoDto[]): void {
    const pedido = turnos.find(t => t.id === (this.elegidoId() ?? this.turno()));
    const turno = pedido ?? turnoPorDefecto(turnos);
    if (!turno) return;
    this.elegidoId.set(turno.id);
    void this.cargarLista();
  }

  private async cargarLista(): Promise<void> {
    const turnoId = this.elegidoId();
    if (!turnoId) return;
    try {
      const lista = await this.turnosDatos.listaCheckIn(turnoId);
      if (this.elegidoId() === turnoId) this.lista.set(lista);
    } catch (error) {
      this.avisos.error(error);
    }
  }

  private async buscarSinReserva(texto: string): Promise<void> {
    const pagina = await this.atletasDatos.listar({ buscar: texto, tamano: 5 }).catch(() => null);
    if (!pagina || this.busqueda().trim() !== texto) return;
    const enLista = new Set(this.lista()?.atletas.map(a => a.atletaId));
    this.extras.set(pagina.items.filter(a => !enLista.has(a.id)).slice(0, 3));
  }

  private aplicarCambio(atleta: AtletaCheckInDto): void {
    this.lista.update(lista => lista && { ...lista, atletas: conCambio(lista.atletas, atleta) });
  }

  private limpiarBusqueda(): void {
    this.busqueda.set('');
    this.extras.set([]);
  }

  private escucharCambios(): void {
    const tiempoReal = inject(TiempoReal);
    tiempoReal.escuchar<AsistenciaCambiadaDto>('AsistenciaCambiada', ({ turnoId, atleta }) => {
      if (turnoId === this.elegidoId()) this.aplicarCambio(atleta);
    });
    tiempoReal.escuchar<TurnoDto>('TurnoActualizado', turno => this.turnoActualizado(turno));
    tiempoReal.escuchar<string[]>('HorarioCambiado', fechas => {
      if (fechas.includes(this.reloj.hoy())) void this.cargarTurnos();
    });
    tiempoReal.alReconectar(() => void this.cargarTurnos());
    // A medianoche pasa sola a los turnos del nuevo día.
    this.reloj.alCambiarDia(() => {
      this.elegidoId.set(null);
      void this.cargarTurnos();
    });
  }

  /**
   * Cambiaron cupos, asistencias o fase: se reemplaza ese turno en la lista. Sus atletas solo se vuelven a pedir
   * si cambió la cantidad de reservas; las asistencias ya llegan una por una con AsistenciaCambiada.
   */
  private turnoActualizado(turno: TurnoDto): void {
    if (!this.turnos().some(t => t.id === turno.id)) return;
    this.turnos.update(turnos => turnos.map(t => t.id === turno.id ? turno : t));
    if (turno.id !== this.elegidoId()) return;
    if (turno.reservados !== (this.lista()?.atletas.length ?? -1)) void this.cargarLista();
  }
}

function conCambio(atletas: AtletaCheckInDto[], atleta: AtletaCheckInDto): AtletaCheckInDto[] {
  if (atleta.quitado) return atletas.filter(a => a.reservaId !== atleta.reservaId);
  const existe = atletas.some(a => a.reservaId === atleta.reservaId);
  return existe ? atletas.map(a => a.reservaId === atleta.reservaId ? atleta : a) : [...atletas, atleta];
}

/** El último en curso; si no hay, el próximo; si no, el último del día. */
function turnoPorDefecto(turnos: TurnoDto[]): TurnoDto | undefined {
  return turnos.filter(t => t.fase === 'EnCurso').pop() ?? turnos.find(t => t.fase === 'Programado') ?? turnos.at(-1);
}
