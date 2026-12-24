import { Component, inject, input, output, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { CampoHora } from '../../../compartido/campo-hora/campo-hora';
import { PanelLateral } from '../../../compartido/panel-lateral/panel-lateral';
import { TurnosDatos } from '../../../core/datos/turnos.datos';
import { ConfiguracionTurnosDto, LARGO_DESCRIPCION_TURNO, ProfesorDto, TurnoDto } from '../../../core/modelos/tipos';
import { Avisos } from '../../../core/ui/avisos';
import { Confirmaciones } from '../../../core/ui/confirmaciones';
import { Envio } from '../../../core/ui/envio';
import { fechaLarga, horaCorta } from '../../../core/utiles/fechas';

/** Crear o editar un turno. profesorId vacío es circuito libre. */
@Component({
  selector: 'app-formulario-turno',
  imports: [FormsModule, PanelLateral, CampoHora],
  template: `
    <app-panel-lateral [titulo]="turno() ? 'Editar turno' : 'Nuevo turno'" [subtitulo]="dia()" (cerrar)="cerrar.emit()">
      <label class="etiqueta">Hora de inicio
        <app-campo-hora name="hora" [(ngModel)]="hora" [min]="config().primerIngreso.slice(0, 5)" [max]="config().ultimoIngreso.slice(0, 5)" />
      </label>
      @if (envio.campo('horaInicio'); as error) { <div class="error-texto">{{ error }}</div> }
      <label class="etiqueta">Coach
        <select class="campo" name="profesor" [(ngModel)]="profesorId">
          <option value="">Circuito libre · sin profesor</option>
          @for (p of profesores(); track p.id) { <option [value]="p.id">{{ p.nombre }}</option> }
        </select>
      </label>
      <label class="etiqueta">Cupo máximo
        <input class="campo" type="number" name="cupo" [(ngModel)]="cupo" min="1" [max]="config().cupoMaximo">
      </label>
      @if (envio.campo('cupo'); as error) { <div class="error-texto">{{ error }}</div> }
      <label class="etiqueta">Descripción <span class="tenue">(opcional)</span>
        <textarea class="campo area" name="descripcion" [(ngModel)]="descripcion" [maxlength]="largoDescripcion" rows="3"
          placeholder="Ej.: Funcional, movilidad y core, técnica de levantamiento…"></textarea>
      </label>
      <div class="contador tenue">{{ descripcion.length }}/{{ largoDescripcion }}</div>
      @if (envio.campo('descripcion'); as error) { <div class="error-texto">{{ error }}</div> }
      <div class="tenue nota">Cada turno dura {{ config().duracionMinutos }} minutos. Ingreso de {{ config().primerIngreso.slice(0, 5) }} a {{ config().ultimoIngreso.slice(0, 5) }}.</div>
      @if (envio.general()) { <div class="error-texto">{{ envio.general() }}</div> }

      <div pie>
        <button class="boton-oro boton-ancho" type="button" [disabled]="envio.ocupado()" (click)="guardar()">{{ envio.ocupado() ? 'Guardando…' : 'Guardar turno' }}</button>
        @if (turno()) {
          <button class="boton-peligro boton-ancho" type="button" [disabled]="envio.ocupado()" (click)="desactivar()">Cancelar este turno</button>
        }
      </div>
    </app-panel-lateral>
  `,
  styles: `
    .nota { font-size: 12px; }
    .area { height: auto; min-height: 76px; padding: 10px 14px; resize: vertical; line-height: 1.4; font-family: inherit; }
    .contador { font-size: 11px; text-align: right; margin-top: -6px; }
  `
})
export class FormularioTurno {
  private readonly turnos = inject(TurnosDatos);
  private readonly avisos = inject(Avisos);
  private readonly confirmaciones = inject(Confirmaciones);

  readonly turno = input<TurnoDto | null>(null);
  readonly fecha = input.required<string>();
  readonly config = input.required<ConfiguracionTurnosDto>();
  readonly profesores = input.required<ProfesorDto[]>();
  readonly cerrar = output<void>();
  readonly guardado = output<void>();

  protected readonly envio = new Envio();
  protected readonly dia = signal('');
  protected hora = '';
  protected profesorId = '';
  protected cupo = 16;
  protected descripcion = '';
  protected readonly largoDescripcion = LARGO_DESCRIPCION_TURNO;

  ngOnInit(): void {
    const turno = this.turno();
    this.dia.set(fechaLarga(turno?.fecha ?? this.fecha()));
    this.hora = horaCorta(turno?.horaInicio) || this.config().primerIngreso.slice(0, 5);
    this.profesorId = turno?.profesorId ?? '';
    this.cupo = turno?.cupo ?? 16;
    this.descripcion = turno?.descripcion ?? '';
  }

  protected async guardar(): Promise<void> {
    const datos = { horaInicio: this.hora, profesorId: this.profesorId || null, cupo: Number(this.cupo), descripcion: this.descripcion.trim() || null };
    const turno = this.turno();
    const guardado = await this.envio.ejecutar(() =>
      turno ? this.turnos.editar(turno.id, datos) : this.turnos.crear({ ...datos, fecha: this.fecha() }));
    if (!guardado) return;
    this.avisos.exito(turno ? 'Turno actualizado' : `Turno creado · ${this.hora}`);
    this.guardado.emit();
  }

  protected async desactivar(): Promise<void> {
    const turno = this.turno()!;
    const si = await this.confirmaciones.preguntar('Cancelar turno', `¿Cancelar el turno de las ${horaCorta(turno.horaInicio)}? Los atletas que reservaron recuperan su clase.`, { aceptar: 'Sí, cancelar', peligro: true });
    if (!si) return;
    const hecho = await this.envio.ejecutar(async () => {
      await this.confirmaciones.conConfirmacion('Cancelar turno', confirmar => this.turnos.desactivar(turno.id, confirmar));
      return true;
    });
    if (!hecho) return;
    this.avisos.exito('Turno cancelado');
    this.guardado.emit();
  }
}
