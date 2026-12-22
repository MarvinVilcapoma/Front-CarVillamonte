import { Component, OnInit, computed, inject, input, output, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { PanelLateral } from '../../../compartido/panel-lateral/panel-lateral';
import { CatalogosDatos } from '../../../core/datos/catalogos.datos';
import { PlanDto, TipoPlan } from '../../../core/modelos/tipos';
import { Avisos } from '../../../core/ui/avisos';
import { Confirmaciones } from '../../../core/ui/confirmaciones';
import { Envio } from '../../../core/ui/envio';
import { soles } from '../../../core/utiles/textos';

/** Crear, editar o desactivar un plan del catálogo. */
@Component({
  selector: 'app-formulario-plan',
  imports: [FormsModule, PanelLateral],
  template: `
    <app-panel-lateral [titulo]="plan() ? 'Editar plan' : 'Nuevo plan'" (cerrar)="cerrar.emit()">
      <label class="etiqueta">Nombre del plan<input class="campo" [ngModel]="nombre()" (ngModelChange)="nombre.set($event)" placeholder="Ej. Plus"></label>
      @if (envio.campo('nombre'); as error) { <div class="error-texto">{{ error }}</div> }
      <div class="etiqueta">Tipo
        <div class="segmentos">
          <button type="button" [class.activo]="tipo() === 'Regular'" (click)="tipo.set('Regular')">Regular · Lun–Vie</button>
          <button type="button" [class.activo]="tipo() === 'FinDeSemana'" (click)="tipo.set('FinDeSemana')">Fin de semana</button>
        </div>
      </div>
      <div class="tres">
        <label class="etiqueta">Clases<input class="campo" type="number" min="1" max="60" [ngModel]="clases()" (ngModelChange)="clases.set(+$event)"></label>
        <label class="etiqueta">Semanas<input class="campo" type="number" min="1" max="12" [ngModel]="semanas()" (ngModelChange)="semanas.set(+$event)"></label>
        <label class="etiqueta">Precio (S/)<input class="campo" type="number" min="0" step="1" [ngModel]="precio()" (ngModelChange)="precio.set(+$event)"></label>
      </div>
      <div class="resaltado">
        <div class="titulo oro vista">{{ vistaPrevia() }}</div>
        <div class="texto-claro">{{ vigencia() }}</div>
      </div>
      @if (envio.general()) { <div class="error-texto">{{ envio.general() }}</div> }
      <div pie>
        <button class="boton-oro boton-ancho" type="button" [disabled]="envio.ocupado()" (click)="guardar()">{{ envio.ocupado() ? 'Guardando…' : 'Guardar plan' }}</button>
        @if (plan()) {
          <button class="boton-peligro boton-ancho" type="button" [disabled]="envio.ocupado()" (click)="desactivar()">Desactivar plan</button>
        }
      </div>
    </app-panel-lateral>
  `,
  styles: `
    .tres { display: grid; grid-template-columns: repeat(3, minmax(0, 1fr)); gap: 10px; }
    .vista { font-size: 24px; }
    .texto-claro { font-size: 13px; color: var(--texto-2); }
  `
})
export class FormularioPlan implements OnInit {
  private readonly catalogos = inject(CatalogosDatos);
  private readonly avisos = inject(Avisos);
  private readonly confirmaciones = inject(Confirmaciones);

  readonly plan = input<PlanDto | null>(null);
  readonly cerrar = output<void>();
  readonly guardado = output<void>();

  protected readonly envio = new Envio();
  protected readonly nombre = signal('');
  protected readonly tipo = signal<TipoPlan>('Regular');
  protected readonly clases = signal(12);
  protected readonly semanas = signal(3);
  protected readonly precio = signal(0);

  protected readonly vistaPrevia = computed(() => `${this.clases() || '—'} clases · ${soles(this.precio() || 0)}`);
  protected readonly vigencia = computed(() => {
    const semanas = this.semanas();
    const dias = this.tipo() === 'Regular' ? ` (${semanas * 5} días hábiles)` : '';
    const porClase = this.clases() > 0 && this.precio() > 0 ? ` · ${soles(this.precio() / this.clases())} por clase` : '';
    return `Vigencia: ${semanas} ${semanas === 1 ? 'semana' : 'semanas'}${dias}${porClase}`;
  });

  ngOnInit(): void {
    const plan = this.plan();
    if (!plan) return;
    this.nombre.set(plan.nombre);
    this.tipo.set(plan.tipo);
    this.clases.set(plan.clases);
    this.semanas.set(plan.semanas);
    this.precio.set(plan.precio);
  }

  protected async guardar(): Promise<void> {
    if (!this.nombre().trim()) return this.envio.mostrarError('Ponle un nombre al plan.');
    const datos = { nombre: this.nombre().trim(), tipo: this.tipo(), clases: this.clases(), semanas: this.semanas(), precio: this.precio() };
    const plan = this.plan();
    const guardado = await this.envio.ejecutar(() => plan ? this.catalogos.editarPlan(plan.id, datos) : this.catalogos.crearPlan(datos));
    if (!guardado) return;
    this.avisos.exito(plan ? 'Plan actualizado' : `Plan “${guardado.nombre}” creado`);
    this.guardado.emit();
  }

  protected async desactivar(): Promise<void> {
    const plan = this.plan()!;
    const si = await this.confirmaciones.preguntar('Desactivar plan',
      `“${plan.nombre}” ya no se podrá asignar. Los atletas que lo tienen lo conservan hasta que venza.`, { aceptar: 'Sí, desactivar', peligro: true });
    if (!si) return;
    const hecho = await this.envio.ejecutar(async () => { await this.catalogos.cambiarEstadoPlan(plan.id, false); return true; });
    if (!hecho) return;
    this.avisos.exito('Plan desactivado');
    this.guardado.emit();
  }
}
