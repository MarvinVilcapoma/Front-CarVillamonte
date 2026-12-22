import { Component, input, output } from '@angular/core';

/**
 * Panel que entra por la derecha con fondo oscuro, para formularios.
 * El contenido va dentro; los botones finales, en un elemento con el atributo "pie".
 */
@Component({
  selector: 'app-panel-lateral',
  host: { '(document:keydown.escape)': 'cerrar.emit()' },
  template: `
    <div class="fondo" (click)="cerrar.emit()"></div>
    <aside class="panel" [style.width.px]="ancho()" role="dialog" [attr.aria-label]="titulo()">
      <header>
        <div>
          <h2 class="titulo">{{ titulo() }}</h2>
          @if (subtitulo()) { <div class="subtitulo">{{ subtitulo() }}</div> }
        </div>
        <button class="boton-icono" type="button" (click)="cerrar.emit()" aria-label="Cerrar" title="Cerrar (Esc)"><span class="icono">close</span></button>
      </header>
      <div class="cuerpo"><ng-content /></div>
      <footer><ng-content select="[pie]" /></footer>
    </aside>
  `,
  styles: `
    .fondo { position: fixed; inset: 0; background: rgba(0, 0, 0, 0.6); z-index: 50; }
    .panel {
      position: fixed; top: 0; right: 0; bottom: 0; max-width: 100%; z-index: 51; background: var(--tarjeta);
      border-left: 1px solid #262626; display: flex; flex-direction: column;
    }
    header { flex: none; display: flex; align-items: flex-start; justify-content: space-between; gap: 12px; padding: 24px 24px 0; }
    h2 { font-size: 34px; }
    .subtitulo { font-size: 13px; color: var(--tenue); margin-top: 4px; }
    .cuerpo { flex: 1; min-height: 0; overflow-y: auto; padding: 20px 24px; display: flex; flex-direction: column; gap: 16px; }
    footer { flex: none; padding: 0 24px 24px; display: flex; flex-direction: column; gap: 10px; }
    footer:empty { display: none; }
  `
})
export class PanelLateral {
  readonly titulo = input.required<string>();
  readonly subtitulo = input<string>('');
  readonly ancho = input(420);
  readonly cerrar = output<void>();
}
