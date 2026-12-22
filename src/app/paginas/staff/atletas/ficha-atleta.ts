import { Component, OnInit, computed, inject, input, output, signal } from '@angular/core';
import { FinDeLista } from '../../../compartido/fin-de-lista/fin-de-lista';
import { PanelLateral } from '../../../compartido/panel-lateral/panel-lateral';
import { AtletasDatos } from '../../../core/datos/atletas.datos';
import { AtletaDto, MembresiaDto, ReservaDeAtletaDto, SemanaDto, TurnoCalendarioDto, TurnoDto } from '../../../core/modelos/tipos';
import { Reloj } from '../../../core/tiempo-real/reloj';
import { TiempoReal } from '../../../core/tiempo-real/tiempo-real';
import { Avisos } from '../../../core/ui/avisos';
import { Confirmaciones } from '../../../core/ui/confirmaciones';
import {
  DIAS_CORTOS, aFecha, fechaConAnio, fechaCorta, fechaLarga, horaCorta, hoyPeru, lunesDe, sumarDias, tiempoDesde
} from '../../../core/utiles/fechas';
import { recargaAgrupada } from '../../../core/utiles/recarga';
import { NOMBRE_DOCUMENTO, NOMBRE_ESTADO_MEMBRESIA, NOMBRE_ORIGEN, NOMBRE_SITUACION, lineaProfesor, soles } from '../../../core/utiles/textos';
import { VistaTurno, vistaDeTurno } from '../../atleta/calendario/celda-turno';

type Pestana = 'Reservar' | 'Proximas' | 'Planes' | 'Historial';

/** Lo que se puede ver de un atleta quitado: no reserva, pero se consulta su historia. */
const DE_QUITADO: Pestana[] = ['Planes', 'Historial'];

const TAMANO_HISTORIAL = 20;
/** Las próximas reservas de un atleta son pocas: llegan en un solo pedido. */
const TAMANO_PROXIMAS = 100;

/**
 * Ficha de un atleta para recepción: reservar o cancelar por él (cuando llama o no puede usar la web),
 * sus próximas reservas y su historial. Ve la misma semana que el atleta, con las mismas reglas; solo cancelar
 * no tiene el plazo mínimo del atleta.
 */
@Component({
  selector: 'app-ficha-atleta',
  imports: [PanelLateral, FinDeLista],
  templateUrl: './ficha-atleta.html',
  styleUrl: './ficha-atleta.scss'
})
export class FichaAtleta implements OnInit {
  private readonly datos = inject(AtletasDatos);
  private readonly avisos = inject(Avisos);
  private readonly confirmaciones = inject(Confirmaciones);
  private readonly tiempoReal = inject(TiempoReal);
  protected readonly reloj = inject(Reloj);

  readonly atleta = input.required<AtletaDto>();
  readonly cerrar = output<void>();
  /** Reservó o canceló: cambian las clases disponibles de su plan. */
  readonly cambiado = output<void>();

  private readonly elegida = signal<Pestana>('Reservar');
  /** Un atleta quitado no puede reservar: solo se ven sus planes y su historial. */
  protected readonly pestana = computed<Pestana>(() =>
    this.atleta().activo || DE_QUITADO.includes(this.elegida()) ? this.elegida() : 'Planes');
  /** Todos sus planes, también los vencidos y los quitados, del más reciente al más antiguo. */
  protected readonly todosLosPlanes = signal<MembresiaDto[]>([]);
  /** El día en que se le dio el rol de atleta por primera vez (en hora de Perú). */
  protected readonly atletaDesde = computed(() => this.diaEnPeru(this.atleta().habilitadoEn));
  protected readonly lunes = signal(lunesDe(this.reloj.hoy()));
  protected readonly fecha = signal(this.reloj.hoy());
  protected readonly semana = signal<SemanaDto | null>(null);
  protected readonly proximas = signal<ReservaDeAtletaDto[]>([]);
  protected readonly historial = signal<ReservaDeAtletaDto[]>([]);
  protected readonly siguiente = signal<string | null>(null);
  protected readonly cargandoHistorial = signal(false);
  /** El turno o la reserva que se está enviando, para apagar solo ese botón. */
  protected readonly enviando = signal<string | null>(null);

