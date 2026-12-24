import { Component, computed, inject, input, output, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { CampoHora } from '../../../compartido/campo-hora/campo-hora';
import { PanelLateral } from '../../../compartido/panel-lateral/panel-lateral';
import { TurnosDatos } from '../../../core/datos/turnos.datos';
import { ConfiguracionTurnosDto, DiaSemana, LARGO_DESCRIPCION_TURNO, ProfesorDto } from '../../../core/modelos/tipos';
import { Avisos } from '../../../core/ui/avisos';
import { Confirmaciones } from '../../../core/ui/confirmaciones';
import { Envio } from '../../../core/ui/envio';
import { DIAS_CORTOS, MESES_CORTOS, aFecha, aMinutos, deMinutos, sumarDias } from '../../../core/utiles/fechas';
import { plural } from '../../../core/utiles/textos';

const DIAS_API: DiaSemana[] = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday'];

/** Crea los turnos de varios días y semanas de una vez. */
@Component({
  selector: 'app-generar-horario',
  imports: [FormsModule, PanelLateral, CampoHora],
  templateUrl: './generar-horario.html',
  styleUrl: './generar-horario.scss'
})
export class GenerarHorario {
  private readonly turnos = inject(TurnosDatos);
  private readonly avisos = inject(Avisos);
  private readonly confirmaciones = inject(Confirmaciones);

  readonly lunes = input.required<string>();
  readonly diaInicial = input.required<number>();
  readonly config = input.required<ConfiguracionTurnosDto>();
  readonly profesores = input.required<ProfesorDto[]>();
  readonly cerrar = output<void>();
  readonly generado = output<void>();

  protected readonly envio = new Envio();
  protected readonly dias = signal<boolean[]>([false, false, false, false, false, false, false]);
  protected readonly desde = signal('06:00');
  protected readonly hasta = signal('19:30');
  protected readonly cada = signal(30);
  protected readonly semanas = signal(1);
  protected readonly reemplazar = signal(true);
  protected profesorId = '';
  protected cupo = 16;
  protected descripcion = '';
  protected readonly largoDescripcion = LARGO_DESCRIPCION_TURNO;

  protected readonly etiquetaSemana = computed(() => {
    const lunes = aFecha(this.lunes());
    return `semana del ${lunes.getDate()} ${MESES_CORTOS[lunes.getMonth()]}`;
  });
  protected readonly botonesDias = computed(() => this.dias().map((activo, i) => {
    const fecha = aFecha(sumarDias(this.lunes(), i));
    return { activo, nombre: DIAS_CORTOS[fecha.getDay()].toUpperCase(), numero: fecha.getDate() };
  }));
  protected readonly porDia = computed(() => {
    const inicio = aMinutos(this.desde()), fin = aMinutos(this.hasta());
    return inicio <= fin ? Math.floor((fin - inicio) / this.cada()) + 1 : 0;
  });
  protected readonly cantidadDias = computed(() => this.dias().filter(Boolean).length);
  protected readonly resumen = computed(() => plural(this.porDia() * this.cantidadDias() * this.semanas(), 'turno'));
  protected readonly detalle = computed(() => this.armarDetalle());

  ngOnInit(): void {
    this.dias.update(dias => dias.map((_, i) => i === this.diaInicial()));
    this.desde.set(this.config().primerIngreso.slice(0, 5));
  }

  protected alternarDia(indice: number): void {
    this.dias.update(dias => dias.map((activo, i) => i === indice ? !activo : activo));
  }

  protected elegirDias(indices: number[]): void {
    this.dias.set(DIAS_API.map((_, i) => indices.includes(i)));
  }

  protected async generar(): Promise<void> {
    if (!this.cantidadDias()) return this.envio.mostrarError('Selecciona al menos un día.');
    if (!this.porDia()) return this.envio.mostrarError('El último ingreso debe ser después del primero.');
    const resultado = await this.envio.ejecutar(() => this.confirmaciones.conConfirmacion('Generar horario', confirmar =>
      this.turnos.generar(this.datos(confirmar))));
    if (!resultado) return;
    const omitidas = resultado.fechasOmitidas.length ? ` · ${plural(resultado.fechasOmitidas.length, 'día')} cerrado omitido` : '';
    this.avisos.exito(`${plural(resultado.creados, 'turno')} creado${resultado.creados === 1 ? '' : 's'}${omitidas}`);
    this.generado.emit();
  }

  private datos(confirmarCancelaciones: boolean) {
    return {
      semanaDe: this.lunes(), dias: DIAS_API.filter((_, i) => this.dias()[i]), semanas: this.semanas(),
      desde: this.desde(), hasta: this.hasta(), cadaMinutos: this.cada(), profesorId: this.profesorId || null,
      cupo: Number(this.cupo), descripcion: this.descripcion.trim() || null, reemplazar: this.reemplazar(), confirmarCancelaciones
    };
  }

  private armarDetalle(): string {
    const porDia = this.porDia();
    if (!porDia) return 'Horario no válido';
    const ultimo = aMinutos(this.desde()) + (porDia - 1) * this.cada();
    const salida = deMinutos(ultimo + this.config().duracionMinutos);
    const semanas = this.semanas() > 1 ? ` · ${this.semanas()} semanas` : '';
    return `${porDia} por día (${this.desde()} a ${deMinutos(ultimo)}, último sale ${salida}) · ${plural(this.cantidadDias(), 'día')}${semanas}`;
  }
}
