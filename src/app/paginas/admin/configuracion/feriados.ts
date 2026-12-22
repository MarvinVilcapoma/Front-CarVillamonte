import { Component, computed, inject, signal } from '@angular/core';
import { ConfiguracionDatos, EstadoLista, TAMANO_PAGINA } from '../../../core/datos/configuracion.datos';
import { FeriadoDto } from '../../../core/modelos/tipos';
import { Reloj } from '../../../core/tiempo-real/reloj';
import { Avisos } from '../../../core/ui/avisos';
import { fechaCorta, horaCorta } from '../../../core/utiles/fechas';
import { plural } from '../../../core/utiles/textos';
import { FinDeLista } from '../../../compartido/fin-de-lista/fin-de-lista';
import { FormularioFeriado } from './formulario-feriado';

/**
 * Feriados y días con horario especial de un año. Los nacionales ya vienen cargados y se repiten solos;
 * aquí se agregan los del local, se cambia cómo se atiende ese día o se desactivan.
 */
@Component({
  selector: 'app-feriados',
  imports: [FormularioFeriado, FinDeLista],
  templateUrl: './feriados.html',
  styleUrl: './configuracion.scss'
})
export class Feriados {
  private readonly datos = inject(ConfiguracionDatos);
  private readonly avisos = inject(Avisos);
  private readonly reloj = inject(Reloj);

  protected readonly anio = signal(Number(this.reloj.hoy().slice(0, 4)));
  protected readonly estado = signal<EstadoLista>('Activos');
  protected readonly feriados = signal<FeriadoDto[]>([]);
  protected readonly cargando = signal(true);
  private readonly mostrados = signal(TAMANO_PAGINA);
  protected readonly visibles = computed(() => this.feriados().slice(0, this.mostrados()));
  protected readonly hayMas = computed(() => this.feriados().length > this.mostrados());
  /** undefined: panel cerrado; null: nuevo; un feriado: editarlo. */
  protected readonly editando = signal<FeriadoDto | null | undefined>(undefined);
  protected readonly fechaCorta = fechaCorta;
  protected readonly resumen = computed(() =>
    plural(this.feriados().length, this.estado() === 'Activos' ? 'día' : 'día desactivado', this.estado() === 'Activos' ? 'días' : 'días desactivados'));

  constructor() {
    void this.cargar();
  }

  protected cambiarAnio(paso: number): void {
    this.anio.update(anio => anio + paso);
    void this.cargar();
  }

  protected elegirEstado(estado: EstadoLista): void {
    this.estado.set(estado);
    void this.cargar();
  }

  /** "Cerrado", "Atiende hasta 13:00" o "Horario normal". */
  protected atencion(f: FeriadoDto): string {
    if (f.cerrado) return 'Cerrado todo el día';
    return f.cierraA ? `Atiende hasta las ${horaCorta(f.cierraA)}` : 'Atiende con su horario';
  }

  protected pasado(f: FeriadoDto): boolean {
    return f.fecha < this.reloj.hoy();
  }

  protected mostrarMas(): void {
    this.mostrados.update(cantidad => cantidad + TAMANO_PAGINA);
  }

  protected alGuardar(): void {
    this.editando.set(undefined);
    void this.cargar();
  }

  private async cargar(): Promise<void> {
    this.cargando.set(true);
    this.mostrados.set(TAMANO_PAGINA);
    try {
      const lista = await this.datos.feriados(this.anio(), this.estado());
      this.feriados.set([...lista].sort((a, b) => a.fecha.localeCompare(b.fecha)));
    } catch (error) {
      this.avisos.error(error);
    } finally {
      this.cargando.set(false);
    }
  }
}
