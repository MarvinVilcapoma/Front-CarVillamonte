import { Component, computed, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { RouterLink } from '@angular/router';
import { BotonReenviar } from '../../compartido/boton-reenviar/boton-reenviar';
import { TarjetaPlan } from '../../compartido/tarjeta-plan/tarjeta-plan';
import { AccesoDatos } from '../../core/datos/acceso.datos';
import { MisPlanes } from '../../core/datos/mis-planes';
import { MiCuentaDto, SesionAbiertaDto } from '../../core/modelos/tipos';
import { Sesion } from '../../core/sesion/sesion';
import { Avisos } from '../../core/ui/avisos';
import { Confirmaciones } from '../../core/ui/confirmaciones';
import { Envio } from '../../core/ui/envio';
import { momentoRelativo } from '../../core/utiles/fechas';
import { NOMBRE_DOCUMENTO, soloDigitos } from '../../core/utiles/textos';
import { ROLES } from '../admin/usuarios/roles';

const LARGO_MINIMO_CLAVE = 6;

interface Requisito { texto: string; cumple: boolean; }

/** Ícono según el dispositivo que describe la API ("Safari en iPhone", "Chrome en Windows"). */
function iconoDispositivo(dispositivo: string): string {
  if (/iPhone|Android/.test(dispositivo)) return 'smartphone';
  if (/iPad/.test(dispositivo)) return 'tablet_mac';
  if (/Windows|Mac|Linux|ChromeOS/.test(dispositivo)) return 'laptop';
  return 'devices';
}

/** Perfil, planes del atleta, datos de contacto con su confirmación de correo, contraseña y sesiones abiertas. */
@Component({
  selector: 'app-mi-cuenta',
  imports: [FormsModule, RouterLink, BotonReenviar, TarjetaPlan],
  templateUrl: './mi-cuenta.html',
  styleUrl: './mi-cuenta.scss'
})
export class MiCuenta {
  private readonly acceso = inject(AccesoDatos);
  private readonly avisos = inject(Avisos);
  private readonly confirmaciones = inject(Confirmaciones);
  private readonly misPlanes = inject(MisPlanes);
  protected readonly sesion = inject(Sesion);

  protected readonly cuenta = signal<MiCuentaDto | null>(null);
  protected readonly planes = this.misPlanes.planes;
  protected readonly envioDatos = new Envio();
  protected readonly envioCodigo = new Envio();
  protected readonly envioClave = new Envio();
  protected readonly nombresDocumento = NOMBRE_DOCUMENTO;
  protected readonly digitos = (texto: string) => soloDigitos(texto, 15);

  protected readonly celular = signal('');
  protected readonly correo = signal('');
  protected readonly codigo = signal('');
  protected readonly claveActual = signal('');
  protected readonly claveNueva = signal('');
  protected readonly claveRepetida = signal('');
  protected readonly verClaves = signal(false);
  protected readonly saliendo = signal(false);
  protected readonly sesiones = signal<SesionAbiertaDto[] | null>(null);
  protected readonly cerrando = signal<string | null>(null);
  protected readonly icono = iconoDispositivo;
  protected readonly relativo = momentoRelativo;

  protected readonly roles = computed(() => {
    const propios = this.sesion.usuario()?.roles ?? [];
    return ROLES.filter(info => propios.includes(info.rol));
  });

  protected readonly hayCambios = computed(() => {
    const c = this.cuenta();
    return !!c && (this.correo().trim() !== (c.correo ?? '') || this.celular() !== (c.celular ?? ''));
  });

  protected readonly tipoClave = computed(() => this.verClaves() ? 'text' : 'password');

  protected readonly requisitos = computed<Requisito[]>(() => {
    const nueva = this.claveNueva();
    return [
      { texto: `Mínimo ${LARGO_MINIMO_CLAVE} caracteres`, cumple: nueva.length >= LARGO_MINIMO_CLAVE },
      { texto: 'Distinta de la actual', cumple: !!nueva && nueva !== this.claveActual() },
      { texto: 'Las dos coinciden', cumple: !!nueva && nueva === this.claveRepetida() }
    ];
  });

  protected readonly claveLista = computed(() => !!this.claveActual() && this.requisitos().every(r => r.cumple));

  constructor() {
    void this.cargar();
    if (this.sesion.esAtleta()) void this.misPlanes.refrescar();
  }

  protected async guardarDatos(): Promise<void> {
    if (!(await this.confirmarCambioDeCorreo())) return;
    const cuenta = await this.envioDatos.ejecutar(() => this.acceso.editarMiCuenta(this.celular() || null, this.correo().trim()));
    if (!cuenta) return;
    this.mostrar(cuenta);
    this.avisos.exito(cuenta.correoConfirmado ? 'Datos actualizados' : 'Datos actualizados · revisa tu correo para confirmarlo');
  }

  protected deshacerDatos(): void {
    const c = this.cuenta();
    if (c) this.mostrar(c);
  }

  protected async enviarCodigo(): Promise<void> {
    const enviado = await this.envioCodigo.ejecutar(() => this.acceso.enviarCodigoCorreo());
    if (!enviado) return;
    this.cuenta.update(c => c && { ...c, codigo: enviado });
    this.avisos.exito(`Te enviamos un código a ${enviado.correo}`);
  }

  protected async confirmarCorreo(): Promise<void> {
    const cuenta = await this.envioCodigo.ejecutar(() => this.acceso.confirmarMiCorreo(this.codigo()));
    if (!cuenta) return;
    this.mostrar(cuenta);
    this.codigo.set('');
    this.avisos.exito('Correo confirmado');
  }

  protected async cambiarClave(): Promise<void> {
    if (!this.claveLista()) return;
    const si = await this.confirmaciones.preguntar('¿Cambiar tu contraseña?',
      'Se cerrará tu sesión en tus otros dispositivos. En este seguirás dentro.', { aceptar: 'Sí, cambiarla' });
    if (!si) return;
    const sesion = await this.envioClave.ejecutar(() => this.acceso.cambiarClave(this.claveActual(), this.claveNueva()));
    if (!sesion) return;
    this.sesion.guardar(sesion);
    this.limpiarClaves();
    this.avisos.exito('Contraseña cambiada · se cerró tu sesión en los demás dispositivos');
  }

  protected async salirDeTodo(): Promise<void> {
    const si = await this.confirmaciones.preguntar('¿Cerrar todas tus sesiones?',
      'Saldrás en todos tus dispositivos, este incluido, y tendrás que volver a ingresar.', { aceptar: 'Sí, cerrar todas', peligro: true });
    if (!si) return;
    this.saliendo.set(true);
    await this.sesion.salirDeTodas().catch(() => undefined);
  }

  /** Por ejemplo, la de un celular perdido: ese dispositivo tendrá que volver a ingresar. */
  protected async cerrarSesion(otra: SesionAbiertaDto): Promise<void> {
    const si = await this.confirmaciones.preguntar('¿Cerrar esta sesión?',
      `${otra.dispositivo} tendrá que volver a ingresar con tu documento y contraseña.`, { aceptar: 'Sí, cerrarla', peligro: true });
    if (!si) return;
    this.cerrando.set(otra.id);
    try {
      await this.acceso.cerrarSesion(otra.id);
      this.avisos.exito(`Sesión cerrada · ${otra.dispositivo}`);
    } catch (error) {
      this.avisos.error(error);
    } finally {
      this.cerrando.set(null);
      await this.cargarSesiones();
    }
  }

  /** Cambiar un correo ya confirmado obliga a confirmarlo de nuevo: se pregunta antes. */
  private confirmarCambioDeCorreo(): Promise<boolean> {
    const c = this.cuenta();
    const nuevo = this.correo().trim();
    if (!c?.correoConfirmado || nuevo === (c.correo ?? '')) return Promise.resolve(true);
    return this.confirmaciones.preguntar('¿Cambiar tu correo?',
      `Tendrás que confirmar ${nuevo || 'tu nuevo correo'} con un código. Hasta entonces no podrás recuperar tu contraseña por correo.`,
      { aceptar: 'Sí, cambiarlo' });
  }

  private limpiarClaves(): void {
    this.claveActual.set('');
    this.claveNueva.set('');
    this.claveRepetida.set('');
    this.verClaves.set(false);
  }

  private async cargar(): Promise<void> {
    try {
      this.mostrar(await this.acceso.miCuenta());
    } catch (error) {
      this.avisos.error(error);
    }
    await this.cargarSesiones();
  }

  private async cargarSesiones(): Promise<void> {
    try {
      this.sesiones.set(await this.acceso.misSesiones());
    } catch (error) {
      this.avisos.error(error);
    }
  }

  private mostrar(cuenta: MiCuentaDto): void {
    this.cuenta.set(cuenta);
    this.celular.set(cuenta.celular ?? '');
    this.correo.set(cuenta.correo ?? '');
  }
}
