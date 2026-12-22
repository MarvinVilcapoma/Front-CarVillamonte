import { Component, inject, signal } from '@angular/core';
import { ActivatedRoute, Router } from '@angular/router';
import { Feriados } from './feriados';
import { Frases } from './frases';

type Seccion = 'feriados' | 'frases';

/** Configuración del local, solo para el administrador. La sección elegida queda en la URL (?seccion=frases). */
@Component({
  selector: 'app-configuracion',
  imports: [Feriados, Frases],
  template: `
    <div class="segmentos secciones">
      <button type="button" [class.activo]="seccion() === 'feriados'" (click)="elegir('feriados')"><span class="icono">event_busy</span>Feriados y horarios</button>
      <button type="button" [class.activo]="seccion() === 'frases'" (click)="elegir('frases')"><span class="icono">format_quote</span>Frases del televisor</button>
    </div>
    @if (seccion() === 'feriados') { <app-feriados /> } @else { <app-frases /> }
  `,
  styles: `
    :host { display: contents; }
    .secciones { max-width: 520px; button { display: inline-flex; align-items: center; justify-content: center; gap: 6px; .icono { font-size: 18px; } } }
  `
})
export class Configuracion {
  private readonly router = inject(Router);
  private readonly ruta = inject(ActivatedRoute);
  protected readonly seccion = signal<Seccion>(this.ruta.snapshot.queryParamMap.get('seccion') === 'frases' ? 'frases' : 'feriados');

  protected elegir(seccion: Seccion): void {
    this.seccion.set(seccion);
    void this.router.navigate([], { queryParams: { seccion: seccion === 'feriados' ? null : seccion }, replaceUrl: true });
  }
}
