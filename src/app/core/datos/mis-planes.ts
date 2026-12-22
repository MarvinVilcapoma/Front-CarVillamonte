import { Injectable, computed, effect, inject, signal } from '@angular/core';
import { MisPlanesDto } from '../modelos/tipos';
import { Sesion } from '../sesion/sesion';
import { recargaAgrupada } from '../utiles/recarga';
import { ReservasDatos } from './reservas.datos';

/**
 * Los planes del atleta con sesión, compartidos: el calendario, Mis reservas y el aviso de plan leen los mismos.
 * Si varios piden refrescar por el mismo aviso de SignalR, sale un solo pedido a la API.
 */
@Injectable({ providedIn: 'root' })
export class MisPlanes {
  private readonly reservas = inject(ReservasDatos);
  private readonly sesion = inject(Sesion);

  readonly planes = signal<MisPlanesDto | null>(null);

  readonly refrescar = recargaAgrupada(async () => {
    if (this.sesion.esAtleta()) this.planes.set(await this.reservas.misPlanes());
  });

  private readonly usuarioId = computed(() => this.sesion.usuario()?.id ?? null);

  constructor() {
    // Otra persona en el mismo navegador no debe ver los planes de la anterior.
    effect(() => {
      this.usuarioId();
      this.planes.set(null);
    });
  }
}
