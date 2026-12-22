import { Component, DestroyRef, computed, inject, input, output, signal } from '@angular/core';

/** "Reenviar código", que se habilita cuando llega la hora que indicó la API (reenviarDesde). */
@Component({
  selector: 'app-boton-reenviar',
  template: `
    <button class="boton-texto" type="button" [disabled]="segundos() > 0 || ocupado()" (click)="reenviar.emit()">
      {{ segundos() > 0 ? 'Reenviar código en ' + segundos() + ' s' : 'Reenviar código' }}
    </button>
  `,
  styles: `button { font-size: 14px; align-self: center; } button:not(:disabled) { color: var(--oro); }`
})
export class BotonReenviar {
  readonly reenviarDesde = input.required<string>();
  readonly ocupado = input(false);
  readonly reenviar = output<void>();

  private readonly ahora = signal(Date.now());
  protected readonly segundos = computed(() =>
    Math.max(0, Math.ceil((new Date(this.reenviarDesde()).getTime() - this.ahora()) / 1000)));

  constructor() {
    const reloj = setInterval(() => this.ahora.set(Date.now()), 1000);
    inject(DestroyRef).onDestroy(() => clearInterval(reloj));
  }
}
