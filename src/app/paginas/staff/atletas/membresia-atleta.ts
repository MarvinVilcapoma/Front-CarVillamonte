import { Component, computed, effect, inject, input, output, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { PanelLateral } from '../../../compartido/panel-lateral/panel-lateral';
import { GestionarMembresia } from './gestionar-membresia';
import { AccesoDatos } from '../../../core/datos/acceso.datos';
import { AtletasDatos } from '../../../core/datos/atletas.datos';
import { AtletaDto, MembresiaDto, PlanDto, TipoPlan } from '../../../core/modelos/tipos';
import { Avisos } from '../../../core/ui/avisos';
import { Confirmaciones } from '../../../core/ui/confirmaciones';
import { Envio } from '../../../core/ui/envio';
import { fechaCorta, hoyPeru, sumarDias } from '../../../core/utiles/fechas';
import { NOMBRE_DOCUMENTO, NOMBRE_ESTADO_MEMBRESIA, soles } from '../../../core/utiles/textos';

/**
 * Membresía de un atleta: asignar o renovar un plan, clase extra, contraseña si no tiene correo, y desactivar.
 * "Gestionar" abre, en el mismo panel, la corrección de un plan ya asignado (corregir, congelar o quitarlo).
 */
@Component({
  selector: 'app-membresia-atleta',
  imports: [FormsModule, PanelLateral, GestionarMembresia],
  templateUrl: './membresia-atleta.html',
  styleUrl: './membresia-atleta.scss'
})
export class MembresiaAtleta {
  private readonly atletas = inject(AtletasDatos);
  private readonly acceso = inject(AccesoDatos);
  private readonly avisos = inject(Avisos);
  private readonly confirmaciones = inject(Confirmaciones);

  readonly atleta = input.required<AtletaDto>();
  readonly planes = input.required<PlanDto[]>();
  readonly cerrar = output<void>();
  readonly cambiado = output<void>();

  protected readonly envio = new Envio();
  protected readonly tipo = signal<TipoPlan>('Regular');
  protected readonly planId = signal<string | null>(null);
  protected readonly inicio = signal(hoyPeru());
  protected readonly vence = signal('—');
  /** El día en que empieza de verdad según la API: un plan regular pedido para un sábado empieza el lunes. */
  protected readonly iniciaEl = signal<string | null>(null);
  protected readonly ponerClave = signal(false);
  /** El plan que se está corrigiendo; null = la vista normal del panel. */
  protected readonly gestionando = signal<MembresiaDto | null>(null);
  protected clave = '';
  protected readonly nombresDocumento = NOMBRE_DOCUMENTO;
  protected readonly nombresEstado = NOMBRE_ESTADO_MEMBRESIA;
  protected readonly soles = soles;
  protected readonly fechaCorta = fechaCorta;
  protected readonly hoy = hoyPeru();

  protected readonly actual = computed<MembresiaDto | null>(() =>
    this.tipo() === 'Regular' ? this.atleta().planRegular : this.atleta().planFinDeSemana);
  /** Una membresía vencida no suma clases (la API responde 409): hay que asignar un plan nuevo. */
  protected readonly admiteClaseExtra = computed(() => !!this.actual() && this.actual()!.estado !== 'Vencida');
  /** Los planes de este tipo que siguen al actual (una renovación ya asignada). */
  protected readonly siguientes = computed(() => this.atleta().siguientes.filter(m => m.tipo === this.tipo()));
  /** Un plan nuevo del mismo tipo empieza cuando termina el último: así sus días se suman en vez de gastarse a la vez. */
  protected readonly inicioSugerido = computed(() => {
    const hoy = hoyPeru();
    const ultimoFin = [this.actual(), ...this.siguientes()]
      .filter((m): m is MembresiaDto => !!m && m.estado !== 'Vencida')
      .map(m => m.fechaFin).sort().at(-1);
    return ultimoFin && ultimoFin >= hoy ? sumarDias(ultimoFin, 1) : hoy;
  });
  protected readonly opciones = computed(() => this.planes().filter(p => p.tipo === this.tipo()));
  /** Por defecto ninguno: el staff elige el plan a propósito. */
  protected readonly elegido = computed<PlanDto | null>(() => this.opciones().find(p => p.id === this.planId()) ?? null);
  protected readonly porcentajeUsado = computed(() => {
    const m = this.actual();
    return m ? ((m.usadas + m.reservadas) / m.clasesTotales) * 100 : 0;
  });

  constructor() {
    effect(() => this.inicio.set(this.inicioSugerido()));
    effect(() => void this.calcularVencimiento(this.elegido(), this.inicio()));
  }

  /** Tras corregir, el atleta se recarga: se vuelve a la vista normal con sus datos nuevos. */
  protected alGestionar(): void {
    this.cambiado.emit();
  }

  protected cambiarTipo(tipo: TipoPlan): void {
    this.tipo.set(tipo);
    this.planId.set(null);
  }

  protected async asignar(): Promise<void> {
    const plan = this.elegido();
    if (!plan) return this.envio.mostrarError('Elige un plan.');
    const si = await this.confirmaciones.preguntar('Asignar plan',
      `¿Asignar el plan ${plan.nombre} (${soles(plan.precio)}) a ${this.atleta().nombre} desde el ${fechaCorta(this.iniciaEl() ?? this.inicio())}? Vence el ${this.vence()}.`,
      { aceptar: 'Sí, asignar' });
    if (!si) return;
    const hecho = await this.envio.ejecutar(() => this.atletas.asignarPlan(this.atleta().id, plan.id, this.inicio()));
    if (!hecho) return;
    this.avisos.exito(`Plan ${plan.nombre} (${soles(plan.precio)}) asignado a ${this.primerNombre()}`);
    this.cambiado.emit();
  }

  protected async claseExtra(): Promise<void> {
    const membresia = this.actual();
    if (!membresia) return this.envio.mostrarError('Primero asigna un plan.');
    const si = await this.confirmaciones.preguntar('Clase extra',
      `¿Sumar 1 clase al plan ${membresia.nombrePlan} de ${this.atleta().nombre}?`, { aceptar: 'Sí, sumar' });
    if (!si) return;
    const hecho = await this.envio.ejecutar(() => this.atletas.claseExtra(membresia.id));
    if (!hecho) return;
    this.avisos.exito(`+1 clase para ${this.primerNombre()}`);
    this.cambiado.emit();
  }

  protected alternarClave(): void {
    this.clave = '';
    this.ponerClave.update(abierto => !abierto);
  }

  /** Para quien no tiene correo confirmado: recepción le pone la contraseña y la persona la cambia en "Mi cuenta". */
  protected async guardarClave(): Promise<void> {
    if (this.clave.length < 6) return this.envio.mostrarError('La contraseña debe tener al menos 6 caracteres.');
    const si = await this.confirmaciones.preguntar('Guardar contraseña',
      `¿Guardar esta contraseña para ${this.atleta().nombre}? Se cerrarán sus sesiones abiertas.`, { aceptar: 'Sí, guardar' });
    if (!si) return;
    const hecho = await this.envio.ejecutar(async () => { await this.acceso.claveSinCorreo(this.atleta().id, this.clave); return true; });
    if (!hecho) return;
    this.avisos.exito(`Contraseña guardada para ${this.primerNombre()}`);
    this.alternarClave();
    this.cambiado.emit();
  }

  protected async desactivar(): Promise<void> {
    const si = await this.confirmaciones.preguntar('Quitar de la lista',
      `${this.atleta().nombre} ya no podrá reservar y se cancelan sus reservas futuras. Su historial se conserva.`,
      { aceptar: 'Sí, quitar', peligro: true });
    if (!si) return;
    const hecho = await this.envio.ejecutar(async () => { await this.atletas.cambiarEstado(this.atleta().id, false); return true; });
    if (!hecho) return;
    this.avisos.exito(`${this.primerNombre()} fue retirado de la lista`);
    this.cambiado.emit();
  }

  private primerNombre(): string {
    return this.atleta().nombre.split(' ')[0];
  }

  private async calcularVencimiento(plan: PlanDto | null, inicio: string): Promise<void> {
    this.iniciaEl.set(null);
    if (!plan || !inicio) return this.vence.set('—');
    try {
      const vigencia = await this.atletas.vigencia(plan.tipo, plan.semanas, inicio);
      this.vence.set(fechaCorta(vigencia.fechaFin));
      this.iniciaEl.set(vigencia.fechaInicio);
    } catch {
      this.vence.set('—');
    }
  }
}
