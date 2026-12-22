import { Component, computed, inject } from '@angular/core';
import { MisPlanes } from '../../core/datos/mis-planes';
import { EstadoMembresia, MembresiaDto, MisPlanesDto } from '../../core/modelos/tipos';
import { Reloj } from '../../core/tiempo-real/reloj';
import { TiempoReal } from '../../core/tiempo-real/tiempo-real';
import { Avisos } from '../../core/ui/avisos';
import { fechaCorta } from '../../core/utiles/fechas';

/** Con estos estados el atleta tiene un plan que cuenta: puede reservar ya, desde su inicio o al volver de la pausa. */
const ESTADOS_ACTIVOS: EstadoMembresia[] = ['Vigente', 'PorIniciar', 'Congelada'];

const CONTACTO = 'Comunícate con recepción o con el administrador';

/**
 * Aviso para el atleta sin un plan activo: una franja arriba de cada pantalla y una notificación al entrar.
 * Se actualiza solo por SignalR: cuando recepción le asigna un plan, la franja desaparece y le avisa que ya puede reservar.
 */
@Component({
  selector: 'app-aviso-plan',
  template: `
    @if (mensaje(); as texto) {
      <div class="franja" role="status">
        <span class="icono">info</span>
        <div class="texto">
          <strong>{{ titulo() }}</strong>
          <span>{{ texto }}</span>
        </div>
      </div>
    }
  `,
  styles: `
    /* Sin aviso no ocupa lugar: así no suma un espacio de más arriba de la pantalla. */
    :host { display: contents; }
    .franja {
      display: flex; align-items: center; gap: 12px; padding: 12px 16px; border-radius: 14px;
      background: rgba(201, 162, 39, 0.08); border: 1px solid rgba(242, 210, 122, 0.45);
      > .icono { color: var(--oro); font-size: 24px; flex: none; }
    }
    .texto { flex: 1; display: flex; flex-direction: column; gap: 2px; font-size: 14px; strong { font-size: 15px; } span { color: var(--texto-2); } }
    @media (max-width: 600px) { .texto { font-size: 13px; } }
  `
})
export class AvisoPlan {
  private readonly misPlanes = inject(MisPlanes);
  private readonly avisos = inject(Avisos);
  private readonly tiempoReal = inject(TiempoReal);
  private readonly planes = this.misPlanes.planes;
  private avisoInicialMostrado = false;

  /** null mientras carga o si tiene un plan activo. */
  private readonly vencido = computed(() => {
    const planes = this.planes();
    if (!planes || this.activo(planes)) return null;
    return [planes.regular, planes.finDeSemana].find(p => p?.estado === 'Vencida') ?? null;
  });

  protected readonly titulo = computed(() => this.vencido() ? 'Tu plan venció' : 'No tienes un plan activo');

  protected readonly mensaje = computed(() => {
    const planes = this.planes();
    if (!planes || this.activo(planes)) return null;
    const vencido = this.vencido();
    return vencido
      ? `Tu plan ${vencido.nombrePlan} venció el ${fechaCorta(vencido.fechaFin)}. ${CONTACTO} para renovarlo y seguir reservando.`
      : `Aún no puedes reservar clases. ${CONTACTO} para que te asignen uno.`;
  });

  constructor() {
    void this.cargar();
    // Recepción asignó, renovó o quitó un plan.
    this.tiempoReal.escuchar('MisReservasCambiaron', () => void this.cargar());
    this.tiempoReal.alReconectar(() => void this.cargar());
    // A medianoche un plan puede vencer o empezar.
    inject(Reloj).alCambiarDia(() => void this.cargar());
  }

  /** Comparte el pedido con el calendario y Mis reservas: si piden a la vez, sale uno solo. */
  private async cargar(): Promise<void> {
    const antes = this.planes();
    await this.misPlanes.refrescar();
    const ahora = this.planes();
    if (ahora) this.notificar(antes, ahora);
  }

  /** Una notificación al entrar sin plan, y otra cuando se lo asignan con la app abierta. */
  private notificar(antes: MisPlanesDto | null, ahora: MisPlanesDto): void {
    if (!this.activo(ahora)) {
      if (!this.avisoInicialMostrado) this.avisos.advertencia(`${this.titulo()}. ${CONTACTO}.`);
      this.avisoInicialMostrado = true;
      return;
    }
    if (antes && !this.activo(antes)) this.avisos.exito(`¡Listo! Ya tienes tu plan ${this.planNuevo(ahora)?.nombrePlan ?? ''}. Ya puedes reservar.`);
  }

  private activo(planes: MisPlanesDto): boolean {
    return [planes.regular, planes.finDeSemana].some(p => !!p && ESTADOS_ACTIVOS.includes(p.estado));
  }

  private planNuevo(planes: MisPlanesDto): MembresiaDto | null {
    return [planes.regular, planes.finDeSemana].find(p => !!p && ESTADOS_ACTIVOS.includes(p.estado)) ?? null;
  }
}
