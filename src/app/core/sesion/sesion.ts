import { Injectable, computed, inject, signal } from '@angular/core';
import { Router } from '@angular/router';
import { Rol, SesionDto, UsuarioSesionDto } from '../modelos/tipos';
import { Api } from '../api/api';
import { MENSAJE_SESION_TERMINADA } from '../api/api-error';
import { Avisos } from '../ui/avisos';

const CLAVE_TOKEN = 'car.token';
const CLAVE_USUARIO = 'car.usuario';
const CLAVE_VENCE = 'car.vence';
/** Parámetro de Ingresar con la pantalla a la que se quería llegar. */
const PARAMETRO_VOLVER = 'volver';
/** setTimeout no admite esperas de más de unos 24 días; las sesiones duran horas. */
const ESPERA_MAXIMA_MS = 2_147_483_647;

/** La sesión vive en localStorage para sobrevivir a una recarga; las señales la exponen a las pantallas. */
@Injectable({ providedIn: 'root' })
export class Sesion {
  private readonly api = inject(Api);
  private readonly router = inject(Router);
  private readonly avisos = inject(Avisos);
  private temporizadorVence: ReturnType<typeof setTimeout> | null = null;

  readonly token = signal<string | null>(localStorage.getItem(CLAVE_TOKEN));
  readonly usuario = signal<UsuarioSesionDto | null>(leerUsuarioGuardado());

  readonly activa = computed(() => !!this.token());
  readonly esAtleta = computed(() => this.tiene('Atleta'));
  readonly esStaff = computed(() => this.tiene('Staff', 'Admin'));
  readonly esAdmin = computed(() => this.tiene('Admin'));
  readonly esProfesor = computed(() => this.tiene('Profesor'));
  readonly esPantalla = computed(() => this.tiene('Pantalla'));

  tiene(...roles: Rol[]): boolean {
    const propios = this.usuario()?.roles ?? [];
    return roles.some(rol => propios.includes(rol));
  }

  constructor() {
    // Al abrir la página con una sesión guardada que ya venció, se descarta sin pedir nada a la API.
    if (this.venceEnMs() <= 0) this.olvidar();
    else this.programarVencimiento();
  }

  guardar(sesion: SesionDto): void {
    localStorage.setItem(CLAVE_TOKEN, sesion.token);
    localStorage.setItem(CLAVE_USUARIO, JSON.stringify(sesion.usuario));
    if (sesion.expira) localStorage.setItem(CLAVE_VENCE, sesion.expira);
    else localStorage.removeItem(CLAVE_VENCE);
    this.token.set(sesion.token);
    this.usuario.set(sesion.usuario);
    this.programarVencimiento();
  }

  /**
   * Guarda la sesión que devolvió la API y va a la pantalla que se quería abrir (un enlace directo, o donde estaba
   * cuando venció la sesión). Si no hay ninguna, a la de inicio de su rol; si su rol no puede abrirla, la guarda de
   * rol lo lleva a su inicio.
   */
  entrar(sesion: SesionDto): void {
    this.guardar(sesion);
    void this.router.navigateByUrl(this.pantallaPendiente() ?? this.rutaDeInicio());
  }

  private pantallaPendiente(): string | null {
    const volver = this.router.parseUrl(this.router.url).queryParamMap.get(PARAMETRO_VOLVER);
    return volver && esRutaInterna(volver) ? volver : null;
  }

  /** Trae los roles y permisos actuales (cambian sin cerrar la sesión). */
  async refrescar(): Promise<void> {
    if (!this.activa()) return;
    const usuario = await this.api.get<UsuarioSesionDto>('/api/auth/yo');
    localStorage.setItem(CLAVE_USUARIO, JSON.stringify(usuario));
    this.usuario.set(usuario);
  }

  /** Cierra en el servidor (todos los dispositivos) y luego en este navegador. */
  async salir(): Promise<void> {
    try {
      await this.api.post('/api/auth/salir');
    } finally {
      this.cerrarLocal();
    }
  }

  /** Borra la sesión de este navegador y vuelve a Ingresar. Con volver, al ingresar de nuevo regresa a esa pantalla. */
  cerrarLocal(volver?: string): void {
    this.olvidar();
    void this.router.navigateByUrl(rutaIngresar(volver));
  }

  /**
   * La sesión venció o la API dejó de aceptarla (401): se cierra una sola vez, con un único aviso, aunque fallen
   * varias peticiones a la vez.
   */
  terminar(motivo: string = MENSAJE_SESION_TERMINADA): void {
    if (!this.activa()) return;
    this.cerrarLocal(this.router.url);
    this.avisos.info(motivo);
  }

  /** Borra la sesión de este navegador sin navegar: para las guardas, que devuelven ellas mismas la ruta. */
  olvidar(): void {
    localStorage.removeItem(CLAVE_TOKEN);
    localStorage.removeItem(CLAVE_USUARIO);
    localStorage.removeItem(CLAVE_VENCE);
    this.cancelarVencimiento();
    this.token.set(null);
    this.usuario.set(null);
  }

  /** Cierra la sesión justo cuando vence el token, sin esperar a que falle una petición. El televisor no vence. */
  private programarVencimiento(): void {
    this.cancelarVencimiento();
    const ms = this.venceEnMs();
    if (!this.activa() || ms === Infinity) return;
    this.temporizadorVence = setTimeout(() => this.terminar(), Math.min(ms, ESPERA_MAXIMA_MS));
  }

  private cancelarVencimiento(): void {
    if (this.temporizadorVence) clearTimeout(this.temporizadorVence);
    this.temporizadorVence = null;
  }

  /** Milisegundos hasta que vence; Infinity si no vence o si no se sabe (sesiones guardadas antes de este cambio). */
  private venceEnMs(): number {
    const vence = localStorage.getItem(CLAVE_VENCE);
    return vence ? Date.parse(vence) - Date.now() : Infinity;
  }

  /** Pantalla de inicio según el rol. */
  rutaDeInicio(): string {
    if (this.esPantalla()) return '/tv';
    if (this.esStaff()) return '/dashboard';
    return '/calendario';
  }
}

/** Ingresar, recordando a qué pantalla volver después. */
export function rutaIngresar(volver?: string): string {
  if (!volver || !esRutaInterna(volver) || volver === '/') return '/ingresar';
  return `/ingresar?${PARAMETRO_VOLVER}=${encodeURIComponent(volver)}`;
}

/** Solo rutas de esta app: evita que un enlace armado mande a otro sitio después de ingresar. */
function esRutaInterna(ruta: string): boolean {
  return ruta.startsWith('/') && !ruta.startsWith('//') && !ruta.startsWith('/\\') && !ruta.startsWith('/ingresar');
}

function leerUsuarioGuardado(): UsuarioSesionDto | null {
  try {
    return JSON.parse(localStorage.getItem(CLAVE_USUARIO) ?? 'null');
  } catch {
    return null;
  }
}
