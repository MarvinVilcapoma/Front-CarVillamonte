import { Component, computed, inject, signal } from '@angular/core';
import { InsigniaFase } from '../../../compartido/insignia-fase/insignia-fase';
import { CatalogosDatos } from '../../../core/datos/catalogos.datos';
import { TurnosDatos } from '../../../core/datos/turnos.datos';
import { ConfiguracionTurnosDto, ProfesorDto, TurnoDto } from '../../../core/modelos/tipos';
import { TiempoReal } from '../../../core/tiempo-real/tiempo-real';
import { Reloj } from '../../../core/tiempo-real/reloj';
import { Avisos } from '../../../core/ui/avisos';
import { Confirmaciones } from '../../../core/ui/confirmaciones';
import { Pantalla } from '../../../core/ui/pantalla';
import { DIAS_CORTOS, aFecha, fechaLarga, horaCorta, lunesDe, rangoSemana, sumarDias } from '../../../core/utiles/fechas';
import { plural } from '../../../core/utiles/textos';
import { FormularioTurno } from './formulario-turno';
import { GenerarHorario } from './generar-horario';

type Panel = { tipo: 'turno'; turno: TurnoDto | null } | { tipo: 'generar' } | null;

/** Horarios, coaches y cupos de cada día. */
@Component({
  selector: 'app-gestion',
  imports: [InsigniaFase, FormularioTurno, GenerarHorario],
  templateUrl: './gestion.html',
  styleUrl: './gestion.scss'
})
export class Gestion {
  private readonly turnosDatos = inject(TurnosDatos);
  private readonly catalogos = inject(CatalogosDatos);
  private readonly avisos = inject(Avisos);
  private readonly confirmaciones = inject(Confirmaciones);
  protected readonly pantalla = inject(Pantalla);

  protected readonly reloj = inject(Reloj);
  protected readonly lunes = signal(lunesDe(this.reloj.hoy()));
  protected readonly fecha = signal(this.reloj.hoy());
  protected readonly turnos = signal<TurnoDto[]>([]);
  protected readonly config = signal<ConfiguracionTurnosDto | null>(null);
  protected readonly profesores = signal<ProfesorDto[]>([]);
  protected readonly panel = signal<Panel>(null);
  protected readonly cargando = signal(true);
  protected readonly horaCorta = horaCorta;

  protected readonly dias = computed(() => [0, 1, 2, 3, 4, 5, 6].map(i => {
    const fecha = sumarDias(this.lunes(), i);
    return { fecha, nombre: DIAS_CORTOS[aFecha(fecha).getDay()], numero: aFecha(fecha).getDate() };
  }));
  protected readonly tituloSemana = computed(() => rangoSemana(this.lunes(), sumarDias(this.lunes(), 6)));
  protected readonly tituloDia = computed(() => fechaLarga(this.fecha()));
  protected readonly indiceDia = computed(() => this.dias().findIndex(d => d.fecha === this.fecha()));
  protected readonly esPasado = computed(() => this.fecha() < this.reloj.hoy());

  constructor() {
    this.escucharCambios();
    void this.cargarCatalogos();
    void this.cargarTurnos();
  }

  protected elegirDia(fecha: string): void {
    this.fecha.set(fecha);
    void this.cargarTurnos();
  }

  /** Por qué "Editar" está apagado; null si se puede editar. */
  protected motivoSinEditar(turno: TurnoDto): string | null {
    if (turno.fase === 'EnCurso') return 'La clase ya empezó: no se edita';
    return turno.fase === 'Finalizado' ? 'La clase ya terminó: no se edita' : null;
  }

  protected cambiarSemana(dias: number): void {
    this.lunes.update(lunes => sumarDias(lunes, dias));
    this.elegirDia(sumarDias(this.fecha(), dias));
  }

  protected abrirTurno(turno: TurnoDto | null): void {
    if (this.config()) this.panel.set({ tipo: 'turno', turno });
  }

  protected abrirGenerar(): void {
    if (this.config()) this.panel.set({ tipo: 'generar' });
  }

  protected alGuardar(): void {
    this.panel.set(null);
    void this.cargarTurnos();
  }

  protected async dejarSinClases(): Promise<void> {
    const si = await this.confirmaciones.preguntar('Dejar el día sin clases',
      `Se cancelan los turnos de ${this.tituloDia()} que aún no empiezan y sus reservas. Cada atleta recupera su clase.`,
      { aceptar: 'Sí, dejar sin clases', peligro: true });
    if (!si) return;
    try {
      const resultado = await this.turnosDatos.dejarDiaSinClases(this.fecha(), true);
      this.avisos.exito(`${plural(resultado.turnosDesactivados, 'turno')} cancelado${resultado.turnosDesactivados === 1 ? '' : 's'} · ${plural(resultado.reservasCanceladas, 'reserva')} devuelta${resultado.reservasCanceladas === 1 ? '' : 's'}`);
      await this.cargarTurnos();
    } catch (error) {
      this.avisos.error(error);
    }
  }

  private async cargarCatalogos(): Promise<void> {
    try {
      const [config, profesores] = await Promise.all([this.turnosDatos.configuracion(), this.catalogos.profesores()]);
      this.config.set(config);
      this.profesores.set(profesores);
    } catch (error) {
      this.avisos.error(error);
    }
  }

  private async cargarTurnos(): Promise<void> {
    const fecha = this.fecha();
    this.cargando.set(true);
    try {
      const turnos = await this.turnosDatos.delDia(fecha);
      if (fecha === this.fecha()) this.turnos.set(turnos);
    } catch (error) {
      this.avisos.error(error);
    } finally {
      this.cargando.set(false);
    }
  }

  private escucharCambios(): void {
    const tiempoReal = inject(TiempoReal);
    tiempoReal.escuchar<TurnoDto>('TurnoActualizado', turno =>
      this.turnos.update(turnos => turnos.map(t => t.id === turno.id ? turno : t)));
    tiempoReal.escuchar<string[]>('HorarioCambiado', fechas => {
      if (fechas.includes(this.fecha())) void this.cargarTurnos();
    });
    tiempoReal.alReconectar(() => void this.cargarTurnos());
    // A medianoche, si se estaba viendo "hoy", pasa solo al nuevo día.
    this.reloj.alCambiarDia((nuevo, anterior) => {
      if (this.fecha() !== anterior) return;
      this.lunes.set(lunesDe(nuevo));
      this.elegirDia(nuevo);
    });
  }
}
