import { Component, computed, inject, signal } from '@angular/core';
import { CatalogosDatos } from '../../../core/datos/catalogos.datos';
import { PlanDto } from '../../../core/modelos/tipos';
import { TiempoReal } from '../../../core/tiempo-real/tiempo-real';
import { Avisos } from '../../../core/ui/avisos';
import { plural, soles } from '../../../core/utiles/textos';
import { FormularioPlan } from './formulario-plan';

/** Catálogo de planes. Solo quien gestiona planes ve los botones de crear y editar. */
@Component({
  selector: 'app-planes',
  imports: [FormularioPlan],
  templateUrl: './planes.html',
  styleUrl: './planes.scss'
})
export class Planes {
  private readonly catalogos = inject(CatalogosDatos);
  private readonly avisos = inject(Avisos);

  protected readonly planes = signal<PlanDto[]>([]);
  protected readonly cargando = signal(true);
  protected readonly editando = signal<PlanDto | null | undefined>(undefined);
  protected readonly soles = soles;
  protected readonly plural = plural;

  protected readonly grupos = computed(() => [
    { titulo: 'Regular', detalle: 'Lunes a viernes · la vigencia cuenta solo días hábiles', planes: this.planes().filter(p => p.tipo === 'Regular') },
    { titulo: 'Fin de semana', detalle: 'Sábados, domingos y feriados con profesor', planes: this.planes().filter(p => p.tipo === 'FinDeSemana') }
  ]);

  constructor() {
    const tiempoReal = inject(TiempoReal);
    tiempoReal.escuchar('PlanesCambiaron', () => void this.cargar());
    tiempoReal.alReconectar(() => void this.cargar());
    void this.cargar();
  }

  protected vigencia(plan: PlanDto): string {
    const semanas = `${plan.semanas} ${plan.semanas === 1 ? 'semana' : 'semanas'}`;
    return plan.tipo === 'Regular' ? `${semanas} (${plan.semanas * 5} días hábiles)` : semanas;
  }

  protected alGuardar(): void {
    this.editando.set(undefined);
    void this.cargar();
  }

  private async cargar(): Promise<void> {
    try {
      this.planes.set(await this.catalogos.planes());
    } catch (error) {
      this.avisos.error(error);
    } finally {
      this.cargando.set(false);
    }
  }
}
