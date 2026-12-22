import { Component, computed, input } from '@angular/core';
import { MembresiaDto, TipoPlan } from '../../core/modelos/tipos';
import { fechaCorta } from '../../core/utiles/fechas';

/** El plan del atleta: clases usadas, reservadas y disponibles, cuánto le queda y los que siguen del mismo tipo. */
@Component({
  selector: 'app-tarjeta-plan',
  template: `
    @if (plan(); as p) {
      <div class="plan" [class.agotado]="p.disponibles === 0">
        <div class="cabecera">
          <div class="rotulo">{{ rotulo() }}</div>
          <div class="nombre">{{ p.nombrePlan }} · {{ p.clasesTotales }} clases</div>
          <div class="fechas">Del {{ inicio() }} al {{ fin() }} · {{ dias() }}</div>
        </div>
        <div class="disponibles">
          <span class="titulo" [style.color]="colorDisponibles()">{{ p.disponibles }}</span>
          <span>clases<br>disponibles</span>
        </div>
        <div class="detalle">
          <div class="barra barra-plan">
            <span class="gris" [style.width.%]="porcentaje(p.usadas)"></span>
            <span [style.width.%]="porcentaje(p.reservadas)"></span>
          </div>
          <div class="cifras">
            <span>{{ p.usadas }} usadas</span>
            <span class="oro">{{ p.reservadas }} reservadas</span>
            <span>{{ p.disponibles }} disponibles de {{ p.clasesTotales }}</span>
          </div>
        </div>
        @if (aviso()) { <div class="aviso">{{ aviso() }}</div> }
        @for (s of propios(); track s.id) {
          <div class="siguiente"><span class="icono">event_upcoming</span>{{ textoSiguiente(s) }}</div>
        }
      </div>
    } @else {
      <div class="sin-plan">
        <span class="icono">{{ tipo() === 'FinDeSemana' ? 'weekend' : 'event_busy' }}</span>
        <div>
          <strong>{{ tipo() === 'FinDeSemana' ? 'Sin plan de fin de semana' : 'Sin plan regular' }}</strong>
          <div class="tenue">{{ tipo() === 'FinDeSemana' ? 'Sábados, domingos y feriados con profesor.' : 'De lunes a viernes.' }} Pídelo en recepción.</div>
        </div>
      </div>
      @for (s of propios(); track s.id) {
        <div class="siguiente suelto"><span class="icono">event_upcoming</span>{{ textoSiguiente(s) }}</div>
      }
    }
  `,
  styles: `
    .plan {
      display: flex; align-items: center; flex-wrap: wrap; gap: 10px 18px; padding: 14px 18px; border-radius: 14px;
      background: var(--tarjeta); border: 1px solid var(--borde);
      &.agotado { border-color: rgba(224, 132, 111, 0.5); }
    }
    .cabecera { flex: 1 1 150px; min-width: 0; }
    .nombre { font-size: 16px; font-weight: 700; }
    .fechas { font-size: 12px; color: #7a7a7a; }
    .disponibles { display: flex; align-items: baseline; gap: 8px; font-size: 12px; color: #9a9a9a; line-height: 1.2; .titulo { font-size: 42px; } }
    .detalle { flex-basis: 100%; display: flex; flex-direction: column; gap: 6px; }
    .barra-plan { height: 8px; }
    .cifras { display: flex; flex-wrap: wrap; gap: 4px 14px; font-size: 12px; color: #9a9a9a; }
    .aviso { flex-basis: 100%; font-size: 13px; color: var(--error); }
    .siguiente {
      flex-basis: 100%; display: flex; align-items: center; gap: 8px; padding-top: 8px; border-top: 1px solid var(--borde);
      font-size: 12px; color: #9a9a9a; .icono { font-size: 18px; color: var(--oro); }
      &.suelto { border-top: 0; padding: 6px 4px 0; }
    }
    .sin-plan {
      display: flex; align-items: center; gap: 14px; padding: 14px 18px; border-radius: 14px; border: 1px dashed var(--borde-2);
      font-size: 12px; strong { font-size: 15px; } .icono { font-size: 26px; color: #5e5e5e; }
    }
  `
})
export class TarjetaPlan {
  readonly plan = input<MembresiaDto | null>(null);
  readonly tipo = input<TipoPlan>('Regular');
  /** Todos los planes que siguen (de cualquier tipo): la tarjeta muestra solo los suyos. */
  readonly siguientes = input<MembresiaDto[]>([]);

  protected readonly propios = computed(() => this.siguientes().filter(s => s.tipo === this.tipo()));

  protected readonly rotulo = computed(() => this.tipo() === 'FinDeSemana' ? 'Plan fin de semana' : 'Plan regular · Lun–Vie');
  protected readonly inicio = computed(() => fechaCorta(this.plan()!.fechaInicio));
  protected readonly fin = computed(() => fechaCorta(this.plan()!.fechaFin));

  protected readonly dias = computed(() => {
    const p = this.plan()!;
    if (p.estado === 'Vencida') return 'vencido';
    if (p.estado === 'PorIniciar') return 'aún no inicia';
    if (p.estado === 'Congelada') return 'congelado';
    const unidad = this.tipo() === 'FinDeSemana' ? 'días' : 'días hábiles';
    return p.diasRestantes === 1 ? 'último día' : `quedan ${p.diasRestantes} ${unidad}`;
  });

  protected readonly colorDisponibles = computed(() => {
    const disponibles = this.plan()!.disponibles;
    return disponibles === 0 ? 'var(--error)' : disponibles <= 2 ? 'var(--oro)' : '#fff';
  });

  protected readonly aviso = computed(() => {
    const p = this.plan()!;
    if (p.estado === 'Vencida') return `Este plan venció el ${this.fin()}. Acércate a recepción para renovarlo.`;
    if (p.disponibles === 0) return 'Usaste todas las clases de este plan. Acércate a recepción para renovarlo.';
    return '';
  });

  /** "Luego: Plan Base · 12 clases · del 10 ene al 6 feb". Con clases extra o un plan aparte, se suman. */
  protected textoSiguiente(s: MembresiaDto): string {
    const cuando = s.estado === 'PorIniciar' ? 'Luego' : 'También';
    return `${cuando}: ${s.nombrePlan} · ${s.clasesTotales} clases · del ${fechaCorta(s.fechaInicio)} al ${fechaCorta(s.fechaFin)}`;
  }

  protected porcentaje(clases: number): number {
    const total = this.plan()?.clasesTotales ?? 0;
    return total ? (clases / total) * 100 : 0;
  }
}
