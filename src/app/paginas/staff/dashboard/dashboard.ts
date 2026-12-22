import { Component, computed, inject, signal } from '@angular/core';
import { InsigniaFase } from '../../../compartido/insignia-fase/insignia-fase';
import { Reportes } from './reportes';
import { TurnosDatos } from '../../../core/datos/turnos.datos';
import { DashboardDto, TurnoDto } from '../../../core/modelos/tipos';
import { Reloj } from '../../../core/tiempo-real/reloj';
import { TiempoReal } from '../../../core/tiempo-real/tiempo-real';
import { Avisos } from '../../../core/ui/avisos';
import { Pantalla } from '../../../core/ui/pantalla';
import { horaCorta } from '../../../core/utiles/fechas';

interface Indicador { rotulo: string; valor: string | number; detalle: string; oro?: boolean; }

/**
 * Resumen operativo de hoy, que llega completo con cada cambio (DashboardActualizado),
 * y reportes por rango de fechas en la otra pestaña.
 */
@Component({
  selector: 'app-dashboard',
  imports: [InsigniaFase, Reportes],
  templateUrl: './dashboard.html',
  styleUrl: './dashboard.scss'
})
export class Dashboard {
  private readonly turnos = inject(TurnosDatos);
  private readonly avisos = inject(Avisos);
  protected readonly pantalla = inject(Pantalla);

  protected readonly vista = signal<'Hoy' | 'Reportes'>('Hoy');
  protected readonly datos = signal<DashboardDto | null>(null);
  protected readonly horaCorta = horaCorta;
  protected readonly escala = computed(() => Math.max(16, ...(this.datos()?.detalle.map(t => t.cupo) ?? [])));
  protected readonly indicadores = computed<Indicador[]>(() => {
    const d = this.datos();
    if (!d) return [];
    return [
      { rotulo: 'Clases hoy', valor: d.turnos, detalle: `${d.finalizados} finalizadas · ${d.enCurso} en curso` },
      { rotulo: 'Reservas', valor: d.reservas, detalle: `de ${d.cupos} cupos disponibles` },
      { rotulo: 'Asistencia real', valor: d.asistentes, detalle: `${d.porcentajeAsistencia}% de reservas en clases iniciadas`, oro: true },
      { rotulo: 'Ocupación', valor: `${d.porcentajeOcupacion}%`, detalle: 'reservas sobre cupos' }
    ];
  });

  constructor() {
    const tiempoReal = inject(TiempoReal);
    tiempoReal.escuchar<DashboardDto>('DashboardActualizado', datos => this.datos.set(datos));
    tiempoReal.alReconectar(() => void this.cargar());
    // A medianoche empieza un día nuevo: se pide el resumen de hoy aunque la API también lo envía.
    inject(Reloj).alCambiarDia(() => void this.cargar());
    void this.cargar();
  }

  protected porcentaje(turno: TurnoDto): number {
    return Math.min(100, Math.round((turno.reservados / turno.cupo) * 100));
  }

  protected alto(valor: number): number {
    return Math.round((valor / this.escala()) * 100);
  }

  protected asistencia(turno: TurnoDto): string {
    return turno.fase === 'Programado' ? '—' : `${turno.asistieron}/${turno.reservados}`;
  }

  /** Etiqueta del eje: solo en las horas pares, para que no se amontonen. */
  protected etiquetaEje(turno: TurnoDto): string {
    const hora = horaCorta(turno.horaInicio);
    return hora.endsWith(':00') && Number(hora.slice(0, 2)) % 2 === 0 ? hora.slice(0, 2) + 'h' : '';
  }

  private async cargar(): Promise<void> {
    try {
      this.datos.set(await this.turnos.dashboard());
    } catch (error) {
      this.avisos.error(error);
    }
  }
}
