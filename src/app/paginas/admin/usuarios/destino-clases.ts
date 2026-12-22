import { Component, OnInit, computed, input, output, signal } from '@angular/core';
import { ClasesDeCoachDto, DestinoClases, ReemplazoDto } from '../../../core/modelos/tipos';
import { plural } from '../../../core/utiles/textos';

type Opcion = 'trasladar' | 'cancelar';

/**
 * Antes de que un coach deje de serlo (se desactiva o se le quita el rol), qué pasa con sus clases futuras:
 * pasan a otro coach libre a esas horas o se cancelan (y cada atleta con reserva recupera su clase).
 */
@Component({
  selector: 'app-destino-clases',
  host: { '(document:keydown.escape)': 'volver.emit()' },
  template: `
    <div class="fondo" (click)="volver.emit()"></div>
    <div class="dialogo" role="dialog" aria-label="Clases futuras del coach">
      <h2 class="titulo">Sus clases futuras</h2>
      <p>{{ nombre() }} tiene {{ textoClases() }}. Antes de {{ accion() }}, elige qué pasa con ellas.</p>

      <button type="button" class="opcion" [class.activa]="opcion() === 'trasladar'" [disabled]="!resumen().reemplazos.length" (click)="opcion.set('trasladar')">
        <span class="icono">swap_horiz</span>
        <span class="texto"><strong>Trasladarlas a otro coach</strong>
          <span>{{ resumen().reemplazos.length ? 'Las reservas se mantienen; solo cambia quién dicta. Primero, los libres a esas horas.' : 'No hay otro coach activo.' }}</span></span>
      </button>
      @if (opcion() === 'trasladar') {
        <div class="coaches">
          @for (c of resumen().reemplazos; track c.profesorId) {
            <button type="button" class="coach" [class.activa]="elegido() === c.profesorId" [class.ocupado]="c.cruces > 0" (click)="elegido.set(c.profesorId)">
              <span class="nombre">{{ c.nombre }}</span>
              <span class="estado">{{ c.cruces ? 'Ya dicta a esa hora en ' + plural(c.cruces, 'clase') : 'Libre' }}</span>
            </button>
          }
        </div>
      }

      <button type="button" class="opcion peligro" [class.activa]="opcion() === 'cancelar'" (click)="opcion.set('cancelar')">
        <span class="icono">event_busy</span>
        <span class="texto"><strong>Cancelar {{ resumen().clases === 1 ? 'la clase' : 'las ' + resumen().clases + ' clases' }}</strong>
          <span>{{ textoCancelar() }}</span></span>
      </button>

      <div class="botones">
        <button class="boton" type="button" (click)="volver.emit()">Volver</button>
        <button type="button" [class]="opcion() === 'cancelar' ? 'boton-peligro' : 'boton-oro'" [disabled]="!destino()" (click)="continuar()">
          {{ opcion() === 'cancelar' ? 'Cancelar clases y ' + accion() : 'Trasladar y ' + accion() }}
        </button>
      </div>
    </div>
  `,
  styles: `
    .fondo { position: fixed; inset: 0; background: rgba(0, 0, 0, 0.7); z-index: 90; }
    .dialogo {
      position: fixed; left: 50%; top: 50%; transform: translate(-50%, -50%); z-index: 91; width: min(480px, calc(100% - 32px));
      max-height: calc(100% - 32px); overflow-y: auto;
      padding: 24px; border-radius: 18px; background: var(--tarjeta); border: 1px solid #262626; display: flex; flex-direction: column; gap: 12px;
    }
    h2 { font-size: 30px; }
    p { margin: 0; color: var(--texto-2); line-height: 1.5; }
    .opcion {
      display: flex; align-items: center; gap: 12px; padding: 12px; border-radius: 12px; border: 1px solid #232323; background: #121212;
      color: var(--texto-2); text-align: left; cursor: pointer; font: inherit;
      .texto { flex: 1; display: flex; flex-direction: column; gap: 2px; strong { color: var(--texto); font-size: 14px; } span { font-size: 12px; color: #8a8a8a; line-height: 1.4; } }
      &.activa { border-color: var(--oro-borde); background: var(--oro-suave); > .icono { color: var(--oro); } }
      &.peligro.activa { border-color: rgba(229, 72, 77, .5); background: rgba(229, 72, 77, .08); > .icono { color: #e5484d; } }
      &:disabled { cursor: not-allowed; opacity: .45; }
    }
    .coaches { display: flex; flex-direction: column; gap: 4px; max-height: 220px; overflow-y: auto; padding-left: 12px; }
    .coach {
      display: flex; justify-content: space-between; gap: 12px; padding: 8px 12px; border-radius: 10px; border: 1px solid #1f1f1f;
      background: transparent; color: var(--texto-2); font: inherit; font-size: 13px; cursor: pointer; text-align: left;
      .estado { color: #8a8a8a; font-size: 12px; white-space: nowrap; }
      &.activa { border-color: var(--oro-borde); color: var(--texto); .estado { color: var(--oro); } }
      &.ocupado .estado { color: #c9a227; }
    }
    .botones { display: flex; justify-content: flex-end; gap: 10px; margin-top: 8px; flex-wrap: wrap; }
  `
})
export class DestinoClasesCoach implements OnInit {
  readonly nombre = input.required<string>();
  readonly resumen = input.required<ClasesDeCoachDto>();
  /** "desactivarlo" o "quitarle el rol de coach". */
  readonly accion = input.required<string>();
  readonly elegir = output<DestinoClases>();
  readonly volver = output<void>();

  protected readonly plural = plural;
  protected readonly libres = computed<ReemplazoDto[]>(() => this.resumen().reemplazos.filter(c => c.cruces === 0));
  /** Si hay un coach libre, se propone trasladar a él: cancelar es lo que se elige a conciencia. */
  protected readonly opcion = signal<Opcion | null>(null);
  protected readonly elegido = signal<string | null>(null);
  protected readonly textoClases = computed(() => {
    const { clases, reservas } = this.resumen();
    const conReservas = reservas ? ` con ${plural(reservas, 'reserva')}` : ' sin reservas';
    return plural(clases, 'clase futura', 'clases futuras') + conReservas;
  });
  protected readonly textoCancelar = computed(() => {
    const { reservas } = this.resumen();
    const base = 'Se pierden todas sus clases futuras.';
    return reservas ? `${base} Se cancelan ${plural(reservas, 'reserva')} y cada atleta recupera su clase.` : base;
  });
  protected readonly destino = computed<DestinoClases | null>(() => {
    if (this.opcion() === 'cancelar') return { cancelarClases: true };
    const coach = this.elegido();
    return this.opcion() === 'trasladar' && coach ? { reasignarA: coach } : null;
  });

  ngOnInit(): void {
    const primero = this.libres()[0];
    if (!primero) return;
    this.opcion.set('trasladar');
    this.elegido.set(primero.profesorId);
  }

  protected continuar(): void {
    const destino = this.destino();
    if (destino) this.elegir.emit(destino);
  }
}
