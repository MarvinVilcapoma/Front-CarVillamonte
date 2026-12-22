import { Component, input } from '@angular/core';
import { FaseTurno } from '../../core/modelos/tipos';
import { NOMBRE_FASE } from '../../core/utiles/textos';

/** "En curso" en oro, "Finalizada" apagada y "Programada" con borde. */
@Component({
  selector: 'app-insignia-fase',
  template: `<span class="insignia" [class.oro]="fase() === 'EnCurso'" [class.apagada]="fase() === 'Finalizado'">{{ nombres[fase()] }}</span>`
})
export class InsigniaFase {
  readonly fase = input.required<FaseTurno>();
  protected readonly nombres = NOMBRE_FASE;
}
