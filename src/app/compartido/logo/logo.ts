import { Component, computed, input } from '@angular/core';

/** La "V" dorada en su recuadro negro. */
@Component({
  selector: 'app-logo',
  template: `
    <div class="caja" [style.width.px]="tamano()" [style.height.px]="tamano()" [style.border-radius.px]="radio()">
      <span class="texto-oro" [style.font-size.px]="letra()">V</span>
    </div>
  `,
  styles: `
    .caja { background: #000; border: 1px solid rgba(201, 162, 39, 0.6); display: flex; align-items: center; justify-content: center; flex: none; }
    span { font-family: 'Bebas Neue', sans-serif; line-height: 1; padding-top: 8%; }
  `
})
export class Logo {
  readonly tamano = input(46);
  protected readonly radio = computed(() => Math.round(this.tamano() * 0.24));
  protected readonly letra = computed(() => Math.round(this.tamano() * 0.87));
}
