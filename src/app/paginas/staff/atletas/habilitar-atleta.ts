import { Component, computed, effect, inject, input, output, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { AtletasDatos } from '../../../core/datos/atletas.datos';
import { ConsultaDocumentoDto, PlanDto, TipoDocumento } from '../../../core/modelos/tipos';
import { Avisos } from '../../../core/ui/avisos';
import { Envio } from '../../../core/ui/envio';
import { fechaCorta, hoyPeru } from '../../../core/utiles/fechas';
import { NOMBRE_DOCUMENTO, limpiarDocumento, plural, soles } from '../../../core/utiles/textos';

const TITULO_TIPO: Record<PlanDto['tipo'], string> = { Regular: 'Lunes a viernes', FinDeSemana: 'Fin de semana y feriados' };

/** Habilita un documento: con DNI el nombre se consulta; con otro documento se escribe. Puede asignar un plan. */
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
  protected readonly vence = signal('—');
  protected readonly documento = signal('');
  protected readonly planId = signal('');
  protected readonly inicio = signal(hoyPeru());
  protected readonly nombresDocumento = NOMBRE_DOCUMENTO;
  protected readonly tiposDocumento: TipoDocumento[] = ['Dni', 'CarneExtranjeria', 'Pasaporte'];
  protected tipoDocumento: TipoDocumento = 'Dni';
  protected nombre = '';

  protected readonly planElegido = computed(() => this.planes().find(p => p.id === this.planId()) ?? null);
  /** Planes activos agrupados por tipo, del más barato al más caro. */
  protected readonly gruposPlan = computed(() => (Object.keys(TITULO_TIPO) as PlanDto['tipo'][])
    .map(tipo => ({
      tipo, titulo: TITULO_TIPO[tipo],
      planes: this.planes().filter(p => p.activo && p.tipo === tipo).sort((a, b) => a.precio - b.precio)
    }))
    .filter(grupo => grupo.planes.length > 0));
  protected readonly soles = soles;
  protected readonly plural = plural;

  protected porSemana(plan: PlanDto): string {
    const promedio = plan.clases / plan.semanas;
    return Number.isInteger(promedio) ? String(promedio) : `${Math.floor(promedio)} o ${Math.ceil(promedio)}`;
  }

  constructor() {
    effect(() => void this.calcularVencimiento(this.planElegido(), this.inicio()));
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
      planId: this.planId() || null, fechaInicio: this.planId() ? this.inicio() : null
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
    this.planId.set('');
  }

  private async calcularVencimiento(plan: PlanDto | null, inicio: string): Promise<void> {
    if (!plan || !inicio) return this.vence.set('—');
    try {
      const vigencia = await this.atletas.vigencia(plan.tipo, plan.semanas, inicio);
      this.vence.set(fechaCorta(vigencia.fechaFin));
    } catch {
      this.vence.set('—');
    }
  }
}