  protected readonly nombresDocumento = NOMBRE_DOCUMENTO;
  protected readonly nombresEstado = NOMBRE_ESTADO_MEMBRESIA;
  protected readonly nombresSituacion = NOMBRE_SITUACION;
  protected readonly nombresOrigen = NOMBRE_ORIGEN;
  protected readonly horaCorta = horaCorta;
  protected readonly fechaCorta = fechaCorta;
  protected readonly lineaProfesor = lineaProfesor;
  protected readonly fechaConAnio = fechaConAnio;
  protected readonly tiempoDesde = tiempoDesde;
  protected readonly soles = soles;

  protected readonly planes = computed(() =>
    [this.atleta().planRegular, this.atleta().planFinDeSemana].filter((m): m is MembresiaDto => !!m));
  protected readonly dias = computed(() => [0, 1, 2, 3, 4, 5, 6].map(i => {
    const fecha = sumarDias(this.lunes(), i);
    return { fecha, nombre: DIAS_CORTOS[aFecha(fecha).getDay()], numero: aFecha(fecha).getDate() };
  }));
  protected readonly dia = computed(() => this.semana()?.dias.find(d => d.fecha === this.fecha()) ?? null);
  protected readonly tituloDia = computed(() => fechaLarga(this.fecha()));
  /** No se reserva en semanas pasadas: la flecha hacia atrás se apaga en la actual. */
  protected readonly esSemanaActual = computed(() => this.lunes() <= lunesDe(this.reloj.hoy()));

  constructor() {
    this.escucharCambios();
  }

  /** Aquí, y no en el constructor, porque necesita el atleta. */
  ngOnInit(): void {
    void this.recargar();
    void this.cargarHistorial(null);
  }

  protected elegirPestana(pestana: Pestana): void {
    this.elegida.set(pestana);
  }

  protected elegirDia(fecha: string): void {
    this.fecha.set(fecha);
  }

  protected cambiarSemana(paso: number): void {
    this.lunes.update(lunes => sumarDias(lunes, paso));
    const hoy = this.reloj.hoy();
    const fecha = sumarDias(this.fecha(), paso);
    this.fecha.set(fecha < hoy ? hoy : fecha);
    void this.cargarSemana();
  }

  protected vista(item: TurnoCalendarioDto): VistaTurno {
    return vistaDeTurno(item, { finDeSemana: this.dia()?.planRequerido === 'FinDeSemana' }, this.reloj.sigueCancelable(item));
  }

  /** El día de un instante de la API, en hora de Perú: a las 21:00 de Lima ya es el día siguiente en UTC. */
  protected diaEnPeru(instante: string): string {
    return hoyPeru(new Date(instante));
  }

  protected enviandoTurno(item: TurnoCalendarioDto): boolean {
    const clave = this.enviando();
    return clave !== null && (clave === item.turno.id || clave === item.miReservaId);
  }

  protected alPulsarTurno(item: TurnoCalendarioDto): void {
    if (item.estado === 'Disponible') void this.reservar(item.turno);
    else if (item.miReservaId && this.reloj.sigueCancelable(item)) void this.cancelar(item.miReservaId, item.turno);
  }

  /** Recepción cancela hasta que empieza el turno, si aún no tiene asistencia. */
  protected sePuedeCancelar(reserva: ReservaDeAtletaDto): boolean {
    return reserva.situacion === 'Pendiente' && this.reloj.minuto() < `${reserva.fecha}T${horaCorta(reserva.horaInicio)}`;
  }

  protected cancelarProxima(reserva: ReservaDeAtletaDto): void {
    void this.cancelar(reserva.id, reserva);
  }

  protected async cargarMas(): Promise<void> {
    if (!this.cargandoHistorial() && this.siguiente()) await this.cargarHistorial(this.siguiente());
  }

