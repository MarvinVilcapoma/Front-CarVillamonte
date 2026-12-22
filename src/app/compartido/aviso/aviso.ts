import { Component, inject } from '@angular/core';
import { Avisos, TipoAviso } from '../../core/ui/avisos';
import { Pantalla } from '../../core/ui/pantalla';

const ICONOS: Record<TipoAviso, string> = { exito: 'check_circle', error: 'cancel', advertencia: 'warning', info: 'info' };

/**
 * Píldora oscura abajo al centro, apiladas hacia arriba (estilo AdminHiitop / Multitech).
 * Los errores van en rojo oscuro; el resto en negro con el ícono del color de su tipo.
 * En el móvil se levantan sobre la barra de navegación inferior. Va una sola vez, en la raíz de la app.
 */
@Component({
  selector: 'app-aviso',
  template: `
    @if (avisos.lista().length) {
      <div class="pila" [class.sobre-barra]="pantalla.barraInferior()" aria-live="polite">
        @for (aviso of avisos.lista(); track aviso.id) {
          <div class="aviso" [class]="aviso.tipo" [attr.role]="aviso.tipo === 'error' ? 'alert' : 'status'">
            <span class="icono relleno">{{ iconos[aviso.tipo] }}</span>
            <span class="texto">{{ aviso.texto }}</span>
            <button type="button" (click)="avisos.cerrar(aviso.id)">Cerrar</button>
          </div>
        }
      </div>
    }
  `,
  styles: `
    .pila {
      position: fixed; inset: auto 0 24px 0; z-index: 2000; display: flex; flex-direction: column; align-items: center; gap: 8px;
      padding: 0 16px; pointer-events: none;
      &.sobre-barra { bottom: calc(88px + env(safe-area-inset-bottom)); }
    }
    .aviso {
      pointer-events: auto; width: max-content; max-width: min(640px, 100%); display: flex; align-items: center; gap: 12px;
      padding: 10px 10px 10px 16px; border-radius: 12px; background: #1b1b1b; border: 1px solid #2c2c2c; color: #fff;
      box-shadow: 0 14px 40px rgba(0, 0, 0, 0.6); font-size: 14px; font-weight: 500;
      animation: entrar .26s cubic-bezier(.2, .8, .2, 1);
      .icono { font-size: 20px; flex: none; }
      .texto { min-width: 0; line-height: 1.35; }
      button {
        flex: none; height: 32px; padding: 0 10px; border: 0; border-radius: 8px; cursor: pointer;
        background: rgba(255, 255, 255, 0.1); color: #fff; font: 600 13px 'Barlow', sans-serif;
        &:hover { background: rgba(255, 255, 255, 0.18); }
      }
      &.exito .icono { color: var(--oro); }
      &.advertencia .icono { color: #fbbf24; }
      &.info .icono { color: #7cc4f0; }
      &.error { background: #a3292f; border-color: #b8393f; .icono { color: #fff; } }
    }
    .relleno { font-variation-settings: 'FILL' 1; }
    @keyframes entrar { from { opacity: 0; transform: translateY(14px); } to { opacity: 1; transform: none; } }
    @media (prefers-reduced-motion: reduce) { .aviso { animation: none; } }
  `
})
export class AvisoFlotante {
  protected readonly avisos = inject(Avisos);
  protected readonly pantalla = inject(Pantalla);
  protected readonly iconos = ICONOS;
}
