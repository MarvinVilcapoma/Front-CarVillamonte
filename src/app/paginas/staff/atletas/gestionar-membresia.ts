import { Component, computed, effect, inject, input, output, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { AtletasDatos } from '../../../core/datos/atletas.datos';
import { EditarMembresiaRequest, MembresiaDto, PausaDto, PlanDto } from '../../../core/modelos/tipos';
import { Avisos } from '../../../core/ui/avisos';
import { Confirmaciones } from '../../../core/ui/confirmaciones';
import { Envio } from '../../../core/ui/envio';
import { fechaCorta, hoyPeru } from '../../../core/utiles/fechas';
import { NOMBRE_ESTADO_MEMBRESIA, plural, soles } from '../../../core/utiles/textos';

/**
 * Lo que recepción corrige de un plan ya asignado: el plan o su fecha de inicio, congelarlo, quitar una clase extra
 * o quitarlo entero si se asignó por error. Si un cambio cancelaría reservas, la API lo dice y se pide confirmación.
 */
@Component({
  selector: 'app-gestionar-membresia',
  imports: [FormsModule],
  templateUrl: './gestionar-membresia.html',
  styleUrl: './gestionar-membresia.scss'
})
export class GestionarMembresia {
  private readonly atletas = inject(AtletasDatos);
  private readonly avisos = inject(Avisos);
  private readonly confirmaciones = inject(Confirmaciones);

  readonly membresia = input.required<MembresiaDto>();
  readonly nombreAtleta = input.required<string>();
  readonly planes = input.required<PlanDto[]>();
  readonly volver = output<void>();
  readonly cambiado = output<void>();

  protected readonly envio = new Envio();
  protected readonly planId = signal('');
  protected readonly inicio = signal('');
  protected readonly venceria = signal<string | null>(null);
  protected readonly pausaDesde = signal(hoyPeru());
  protected readonly pausaHasta = signal('');
  protected readonly sinRegreso = signal(false);
  protected readonly nombresEstado = NOMBRE_ESTADO_MEMBRESIA;
  protected readonly fechaCorta = fechaCorta;
  protected readonly soles = soles;
  protected readonly plural = plural;

  /** Solo planes del mismo tipo: la API no cambia un plan regular por uno de fin de semana. */
  protected readonly opciones = computed(() => this.planes().filter(p => p.tipo === this.membresia().tipo));
  /** El plan con que se vendió puede ya no estar en el catálogo: igual se muestra como opción actual. */
  protected readonly planActualFueraDeCatalogo = computed(() => !this.opciones().some(p => p.id === this.membresia().planId));
  protected readonly hayCorreccion = computed(() =>
    this.planId() !== this.membresia().planId || this.inicio() !== this.membresia().fechaInicio);
  protected readonly ocupadas = computed(() => this.membresia().usadas + this.membresia().reservadas);
  protected readonly vencida = computed(() => this.membresia().estado === 'Vencida');
  protected readonly motivoNoQuitar = computed(() => this.ocupadas()
    ? `Tiene ${plural(this.ocupadas(), 'clase')} usadas o reservadas: no se quita. Corrige el plan o cancela sus reservas.`
    : null);

  constructor() {
    effect(() => {
      const m = this.membresia();
      this.planId.set(m.planId);
      this.inicio.set(m.fechaInicio);
      this.pausaDesde.set(m.fechaInicio > hoyPeru() ? m.fechaInicio : hoyPeru());
      this.pausaHasta.set(m.pausa?.hasta ?? '');
      this.sinRegreso.set(false);
    });
    effect(() => void this.calcularVencimiento(this.planId(), this.inicio()));
  }

  protected async corregir(): Promise<void> {
    const plan = this.opciones().find(p => p.id === this.planId());
    const nombre = plan?.nombre ?? this.membresia().nombrePlan;
    const si = await this.confirmaciones.preguntar('Corregir plan',
      `¿Dejar a ${this.nombreAtleta()} con el plan ${nombre} desde el ${fechaCorta(this.inicio())}?${this.venceria() ? ` Vencería el ${this.venceria()}.` : ''}`,
      { aceptar: 'Sí, corregir' });
    if (si) await this.guardar('Corregir plan', { planId: this.planId(), fechaInicio: this.inicio() }, `Plan corregido: ${nombre}`);
  }

  protected async congelar(): Promise<void> {
    const desde = this.pausaDesde();
    const hasta = this.sinRegreso() ? null : this.pausaHasta() || null;
    if (!desde) return this.envio.mostrarError('Elige desde qué día se congela.');
    if (!hasta && !this.sinRegreso()) return this.envio.mostrarError('Elige hasta qué día, o marca que aún no sabe cuándo vuelve.');
    if (hasta && hasta < desde) return this.envio.mostrarError('El regreso no puede ser antes del inicio de la pausa.');
    const texto = hasta ? `del ${fechaCorta(desde)} al ${fechaCorta(hasta)}` : `desde el ${fechaCorta(desde)}, sin fecha de regreso`;
    await this.guardar('Congelar plan', { pausa: { desde, hasta } }, `Plan congelado ${texto}`);
  }

  /** Pausa abierta: solo falta decir cuándo vuelve, y el vencimiento se corre esos días. */
  protected async ponerRegreso(): Promise<void> {
    const pausa = this.membresia().pausa;
    if (!pausa) return;
    if (!this.pausaHasta()) return this.envio.mostrarError('Elige el último día congelado.');
    if (this.pausaHasta() < pausa.desde) return this.envio.mostrarError('El regreso no puede ser antes del inicio de la pausa.');
    await this.guardar('Fecha de regreso', { pausa: { desde: pausa.desde, hasta: this.pausaHasta() } },
      `Regreso puesto: congelado hasta el ${fechaCorta(this.pausaHasta())}`);
  }

  protected async quitarPausa(): Promise<void> {
    const si = await this.confirmaciones.preguntar('Quitar pausa',
      `¿Quitar la pausa del plan ${this.membresia().nombrePlan}? El vencimiento vuelve al de antes.`, { aceptar: 'Sí, quitar pausa' });
    if (si) await this.guardar('Quitar pausa', { pausa: null }, 'Pausa quitada');
  }

  protected async quitarClaseExtra(): Promise<void> {
    const m = this.membresia();
    const si = await this.confirmaciones.preguntar('Quitar clase extra',
      `¿Quitar 1 clase extra del plan ${m.nombrePlan} de ${this.nombreAtleta()}? Le quedarían ${m.clasesTotales - 1} clases.`,
      { aceptar: 'Sí, quitar' });
    if (!si) return;
    const hecho = await this.envio.ejecutar(() => this.atletas.quitarClaseExtra(m.id));
    if (hecho) this.terminar('Clase extra quitada');
  }

  protected async quitarPlan(): Promise<void> {
    const m = this.membresia();
    const si = await this.confirmaciones.preguntar('Quitar plan',
      `¿Quitar el plan ${m.nombrePlan} (${soles(m.precio)}) de ${this.nombreAtleta()}? Úsalo si se asignó por error: queda en su historial como quitado.`,
      { aceptar: 'Sí, quitar plan', peligro: true });
    if (!si) return;
    const hecho = await this.envio.ejecutar(async () => { await this.atletas.quitarMembresia(m.id); return true; });
    if (hecho) this.terminar(`Plan ${m.nombrePlan} quitado`);
  }

  /**
   * La API pide siempre el plan y la fecha: se mandan los que ya tiene, salvo que el cambio sea corregirlos.
   * Así congelar no guarda de paso una corrección a medio escribir. Si cancelaría reservas, la API pide confirmación.
   */
  private async guardar(titulo: string, cambio: Partial<EditarMembresiaRequest>, exito: string): Promise<void> {
    const m = this.membresia();
    const datos: EditarMembresiaRequest = { planId: m.planId, fechaInicio: m.fechaInicio, ...cambio };
    const hecho = await this.envio.ejecutar(() => this.confirmaciones.conConfirmacion(titulo,
      confirmar => this.atletas.editarMembresia(this.membresia().id, datos, confirmar)));
    if (hecho) this.terminar(exito);
  }

  private terminar(exito: string): void {
    this.avisos.exito(exito);
    this.cambiado.emit();
    this.volver.emit();
  }

  private async calcularVencimiento(planId: string, inicio: string): Promise<void> {
    this.venceria.set(null);
    const plan = this.opciones().find(p => p.id === planId);
    if (!plan || !inicio || !this.hayCorreccion()) return;
    try {
      const vigencia = await this.atletas.vigencia(plan.tipo, plan.semanas, inicio);
      this.venceria.set(fechaCorta(vigencia.fechaFin));
    } catch {
      this.venceria.set(null);
    }
  }

  /** Texto de la pausa actual, para la cabecera del bloque Congelar. */
  protected textoPausa(pausa: PausaDto): string {
    return pausa.hasta ? `Congelado del ${fechaCorta(pausa.desde)} al ${fechaCorta(pausa.hasta)}` : `Congelado desde el ${fechaCorta(pausa.desde)}, sin fecha de regreso`;
  }
}