  private async reservar(turno: TurnoDto): Promise<void> {
    const si = await this.confirmaciones.preguntar('Reservar por el atleta',
      `¿Reservar para ${this.primerNombre()} el ${fechaLarga(turno.fecha)} a las ${horaCorta(turno.horaInicio)}? Se descuenta una clase de su plan y la verá en su app.`,
      { aceptar: 'Sí, reservar' });
    if (!si) return;
    await this.enviar(turno.id, () => this.datos.reservarPor(this.atleta().id, turno.id),
      `Reservado · ${fechaCorta(turno.fecha)} ${horaCorta(turno.horaInicio)}`);
  }

  private async cancelar(reservaId: string, turno: { fecha: string; horaInicio: string }): Promise<void> {
    const si = await this.confirmaciones.preguntar('Cancelar la reserva',
      `¿Cancelar la reserva de ${this.primerNombre()} del ${fechaLarga(turno.fecha)} a las ${horaCorta(turno.horaInicio)}? La clase vuelve a su plan.`,
      { aceptar: 'Sí, cancelar', peligro: true });
    if (!si) return;
    await this.enviar(reservaId, () => this.datos.cancelarPor(this.atleta().id, reservaId),
      `Reserva cancelada · ${fechaCorta(turno.fecha)} ${horaCorta(turno.horaInicio)}`);
  }

  private async enviar(clave: string, accion: () => Promise<unknown>, exito: string): Promise<void> {
    this.enviando.set(clave);
    try {
      await accion();
      this.avisos.exito(exito);
      this.cambiado.emit();
    } catch (error) {
      this.avisos.error(error);
    } finally {
      this.enviando.set(null);
      void this.recargar();
      void this.cargarHistorial(null);
    }
  }

  private primerNombre(): string {
    return this.atleta().nombre.split(' ')[0];
  }

  private escucharCambios(): void {
    const enLaSemana = (fecha: string) => fecha >= this.lunes() && fecha <= sumarDias(this.lunes(), 6);
    this.tiempoReal.escuchar<TurnoDto>('TurnoActualizado', turno => { if (enLaSemana(turno.fecha)) void this.cargarSemana(); });
    this.tiempoReal.escuchar<string[]>('HorarioCambiado', fechas => { if (fechas.some(enLaSemana)) void this.recargar(); });
    // Llega también cuando el propio atleta reserva o cancela desde su app.
    this.tiempoReal.escuchar<string>('AtletasCambiaron', id => { if (id === this.atleta().id) void this.recargar(); });
    this.tiempoReal.alReconectar(() => void this.recargar());
  }

  /** Agrupada: la reserva propia y su aviso de SignalR hacen un solo pedido. */
  private readonly recargar = recargaAgrupada(() => Promise.all([this.cargarSemanaYa(), this.cargarProximas(), this.cargarPlanes()]));
  private readonly cargarSemana = recargaAgrupada(() => this.cargarSemanaYa());

  private async cargarSemanaYa(): Promise<void> {
    try {
      this.semana.set(await this.datos.semana(this.atleta().id, this.lunes()));
    } catch (error) {
      this.avisos.error(error);
    }
  }

  /** La API las trae de la más lejana a la más cercana: se muestran en el orden en que ocurren. */
  private async cargarProximas(): Promise<void> {
    const pagina = await this.datos.reservas(this.atleta().id, { situacion: 'Pendiente', tamano: TAMANO_PROXIMAS }).catch(() => null);
    if (pagina) this.proximas.set([...pagina.items].reverse());
  }

  private async cargarPlanes(): Promise<void> {
    const planes = await this.datos.membresias(this.atleta().id, { estado: 'Todos' }).catch(() => null);
    if (planes) this.todosLosPlanes.set(planes);
  }

  private async cargarHistorial(cursor: string | null): Promise<void> {
    this.cargandoHistorial.set(true);
    try {
      const pagina = await this.datos.reservas(this.atleta().id, { estado: 'Todos', tamano: TAMANO_HISTORIAL, cursor });
      this.historial.update(lista => cursor ? [...lista, ...pagina.items] : pagina.items);
      this.siguiente.set(pagina.siguiente);
    } catch (error) {
      this.avisos.error(error);
    } finally {
      this.cargandoHistorial.set(false);
    }
  }
}
