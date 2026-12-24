import { Component, OnInit, computed, inject, input, output, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { CampoHora } from '../../../compartido/campo-hora/campo-hora';
import { PanelLateral } from '../../../compartido/panel-lateral/panel-lateral';
import { ConfiguracionDatos } from '../../../core/datos/configuracion.datos';
import { FeriadoDto, GuardarFeriadoRequest } from '../../../core/modelos/tipos';
import { Reloj } from '../../../core/tiempo-real/reloj';
import { Avisos } from '../../../core/ui/avisos';
import { Confirmaciones } from '../../../core/ui/confirmaciones';
import { Envio } from '../../../core/ui/envio';
import { fechaCorta, horaCorta } from '../../../core/utiles/fechas';

type Atencion = 'cerrado' | 'hasta' | 'normal';

/**
 * Crear o editar un día especial. Si con el cambio ese día cierra (o cierra antes) y tiene reservas, la API
 * dice cuántas se cancelan y se pide confirmación. La fecha no se edita: se desactiva y se crea otro.
 */
@Component({
  selector: 'app-formulario-feriado',
  imports: [FormsModule, PanelLateral, CampoHora],
  template: `
    <app-panel-lateral [titulo]="feriado() ? 'Editar día' : 'Nuevo día'" [subtitulo]="feriado() ? fechaCorta(feriado()!.fecha) : 'Feriado o día con horario especial'" (cerrar)="cerrar.emit()">
      <label class="etiqueta">Nombre<input class="campo" name="nombre" [(ngModel)]="nombre" maxlength="100" placeholder="Ej. Aniversario del local"></label>
      @if (envio.campo('nombre'); as error) { <div class="error-texto">{{ error }}</div> }

      @if (!feriado()) {
        <label class="etiqueta">Fecha<input class="campo" type="date" name="fecha" [(ngModel)]="fecha"></label>
        @if (envio.campo('fecha'); as error) { <div class="error-texto">{{ error }}</div> }
        <div class="etiqueta">¿Se repite?
          <div class="segmentos">
            <button type="button" [class.activo]="seRepite()" (click)="seRepite.set(true)">Todos los años</button>
            <button type="button" [class.activo]="!seRepite()" (click)="seRepite.set(false)">Solo ese año</button>
          </div>
        </div>
      } @else {
        <div class="nota">{{ feriado()!.seRepite ? 'Se repite todos los años.' : 'Solo ese año.' }} Para cambiar la fecha, desactívalo y crea otro.</div>
      }

      <div class="etiqueta">Tipo de día
        <div class="segmentos">
          <button type="button" [class.activo]="esFeriado()" (click)="esFeriado.set(true)">Feriado</button>
          <button type="button" [class.activo]="!esFeriado()" (click)="esFeriado.set(false)">Día normal</button>
        </div>
      </div>
      <div class="nota">{{ esFeriado() ? 'Se reserva con el plan de fin de semana, como sábado y domingo.' : 'Sigue con el plan regular: solo cambia el horario (por ejemplo, un 24 de diciembre).' }}</div>

      <div class="etiqueta">Atención
        <div class="segmentos">
          <button type="button" [class.activo]="atencion() === 'cerrado'" (click)="atencion.set('cerrado')">Cerrado</button>
          <button type="button" [class.activo]="atencion() === 'hasta'" (click)="atencion.set('hasta')">Hasta una hora</button>
          <button type="button" [class.activo]="atencion() === 'normal'" (click)="atencion.set('normal')">Su horario</button>
        </div>
      </div>
      @if (atencion() === 'hasta') {
        <label class="etiqueta">Atiende hasta las<app-campo-hora name="cierraA" [(ngModel)]="cierraA" /></label>
      }
      <div class="resaltado"><span class="texto-claro">{{ efecto() }}</span></div>

      @if (envio.general()) { <div class="error-texto">{{ envio.general() }}</div> }
      <div pie>
        <button class="boton-oro boton-ancho" type="button" [disabled]="envio.ocupado()" (click)="guardar()">{{ envio.ocupado() ? 'Guardando…' : feriado() ? 'Guardar cambios' : 'Agregar día' }}</button>
        @if (feriado(); as f) {
          <button type="button" class="boton-ancho" [class]="f.activo ? 'boton-peligro' : 'boton-linea-oro'" [disabled]="envio.ocupado()" (click)="cambiarEstado(f)">
            {{ f.activo ? 'Desactivar' : 'Activar' }}
          </button>
        }
      </div>
    </app-panel-lateral>
  `,
  styles: `
    .nota { font-size: 12px; color: #8a8a8a; line-height: 1.4; margin-top: -4px; }
    .texto-claro { font-size: 13px; color: var(--texto-2); line-height: 1.45; }
  `
})
export class FormularioFeriado implements OnInit {
  private readonly datos = inject(ConfiguracionDatos);
  private readonly avisos = inject(Avisos);
  private readonly confirmaciones = inject(Confirmaciones);
  private readonly reloj = inject(Reloj);

  readonly feriado = input<FeriadoDto | null>(null);
  /** El año que se está viendo: un día nuevo propone una fecha de ese año. */
  readonly anio = input.required<number>();
  readonly cerrar = output<void>();
  readonly guardado = output<void>();

  protected readonly envio = new Envio();
  protected readonly fechaCorta = fechaCorta;
  protected nombre = '';
  protected fecha = '';
  protected cierraA = '13:00';
  protected readonly seRepite = signal(false);
  protected readonly esFeriado = signal(true);
  protected readonly atencion = signal<Atencion>('cerrado');

  protected readonly efecto = computed(() => {
    if (this.atencion() === 'cerrado') return 'Ese día no hay clases: los turnos que aún no empiezan se desactivan, sus reservas se cancelan (cada atleta recupera su clase) y no se pueden crear otros.';
    if (this.atencion() === 'hasta') return 'Los turnos que empiezan a esa hora o después se desactivan y sus reservas se cancelan; los de antes siguen igual.';
    return 'Se atiende con los turnos que se creen para ese día. No se cancela nada.';
  });

  ngOnInit(): void {
    const f = this.feriado();
    const hoy = this.reloj.hoy();
    if (!f) {
      this.fecha = hoy.startsWith(String(this.anio())) ? hoy : `${this.anio()}-01-01`;
      return;
    }
    this.nombre = f.nombre;
    this.fecha = f.fecha;
    this.seRepite.set(f.seRepite);
    this.esFeriado.set(f.esFeriado);
    this.atencion.set(f.cerrado ? 'cerrado' : f.cierraA ? 'hasta' : 'normal');
    if (f.cierraA) this.cierraA = horaCorta(f.cierraA);
  }

  protected async guardar(): Promise<void> {
    const problema = this.validar();
    if (problema) return this.envio.mostrarError(problema);
    const f = this.feriado();
    const datos = this.armar();
    const guardado = await this.envio.ejecutar(() => this.confirmaciones.conConfirmacion(f ? 'Editar día' : 'Nuevo día', confirmar =>
      f ? this.datos.editarFeriado(f.id, datos, confirmar) : this.datos.crearFeriado(datos, confirmar)));
    if (!guardado) return;
    this.avisos.exito(f ? 'Día actualizado' : `“${guardado.nombre}” agregado`);
    this.guardado.emit();
  }

  protected async cambiarEstado(f: FeriadoDto): Promise<void> {
    if (f.activo && !await this.confirmaciones.preguntar('Desactivar día',
      `“${f.nombre}” vuelve a ser un día común. Los turnos que se desactivaron no vuelven solos: créalos en Gestión de clases si hacen falta.`,
      { aceptar: 'Sí, desactivar', peligro: true })) return;
    const hecho = await this.envio.ejecutar(() => this.confirmaciones.conConfirmacion('Activar día', async confirmar => {
      await this.datos.cambiarEstadoFeriado(f.id, !f.activo, confirmar);
      return true;
    }));
    if (!hecho) return;
    this.avisos.exito(f.activo ? 'Día desactivado' : 'Día activado');
    this.guardado.emit();
  }

  private validar(): string | null {
    if (this.nombre.trim().length < 3) return 'Escribe el nombre del día.';
    if (!this.feriado() && !this.fecha) return 'Elige la fecha.';
    if (this.atencion() === 'hasta' && !this.cierraA) return 'Indica hasta qué hora se atiende.';
    return null;
  }

  private armar(): GuardarFeriadoRequest {
    return {
      nombre: this.nombre.trim(), fecha: this.fecha, seRepite: this.seRepite(), esFeriado: this.esFeriado(),
      cerrado: this.atencion() === 'cerrado', cierraA: this.atencion() === 'hasta' ? this.cierraA : null
    };
  }
}
