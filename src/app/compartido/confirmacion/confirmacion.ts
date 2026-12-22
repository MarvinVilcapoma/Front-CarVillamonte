import { Component, inject } from '@angular/core';
import { Confirmaciones } from '../../core/ui/confirmaciones';

/** El diálogo de Confirmaciones. Va una sola vez, en la raíz de la app. */
@Component({
  selector: 'app-confirmacion',
  host: { '(document:keydown.escape)': 'confirmaciones.actual()?.responder(false)' },
  template: `
    @if (confirmaciones.actual(); as pregunta) {
      <div class="fondo" (click)="pregunta.responder(false)"></div>
      <div class="dialogo" role="alertdialog" [attr.aria-label]="pregunta.titulo">
        <h2 class="titulo">{{ pregunta.titulo }}</h2>
        <p>{{ pregunta.mensaje }}</p>
        <div class="botones">
          <button class="boton" type="button" (click)="pregunta.responder(false)">Volver</button>
          <button type="button" [class]="pregunta.peligro ? 'boton-peligro' : 'boton-oro'" (click)="pregunta.responder(true)">{{ pregunta.aceptar }}</button>
        </div>
      </div>
    }
  `,
  styles: `
    .fondo { position: fixed; inset: 0; background: rgba(0, 0, 0, 0.7); z-index: 90; }
    .dialogo {
      position: fixed; left: 50%; top: 50%; transform: translate(-50%, -50%); z-index: 91; width: min(440px, calc(100% - 32px));
      padding: 24px; border-radius: 18px; background: var(--tarjeta); border: 1px solid #262626; display: flex; flex-direction: column; gap: 12px;
    }
    h2 { font-size: 30px; }
    p { margin: 0; color: var(--texto-2); line-height: 1.5; }
    .botones { display: flex; justify-content: flex-end; gap: 10px; margin-top: 8px; flex-wrap: wrap; }
  `
})
export class Confirmacion {
  protected readonly confirmaciones = inject(Confirmaciones);
}
