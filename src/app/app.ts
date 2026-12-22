import { DOCUMENT } from '@angular/common';
import { Component, inject } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { NavigationCancel, NavigationEnd, NavigationError, Router, RouterOutlet } from '@angular/router';
import { filter, take } from 'rxjs';
import { AvisoFlotante } from './compartido/aviso/aviso';
import { Confirmacion } from './compartido/confirmacion/confirmacion';

@Component({
  selector: 'app-root',
  imports: [RouterOutlet, AvisoFlotante, Confirmacion],
  template: `<router-outlet /><app-aviso /><app-confirmacion />`
})
export class App {
  private readonly documento = inject(DOCUMENT);

  constructor() {
    // La pantalla de carga de index.html se va cuando la primera pantalla ya está lista (guardas y carga perezosa incluidas).
    inject(Router).events.pipe(
      filter(evento => evento instanceof NavigationEnd || evento instanceof NavigationCancel || evento instanceof NavigationError),
      take(1),
      takeUntilDestroyed()
    ).subscribe(() => this.quitarPantallaDeCarga());
  }

  private quitarPantallaDeCarga(): void {
    const pantalla = this.documento.getElementById('pantalla-carga');
    if (!pantalla) return;
    pantalla.classList.add('oculta');
    pantalla.addEventListener('transitionend', () => pantalla.remove(), { once: true });
    setTimeout(() => pantalla.remove(), 600);
  }
}
