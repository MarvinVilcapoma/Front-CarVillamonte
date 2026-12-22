import { Component, DestroyRef, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { AtletasDatos } from '../../../core/datos/atletas.datos';
import { CatalogosDatos } from '../../../core/datos/catalogos.datos';
import { FinDeLista } from '../../../compartido/fin-de-lista/fin-de-lista';
import { AtletaDto, FiltroCuenta, FiltroEstado, MembresiaDto, PlanDto, ResumenAtletasDto } from '../../../core/modelos/tipos';
import { TiempoReal } from '../../../core/tiempo-real/tiempo-real';
import { Avisos } from '../../../core/ui/avisos';
import { Confirmaciones } from '../../../core/ui/confirmaciones';
import { fechaCorta } from '../../../core/utiles/fechas';
import { recargaAgrupada } from '../../../core/utiles/recarga';
import { HabilitarAtleta } from './habilitar-atleta';
import { FichaAtleta } from './ficha-atleta';
import { MembresiaAtleta } from './membresia-atleta';

type Filtro = FiltroCuenta | 'SinPlan';

/** Con estos estados un plan cuenta: es lo mismo que usa el filtro "Sin plan" de la API. */
const PLAN_ACTIVO = ['Vigente', 'PorIniciar', 'Congelada'];

const TAMANO_PAGINA = 30;
const ESPERA_BUSQUEDA_MS = 300;

/** Lista de atletas: filtros, búsqueda, páginas que se cargan al bajar, membresía y volver a habilitar a los quitados. */
@Component({
  selector: 'app-atletas',
  imports: [FormsModule, HabilitarAtleta, MembresiaAtleta, FichaAtleta, FinDeLista],
  templateUrl: './atletas.html',
  styleUrl: './atletas.scss'
})
export class Atletas {
  private readonly atletasDatos = inject(AtletasDatos);
  private readonly catalogos = inject(CatalogosDatos);
  private readonly avisos = inject(Avisos);
  private readonly confirmaciones = inject(Confirmaciones);

  protected readonly atletas = signal<AtletaDto[]>([]);
  protected readonly resumen = signal<ResumenAtletasDto | null>(null);
  protected readonly planes = signal<PlanDto[]>([]);
  protected readonly siguiente = signal<string | null>(null);
  /** Cuántos coinciden con los filtros, para "Mostrando 30 de 120". */
  protected readonly total = signal<number | null>(null);
  protected readonly estado = signal<FiltroEstado>('Activos');
  protected readonly habilitando = signal<string | null>(null);
  protected readonly cargando = signal(false);
  protected readonly filtro = signal<Filtro>('Todos');
  protected readonly busqueda = signal('');
  protected readonly abierto = signal<AtletaDto | null>(null);
  /** El atleta cuya ficha de reservas está abierta. */
  protected readonly ficha = signal<AtletaDto | null>(null);
  protected readonly filtros: { valor: Filtro; texto: string }[] = [
    { valor: 'Todos', texto: 'Todos' }, { valor: 'Pendientes', texto: 'Pendientes' },
    { valor: 'ConCuenta', texto: 'Con cuenta' }, { valor: 'SinPlan', texto: 'Sin plan' }
  ];
  private temporizador?: ReturnType<typeof setTimeout>;

  constructor() {
    const tiempoReal = inject(TiempoReal);
    // Llega el Id de quien cambió: se actualiza solo su fila, sin perder lo que ya se cargó.
    tiempoReal.escuchar<string>('AtletasCambiaron', id => void this.actualizarFila(id));
    tiempoReal.escuchar('PlanesCambiaron', () => void this.cargarPlanes());
    tiempoReal.alReconectar(() => void this.recargar());
    inject(DestroyRef).onDestroy(() => clearTimeout(this.temporizador));
    void this.cargarPlanes();
    void this.recargar();
  }

  protected elegirEstado(estado: FiltroEstado): void {
    this.estado.set(estado);
    void this.recargar();
  }

  /** Vuelve a la lista a un atleta que se quitó: recupera su historial y puede volver a reservar con un plan. */
  protected async volverAHabilitar(atleta: AtletaDto): Promise<void> {
    const si = await this.confirmaciones.preguntar('Volver a habilitar',
      `¿Volver a habilitar a ${atleta.nombre}? Podrá ingresar y, con un plan, reservar otra vez.`, { aceptar: 'Sí, habilitar' });
    if (!si) return;
    this.habilitando.set(atleta.id);
    try {
      await this.atletasDatos.cambiarEstado(atleta.id, true);
      this.avisos.exito(`${atleta.nombre.split(' ')[0]} volvió a la lista`);
      await this.actualizarFila(atleta.id);
    } catch (error) {
      this.avisos.error(error);
    } finally {
      this.habilitando.set(null);
    }
  }

  protected elegirFiltro(filtro: Filtro): void {
    this.filtro.set(filtro);
    void this.recargar();
  }

  protected alBuscar(texto: string): void {
    this.busqueda.set(texto);
    clearTimeout(this.temporizador);
    this.temporizador = setTimeout(() => void this.recargar(), ESPERA_BUSQUEDA_MS);
  }

  protected async cargarMas(): Promise<void> {
    if (this.cargando() || !this.siguiente()) return;
    await this.cargarPagina(this.siguiente());
  }

  protected textoPlan(atleta: AtletaDto): string {
    const partes = [atleta.planFinDeSemana && `FDS ${atleta.planFinDeSemana.disponibles}/${atleta.planFinDeSemana.clasesTotales}`, textoMembresia(atleta.planRegular)];
    return partes.filter(Boolean).join(' · ') || 'Sin plan';
  }

  protected colorPlan(atleta: AtletaDto): string {
    const plan = atleta.planRegular ?? atleta.planFinDeSemana;
    if (!plan || plan.disponibles === 0 || plan.estado === 'Vencida') return 'var(--error)';
    return plan.disponibles <= 2 ? 'var(--oro)' : '#9a9a9a';
  }

  protected async alHabilitar(): Promise<void> {
    this.filtro.set('Todos');
    await this.recargar();
  }

  /** Abre el panel de un atleta que ya estaba en la lista, aunque no esté entre las filas cargadas. */
  protected async abrirAtleta(id: string): Promise<void> {
    try {
      this.abierto.set(await this.atletasDatos.obtener(id));
    } catch (error) {
      this.avisos.error(error);
    }
  }

  protected async alCambiarMembresia(): Promise<void> {
    const abierto = this.abierto();
    if (abierto) await this.actualizarFila(abierto.id);
  }

  protected async alCambiarReservas(): Promise<void> {
    const ficha = this.ficha();
    if (ficha) await this.actualizarFila(ficha.id);
  }

  /**
   * Trae solo a ese atleta y reemplaza su fila; si ya no cumple el filtro, la quita. Si no estaba en la lista
   * (alguien nuevo), recarga la primera página solo si aún no se bajó más, para no perder lo cargado.
   */
  private async actualizarFila(id: string): Promise<void> {
    void this.cargarResumen();
    const estaba = this.atletas().some(a => a.id === id);
    if (!estaba) {
      if (this.atletas().length <= TAMANO_PAGINA) void this.recargar();
      return;
    }
    const actualizado = await this.atletasDatos.obtener(id).catch(() => null);
    if (actualizado && this.coincide(actualizado)) this.atletas.update(lista => lista.map(a => a.id === id ? actualizado : a));
    else this.quitarFila(id);
    if (this.abierto()?.id === id) this.abierto.set(actualizado?.activo ? actualizado : null);
    if (this.ficha()?.id === id && actualizado) this.ficha.set(actualizado);
  }

  private quitarFila(id: string): void {
    this.atletas.update(lista => lista.filter(a => a.id !== id));
    this.total.update(total => total === null ? null : Math.max(0, total - 1));
  }

  /** Los mismos filtros que aplica la API (salvo la búsqueda, que se respeta al recargar). */
  private coincide(atleta: AtletaDto): boolean {
    if (atleta.activo !== (this.estado() === 'Activos')) return false;
    const filtro = this.filtro();
    if (filtro === 'Pendientes') return !atleta.tieneCuenta;
    if (filtro === 'ConCuenta') return atleta.tieneCuenta;
    if (filtro === 'SinPlan') return ![atleta.planRegular, atleta.planFinDeSemana].some(p => !!p && PLAN_ACTIVO.includes(p.estado));
    return true;
  }

  /** Agrupada: varios cambios seguidos (o un cambio propio y su aviso) hacen un solo pedido. */
  private readonly recargar = recargaAgrupada(async () => {
    this.siguiente.set(null);
    await Promise.all([this.cargarPagina(null), this.cargarResumen()]);
  });

  private async cargarPagina(cursor: string | null): Promise<void> {
    this.cargando.set(true);
    try {
      const pagina = await this.atletasDatos.listar(this.filtrosActuales(cursor));
      this.atletas.update(lista => cursor ? [...lista, ...pagina.items] : pagina.items);
      this.siguiente.set(pagina.siguiente);
      if (!cursor) this.total.set(pagina.total);
    } catch (error) {
      this.avisos.error(error);
    } finally {
      this.cargando.set(false);
    }
  }

  private filtrosActuales(cursor: string | null) {
    const filtro = this.filtro();
    return {
      tamano: TAMANO_PAGINA, cursor, buscar: this.busqueda().trim(), estado: this.estado(), conTotal: !cursor,
      cuenta: filtro === 'SinPlan' ? null : filtro, sinPlan: filtro === 'SinPlan' ? true : null
    };
  }

  private readonly cargarResumen = recargaAgrupada(async () => {
    this.resumen.set(await this.atletasDatos.resumen().catch(() => null));
  });

  private async cargarPlanes(): Promise<void> {
    this.planes.set(await this.catalogos.planes().catch(() => []));
  }
}

function textoMembresia(plan: MembresiaDto | null): string {
  if (!plan) return '';
  if (plan.estado === 'Vencida') return `Plan ${plan.clasesTotales} · vencido el ${fechaCorta(plan.fechaFin)}`;
  const estado = plan.estado === 'Congelada' ? ' · congelado' : plan.estado === 'PorIniciar' ? ' · por iniciar' : '';
  return `${plan.nombrePlan} · ${plan.disponibles}/${plan.clasesTotales} disp. · ${fechaCorta(plan.fechaInicio)} al ${fechaCorta(plan.fechaFin)}${estado}`;
}
