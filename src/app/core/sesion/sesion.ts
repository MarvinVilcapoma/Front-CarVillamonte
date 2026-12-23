import { Injectable, computed, inject, signal } from '@angular/core';
import { Router } from '@angular/router';
import { Rol, SesionDto, UsuarioSesionDto } from '../modelos/tipos';
import { Api } from '../api/api';
import { MENSAJE_SESION_TERMINADA } from '../api/api-error';
import { Avisos } from '../ui/avisos';

const CLAVE_TOKEN = 'car.token';
const CLAVE_USUARIO = 'car.usuario';
/** Guardaba cuándo vencía el token, hasta que las sesiones dejaron de vencer: se borra al cerrar sesión. */
const CLAVE_VENCE_ANTIGUA = 'car.vence';
/** Parámetro de Ingresar con la pantalla a la que se quería llegar. */
const PARAMETRO_VOLVER = 'volver';

/**
 * La sesión vive en localStorage para sobrevivir a una recarga; las señales la exponen a las pantallas.
 * El token no vence: la API lo rechaza (401) cuando se cierra esa sesión, y entonces se termina aquí.
 */
@Injectable({ providedIn: 'root' })
export class Sesion {
  private readonly api = inject(Api);
  private readonly router = inject(Router);
  private readonly avisos = inject(Avisos);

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

  guardar(sesion: SesionDto): void {
    localStorage.setItem(CLAVE_TOKEN, sesion.token);
    localStorage.setItem(CLAVE_USUARIO, JSON.stringify(sesion.usuario));
    this.token.set(sesion.token);
    this.usuario.set(sesion.usuario);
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

  /** Cierra la sesión de este dispositivo en el servidor y luego en este navegador. Las de sus otros dispositivos siguen. */
  salir(): Promise<void> {
    return this.cerrarEnServidor('/api/auth/salir');
  }

  /** Cierra todas sus sesiones, también la de este dispositivo. */
  salirDeTodas(): Promise<void> {
    return this.cerrarEnServidor('/api/auth/salir-de-todas');
  }

  private async cerrarEnServidor(ruta: string): Promise<void> {
    try {
      await this.api.post(ruta);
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
   * La API dejó de aceptar la sesión (401): se cerró desde otro dispositivo, se cambió la contraseña o venció por
   * inactividad. Se cierra una sola vez, con un único aviso, aunque fallen varias peticiones a la vez.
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
    localStorage.removeItem(CLAVE_VENCE_ANTIGUA);
    this.token.set(null);
    this.usuario.set(null);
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
