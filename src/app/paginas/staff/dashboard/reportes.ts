import { Component, computed, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { FinDeLista } from '../../../compartido/fin-de-lista/fin-de-lista';
import { ReportesDatos } from '../../../core/datos/reportes.datos';
import { AsistenciaAtletaDto, OcupacionDiaDto, PlanPorVencerDto } from '../../../core/modelos/tipos';
import { Reloj } from '../../../core/tiempo-real/reloj';
import { Avisos } from '../../../core/ui/avisos';
import { aFecha, aTextoFecha, fechaCorta, sumarDias } from '../../../core/utiles/fechas';
import { recargaAgrupada } from '../../../core/utiles/recarga';
import { soles } from '../../../core/utiles/textos';

type Vista = 'Ocupación' | 'Atletas' | 'Planes por vencer';
type Atajo = 'Hoy' | '7 días' | '30 días' | 'Este mes' | 'Mes pasado';
interface Indicador { rotulo: string; valor: string | number; detalle: string; oro?: boolean; }

const TAMANO_PAGINA = 30;
/** El Excel de clases acepta hasta 6 meses. */
const MESES_EXCEL = 6;

/** Reportes del dashboard por rango de fechas: ocupación por día, asistencia por atleta, planes por vencer y Excel. */
@Component({
  selector: 'app-reportes',
  imports: [FormsModule, FinDeLista],
  templateUrl: './reportes.html',
  styleUrl: './reportes.scss'
})
export class Reportes {
  private readonly datos = inject(ReportesDatos);
  private readonly avisos = inject(Avisos);
  private readonly hoy = inject(Reloj).hoy;

  protected readonly vistas: Vista[] = ['Ocupación', 'Atletas', 'Planes por vencer'];
  protected readonly atajos: Atajo[] = ['Hoy', '7 días', '30 días', 'Este mes', 'Mes pasado'];
  protected readonly fechaCorta = fechaCorta;
  protected readonly soles = soles;

  protected readonly vista = signal<Vista>('Ocupación');
  protected readonly atajo = signal<Atajo | null>('30 días');
  protected readonly desde = signal(sumarDias(this.hoy(), -29));
  protected readonly hasta = signal(this.hoy());
  protected readonly busqueda = signal('');
  protected readonly soloConFaltas = signal(false);
  protected readonly soloSinRenovar = signal(false);
  protected readonly cargando = signal(false);
  protected readonly descargando = signal(false);

  protected readonly dias = signal<OcupacionDiaDto[]>([]);
  protected readonly atletas = signal<AsistenciaAtletaDto[]>([]);
  protected readonly planes = signal<PlanPorVencerDto[]>([]);
  protected readonly siguiente = signal<string | null>(null);
  protected readonly total = signal<number | null>(null);

  protected readonly errorRango = computed(() => this.desde() > this.hasta() ? 'La fecha final debe ser igual o posterior a la inicial.' : '');
  protected readonly excelPermitido = computed(() => !this.errorRango() && this.hasta() <= ultimoDiaExcel(this.desde()));
  /** Del más antiguo al más reciente, para leer el gráfico de izquierda a derecha. */
  protected readonly diasCronologicos = computed(() => [...this.dias()].reverse());
  protected readonly escala = computed(() => Math.max(10, ...this.dias().map(d => d.reservas)));
  protected readonly indicadores = computed<Indicador[]>(() => indicadoresDe(this.dias()));

  private busquedaDiferida: ReturnType<typeof setTimeout> | undefined;

  constructor() {
    void this.recargar();
  }

  protected elegirVista(vista: Vista): void {
    this.vista.set(vista);
    void this.recargar();
  }

  protected elegirAtajo(atajo: Atajo): void {
    const [desde, hasta] = rangoDe(atajo, this.hoy());
    this.atajo.set(atajo);
    this.desde.set(desde);
    this.hasta.set(hasta);
    void this.recargar();
  }

  protected cambiarFecha(campo: 'desde' | 'hasta', valor: string): void {
    if (!valor) return;
    this.atajo.set(null);
    this[campo].set(valor);
    void this.recargar();
  }

  protected alBuscar(texto: string): void {
    this.busqueda.set(texto);
    clearTimeout(this.busquedaDiferida);
    this.busquedaDiferida = setTimeout(() => void this.recargar(), 300);
  }

  protected alternarConFaltas(): void {
    this.soloConFaltas.update(valor => !valor);
    void this.recargar();
  }

  protected alternarSinRenovar(): void {
    this.soloSinRenovar.update(valor => !valor);
    void this.recargar();
  }

  protected cargarMas(): void {
    const cursor = this.siguiente();
    if (cursor && !this.cargando()) void this.cargarPagina(cursor);
  }

  protected alto(valor: number): number {
    return Math.round((valor / this.escala()) * 100);
  }

  /** Etiqueta del eje: todas si son pocos días; si no, una de cada tantas para que no se amontonen. */
  protected etiquetaEje(indice: number, dia: OcupacionDiaDto): string {
    const salto = Math.ceil(this.dias().length / 10);
    return indice % salto === 0 ? fechaCorta(dia.fecha).slice(4) : '';
  }

  protected async descargarExcel(): Promise<void> {
    if (!this.excelPermitido()) return;
    await this.descargar(() => this.datos.excelClases(this.desde(), this.hasta()));
  }

  protected async descargarAtleta(atleta: AsistenciaAtletaDto): Promise<void> {
    await this.descargar(() => this.datos.excelAtleta(atleta.atletaId, this.desde(), this.hasta()));
  }

  /** Agrupada: cambiar varias cosas seguidas hace un solo pedido. */
  protected readonly recargar = recargaAgrupada(async () => {
    if (this.errorRango()) return;
    if (this.vista() === 'Ocupación') return this.cargarOcupacion();
    return this.cargarPagina(null);
  });

  private async cargarOcupacion(): Promise<void> {
    this.cargando.set(true);
    try {
      this.dias.set(await this.datos.ocupacion(this.desde(), this.hasta()));
    } catch (error) {
      this.avisos.error(error);
    } finally {
      this.cargando.set(false);
    }
  }

  private async cargarPagina(cursor: string | null): Promise<void> {
    this.cargando.set(true);
    try {
      if (this.vista() === 'Atletas') await this.cargarAtletas(cursor);
      else await this.cargarPlanes(cursor);
    } catch (error) {
      this.avisos.error(error);
    } finally {
      this.cargando.set(false);
    }
  }

  private async cargarAtletas(cursor: string | null): Promise<void> {
    const pagina = await this.datos.asistencia({
      ...this.filtrosDePagina(cursor), buscar: this.busqueda().trim(), conFaltas: this.soloConFaltas() || null
    });
    this.atletas.update(lista => cursor ? [...lista, ...pagina.items] : pagina.items);
    this.ponerPagina(cursor, pagina.siguiente, pagina.total);
  }

  private async cargarPlanes(cursor: string | null): Promise<void> {
    const pagina = await this.datos.planesPorVencer({
      ...this.filtrosDePagina(cursor), buscar: this.busqueda().trim(), renovado: this.soloSinRenovar() ? false : null
    });
    this.planes.update(lista => cursor ? [...lista, ...pagina.items] : pagina.items);
    this.ponerPagina(cursor, pagina.siguiente, pagina.total);
  }

  private filtrosDePagina(cursor: string | null) {
    return { desde: this.desde(), hasta: this.hasta(), tamano: TAMANO_PAGINA, cursor, conTotal: !cursor };
  }

  private ponerPagina(cursor: string | null, siguiente: string | null, total: number | null): void {
    this.siguiente.set(siguiente);
    if (!cursor) this.total.set(total);
  }

  private async descargar(accion: () => Promise<void>): Promise<void> {
    this.descargando.set(true);
    try {
      await accion();
      this.avisos.exito('Excel descargado');
    } catch (error) {
      this.avisos.error(error);
    } finally {
      this.descargando.set(false);
    }
  }
}

/** Fechas de cada atajo, contando hoy. */
function rangoDe(atajo: Atajo, hoy: string): [string, string] {
  const inicioDeMes = hoy.slice(0, 8) + '01';
  switch (atajo) {
    case 'Hoy': return [hoy, hoy];
    case '7 días': return [sumarDias(hoy, -6), hoy];
    case '30 días': return [sumarDias(hoy, -29), hoy];
    case 'Este mes': return [inicioDeMes, hoy];
    case 'Mes pasado': {
      const finMesPasado = sumarDias(inicioDeMes, -1);
      return [finMesPasado.slice(0, 8) + '01', finMesPasado];
    }
  }
}

/** Último día que acepta el Excel para un rango que empieza en desde: 6 meses menos un día. */
function ultimoDiaExcel(desde: string): string {
  const fecha = aFecha(desde);
  fecha.setMonth(fecha.getMonth() + MESES_EXCEL);
  fecha.setDate(fecha.getDate() - 1);
  return aTextoFecha(fecha);
}

function indicadoresDe(dias: OcupacionDiaDto[]): Indicador[] {
  const suma = (campo: keyof Pick<OcupacionDiaDto, 'turnos' | 'cupos' | 'reservas' | 'asistentes' | 'faltas'>) =>
    dias.reduce((total, dia) => total + dia[campo], 0);
  const [turnos, cupos, reservas, asistentes, faltas] = [suma('turnos'), suma('cupos'), suma('reservas'), suma('asistentes'), suma('faltas')];
  const porcentaje = (parte: number, todo: number) => todo ? Math.round((parte / todo) * 100) : 0;
  return [
    { rotulo: 'Clases', valor: turnos, detalle: `en ${dias.length} ${dias.length === 1 ? 'día' : 'días'} con clases` },
    { rotulo: 'Reservas', valor: reservas, detalle: `de ${cupos} cupos · ${porcentaje(reservas, cupos)}% de ocupación` },
    { rotulo: 'Asistieron', valor: asistentes, detalle: `${porcentaje(asistentes, asistentes + faltas)}% de las clases terminadas`, oro: true },
    { rotulo: 'Faltaron', valor: faltas, detalle: 'reservas sin asistencia' }
  ];
}
