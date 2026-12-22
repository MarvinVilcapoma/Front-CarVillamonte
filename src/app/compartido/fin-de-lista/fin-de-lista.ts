import { DestroyRef, Directive, ElementRef, inject, input, output } from '@angular/core';

/**
 * Marca el final de una lista con desplazamiento: avisa cuando se ve, para cargar la página siguiente sola.
 * Va como último elemento de la lista: <div appFinDeLista [activo]="!!siguiente()" (alcanzado)="cargarMas()"></div>.
 */
@Directive({ selector: '[appFinDeLista]' })
export class FinDeLista {
  /** false cuando no hay más páginas o ya se está cargando una. */
  readonly activo = input(true);
  readonly alcanzado = output<void>();

  constructor() {
    const elemento: HTMLElement = inject(ElementRef).nativeElement;
    // 200 px antes del final, para que la página siguiente llegue antes de que se note.
    const observador = new IntersectionObserver(entradas => {
      if (entradas.some(entrada => entrada.isIntersecting) && this.activo()) this.alcanzado.emit();
    }, { rootMargin: '0px 0px 200px 0px' });
    observador.observe(elemento);
    inject(DestroyRef).onDestroy(() => observador.disconnect());
  }
}
