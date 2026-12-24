import { Component, computed, effect, inject, input, output, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { AtletasDatos } from '../../../core/datos/atletas.datos';
import { ConsultaDocumentoDto, PlanDto, TipoDocumento, TipoPlan, VigenciaDto } from '../../../core/modelos/tipos';
import { Avisos } from '../../../core/ui/avisos';
import { Envio } from '../../../core/ui/envio';
import { fechaCorta, hoyPeru } from '../../../core/utiles/fechas';
import { NOMBRE_DOCUMENTO, limpiarDocumento, plural, soles } from '../../../core/utiles/textos';

const TITULO_TIPO: Record<TipoPlan, string> = { Regular: 'Lunes a viernes', FinDeSemana: 'Fin de semana y feriados' };
const DIAS_TIPO: Record<TipoPlan, string> = { Regular: 'De lunes a viernes', FinDeSemana: 'Sábados, domingos y feriados' };

/**
 * Habilita un documento: con DNI el nombre se consulta; con otro documento se escribe. Puede asignar un plan regular,
 * uno de fin de semana o los dos, cada uno con su inicio.
 */
@Component({
  selector: 'app-habilitar-atleta',
  imports: [FormsModule],
  templateUrl: './habilitar-atleta.html',
  styleUrl: './habilitar-atleta.scss'
})
export class HabilitarAtleta {
  private readonly atletas = inject(AtletasDatos);
  private readonly avisos = inject(Avisos);

  readonly planes = input.required<PlanDto[]>();
  readonly habilitado = output<{ id: string; nombre: string }>();
  /** El documento ya es de un atleta: el padre lo abre. */
  readonly verAtleta = output<string>();

  protected readonly envio = new Envio();
  protected readonly consulta = signal<ConsultaDocumentoDto | null>(null);
  protected readonly documento = signal('');
  /** El plan elegido de cada tipo. */
  protected readonly elegidos = signal<Partial<Record<TipoPlan, string>>>({});
  /** Inicio y fin de cada plan elegido, calculados por la API. */
  private readonly vigencias = signal<Record<string, VigenciaDto>>({});
  /** El inicio de cada tipo de plan: los dos empiezan hoy salvo que se cambie. */
  private readonly inicios = signal<Partial<Record<TipoPlan, string>>>({});
  protected readonly nombresDocumento = NOMBRE_DOCUMENTO;
  protected readonly tiposDocumento: TipoDocumento[] = ['Dni', 'CarneExtranjeria', 'Pasaporte'];
  protected tipoDocumento: TipoDocumento = 'Dni';
  protected nombre = '';

  /** Primero el regular y luego el de fin de semana, como los grupos. */
  protected readonly planesElegidos = computed(() => (Object.keys(TITULO_TIPO) as TipoPlan[])
    .map(tipo => this.planes().find(p => p.id === this.elegidos()[tipo]))
    .filter((plan): plan is PlanDto => !!plan));
  protected readonly total = computed(() => this.planesElegidos().reduce((suma, plan) => suma + plan.precio, 0));
  /** Planes activos agrupados por tipo, del más barato al más caro. */
  protected readonly gruposPlan = computed(() => (Object.keys(TITULO_TIPO) as PlanDto['tipo'][])
    .map(tipo => ({
      tipo, titulo: TITULO_TIPO[tipo],
      planes: this.planes().filter(p => p.activo && p.tipo === tipo).sort((a, b) => a.precio - b.precio)
    }))
    .filter(grupo => grupo.planes.length > 0));
  protected readonly soles = soles;
  protected readonly plural = plural;

  /** "1 clase por semana", "unas 5 clases por semana" o "unas 2 o 3 clases por semana". */
  protected porSemana(plan: PlanDto): string {
    const promedio = plan.clases / plan.semanas;
    if (promedio === 1) return '1 clase por semana';
    const cuantas = Number.isInteger(promedio) ? String(promedio) : `${Math.floor(promedio)} o ${Math.ceil(promedio)}`;
    return `unas ${cuantas} clases por semana`;
  }

  protected estaElegido(plan: PlanDto): boolean {
    return this.elegidos()[plan.tipo] === plan.id;
  }

  /** Elige el plan para su tipo; si ya estaba elegido, lo quita. */
  protected alternar(plan: PlanDto): void {
    this.elegidos.update(actuales => ({ ...actuales, [plan.tipo]: this.estaElegido(plan) ? undefined : plan.id }));
  }

  protected dias(plan: PlanDto): string {
    return DIAS_TIPO[plan.tipo];
  }

  protected inicioDe(plan: PlanDto): string {
    return this.inicios()[plan.tipo] ?? hoyPeru();
  }

  protected cambiarInicio(plan: PlanDto, fecha: string): void {
    this.inicios.update(actuales => ({ ...actuales, [plan.tipo]: fecha }));
  }

  protected venceDe(plan: PlanDto): string {
    const vigencia = this.vigencias()[plan.id];
    return vigencia ? fechaCorta(vigencia.fechaFin) : '—';
  }

  /** Un plan regular que se elige para un sábado empieza el lunes: se avisa el día en que empieza a contar. */
  protected empiezaOtroDia(plan: PlanDto): string | null {
    const vigencia = this.vigencias()[plan.id];
    return vigencia && vigencia.fechaInicio !== this.inicioDe(plan) ? fechaCorta(vigencia.fechaInicio).toLowerCase() : null;
  }

  constructor() {
    effect(() => void this.calcularVigencias(this.planesElegidos().map(plan => ({ plan, inicio: this.inicioDe(plan) }))));
  }

  protected alEscribirDocumento(texto: string): void {
    this.documento.set(limpiarDocumento(texto));
    this.consulta.set(null);
    this.envio.limpiar();
    // Un DNI tiene 8 dígitos: al completarlos se consulta solo, sin pulsar "Buscar".
    this.consultarSiEsDni();
  }

  private consultarSiEsDni(): void {
    if (/^\d{8}$/.test(this.documento())) void this.consultar();
  }

  protected async consultar(): Promise<void> {
    if (!this.documento()) return this.envio.mostrarError('Ingresa el documento.');
    const pedido = this.documento();
    const consulta = await this.envio.ejecutar(() => this.atletas.consultarDocumento(pedido));
    // Si mientras tanto se cambió el documento, esta respuesta ya no corresponde: se consulta el nuevo.
    if (pedido !== this.documento()) return this.consultarSiEsDni();
    if (!consulta) return;
    this.consulta.set(consulta);
    this.tipoDocumento = consulta.tipoDocumento;
    this.nombre = consulta.nombre ?? '';
  }

  protected async habilitar(): Promise<void> {
    const consulta = this.consulta()!;
    if (!consulta.encontrado && this.nombre.trim().length < 3) return this.envio.mostrarError('Escribe el nombre completo.');
    const id = await this.envio.ejecutar(() => this.atletas.habilitar({
      documento: consulta.documento, tipoDocumento: this.tipoDocumento, nombreCompleto: this.nombre.trim(),
      planes: this.planesElegidos().map(plan => ({ planId: plan.id, fechaInicio: this.inicioDe(plan) }))
    }));
    if (!id) return;
    const nombre = this.nombre.trim();
    this.avisos.exito(`${nombre.split(' ')[0]} habilitado · ya puede crear su cuenta`);
    this.habilitado.emit({ id, nombre });
    this.reiniciar();
  }

  private reiniciar(): void {
    this.documento.set('');
    this.consulta.set(null);
    this.nombre = '';
    this.elegidos.set({});
    this.inicios.set({});
  }

  private async calcularVigencias(pedidos: { plan: PlanDto; inicio: string }[]): Promise<void> {
    const vuelta = ++this.vueltaVigencias;
    if (!pedidos.length) return this.vigencias.set({});
    const calculadas = await Promise.all(pedidos.map(async ({ plan, inicio }) => [plan.id, inicio ? await this.vigenciaDe(plan, inicio) : null] as const));
    // Si mientras tanto cambió un plan o un inicio, estas fechas ya no corresponden.
    if (vuelta !== this.vueltaVigencias) return;
    this.vigencias.set(Object.fromEntries(calculadas.filter(([, vigencia]) => vigencia)) as Record<string, VigenciaDto>);
  }
  private vueltaVigencias = 0;

  private async vigenciaDe(plan: PlanDto, inicio: string): Promise<VigenciaDto | null> {
    try {
      return await this.atletas.vigencia(plan.tipo, plan.semanas, inicio);
    } catch {
      return null;
    }
  }
}
