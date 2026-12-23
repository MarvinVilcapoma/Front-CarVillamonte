import { NgTemplateOutlet } from '@angular/common';
import { Component, DestroyRef, computed, effect, inject, signal } from '@angular/core';
import { takeUntilDestroyed, toSignal } from '@angular/core/rxjs-interop';
import { NavigationEnd, Router, RouterLink, RouterLinkActive, RouterOutlet } from '@angular/router';
import { filter, map } from 'rxjs';
import { AvisoPlan } from '../../compartido/aviso-plan/aviso-plan';
import { Logo } from '../../compartido/logo/logo';
import { Sesion } from '../../core/sesion/sesion';
import { Reloj } from '../../core/tiempo-real/reloj';
import { TiempoReal } from '../../core/tiempo-real/tiempo-real';
import { Confirmaciones } from '../../core/ui/confirmaciones';
import { Pantalla } from '../../core/ui/pantalla';

interface Enlace { ruta: string; texto: string; icono: string; corto?: string; }
interface Grupo { nombre: string; enlaces: Enlace[]; }
interface EnlaceInferior { ruta: string; icono: string; corto: string; }
interface Encabezado { titulo: string; subtitulo: string; }

const CLAVE_MINI = 'car.menuColapsado';
const MAXIMO_INFERIORES = 5;

/**
 * El marco de las pantallas con sesión, al estilo de Multitech:
 * - Escritorio y laptop: menú lateral fijo que ☰ contrae a íconos (se recuerda), con el usuario y "Cerrar sesión" abajo.
 * - Tablet y celular: ☰ con el logo y el nombre a la izquierda; el menú se abre en un panel con X.
 * - Celular: además, una barra inferior con los accesos principales y "Más".
 */
@Component({
  selector: 'app-marco',
  imports: [RouterOutlet, RouterLink, RouterLinkActive, NgTemplateOutlet, Logo, AvisoPlan],
  host: { '(document:keydown.escape)': 'cerrarMenu()' },
  templateUrl: './marco.html',
  styleUrl: './marco.scss'
})
export class Marco {
  protected readonly sesion = inject(Sesion);
  protected readonly tiempoReal = inject(TiempoReal);
  protected readonly pantalla = inject(Pantalla);
  private readonly router = inject(Router);
  private readonly confirmaciones = inject(Confirmaciones);

  protected readonly menuAbierto = signal(false);
  /** Preferencia guardada para pantallas anchas (≥ 1280 px). */
  private readonly miniGuardado = signal(localStorage.getItem(CLAVE_MINI) === '1');
  /** En laptop el menú empieza contraído; ☰ lo expande solo mientras dure la visita. */
  private readonly expandidoEnLaptop = signal(false);
  protected readonly mini = computed(() => this.pantalla.laptop() ? !this.expandidoEnLaptop() : this.miniGuardado());
  /** Fecha y hora de Perú que avanzan solas (sincronizadas con el servidor). */
  protected readonly reloj = inject(Reloj);
  protected readonly encabezado = toSignal(
    this.router.events.pipe(filter(evento => evento instanceof NavigationEnd), map(() => this.leerEncabezado())),
    { initialValue: this.leerEncabezado() }
  );

  private readonly enlacesGenerales = computed<Enlace[]>(() => {
    const enlaces: Enlace[] = [{ ruta: '/calendario', texto: 'Calendario', icono: 'calendar_month' }];
    if (this.sesion.esAtleta()) enlaces.push({ ruta: '/mis-reservas', texto: 'Mis reservas', icono: 'event_available', corto: 'Reservas' });
    if (this.sesion.esProfesor() && !this.sesion.esStaff()) enlaces.push({ ruta: '/checkin', texto: 'Asistencia', icono: 'how_to_reg' });
    return enlaces;
  });

  private readonly enlacesStaff = computed<Enlace[]>(() => this.sesion.esStaff() ? [
    { ruta: '/dashboard', texto: 'Dashboard', icono: 'space_dashboard' },
    { ruta: '/checkin', texto: 'Check-in', icono: 'how_to_reg' },
    { ruta: '/gestion', texto: 'Gestión de clases', icono: 'edit_calendar', corto: 'Clases' },
    { ruta: '/atletas', texto: 'Atletas (clientes)', icono: 'badge', corto: 'Atletas' },
    { ruta: '/planes', texto: 'Planes y precios', icono: 'sell', corto: 'Planes' }
  ] : []);

  /** Solo el administrador: quién entra y con qué rol, y la configuración del local. */
  private readonly enlacesAdmin = computed<Enlace[]>(() => this.sesion.esAdmin() ? [
    { ruta: '/usuarios', texto: 'Gestor de usuarios', icono: 'manage_accounts', corto: 'Usuarios' },
    { ruta: '/configuracion', texto: 'Configuración', icono: 'settings', corto: 'Ajustes' }
  ] : []);

  protected readonly grupos = computed<Grupo[]>(() => [
    { nombre: this.sesion.esAtleta() ? 'Atleta' : 'General', enlaces: this.enlacesGenerales() },
    { nombre: 'Staff', enlaces: this.enlacesStaff() },
    { nombre: 'Administración', enlaces: this.enlacesAdmin() }
  ].filter(grupo => grupo.enlaces.length > 0));

  /**
   * Barra inferior del celular: hasta 5 accesos (para el staff primero sus pantallas) y "Más" con el menú completo,
   * que incluye lo que no entró y el usuario, desde donde se abre Mi cuenta.
   */
  protected readonly enlacesInferiores = computed<EnlaceInferior[]>(() =>
    [...this.enlacesStaff(), ...this.enlacesGenerales(), ...this.enlacesAdmin()]
      .slice(0, MAXIMO_INFERIORES)
      .map(enlace => ({ ruta: enlace.ruta, icono: enlace.icono, corto: enlace.corto ?? enlace.texto }))
  );

  protected readonly rolVisible = computed(() => {
    if (this.sesion.esAdmin()) return 'Administrador';
    if (this.sesion.esStaff()) return 'Staff';
    if (this.sesion.esProfesor()) return 'Profesor';
    return 'Atleta';
  });

  constructor() {
    void this.tiempoReal.iniciar();
    this.sesion.refrescar().catch(() => undefined);
    effect(() => this.pantalla.barraInferior.set(this.pantalla.compacta()));
    inject(DestroyRef).onDestroy(() => this.pantalla.barraInferior.set(false));
    // Al navegar se cierra el panel del menú.
    this.router.events.pipe(filter(evento => evento instanceof NavigationEnd), takeUntilDestroyed())
      .subscribe(() => this.cerrarMenu());
  }

  /** ☰: en escritorio contrae o expande el menú; en tablet y celular abre el panel. */
  protected pulsarMenu(): void {
    if (this.pantalla.menuEnPanel()) {
      this.menuAbierto.set(true);
      return;
    }
    if (this.pantalla.laptop()) {
      this.expandidoEnLaptop.update(valor => !valor);
      return;
    }
    this.miniGuardado.update(valor => !valor);
    localStorage.setItem(CLAVE_MINI, this.miniGuardado() ? '1' : '0');
  }

  protected cerrarMenu(): void {
    this.menuAbierto.set(false);
  }

  /** Cierra solo este dispositivo. Para cerrar todas está Mi cuenta. */
  protected async salir(): Promise<void> {
    this.cerrarMenu();
    const si = await this.confirmaciones.preguntar('¿Cerrar sesión?',
      'Saldrás en este dispositivo. Tus otros dispositivos siguen con la sesión abierta.', { aceptar: 'Sí, cerrar sesión', peligro: true });
    if (si) await this.sesion.salir();
  }

  /** Lee el título de la ruta más profunda; durante la primera navegación aún puede no haber ninguna. */
  private leerEncabezado(): Encabezado {
    let actual = this.router.routerState.snapshot.root;
    while (actual.firstChild) actual = actual.firstChild;
    const datos = actual.data ?? {};
    return { titulo: datos['titulo'] ?? '', subtitulo: datos['subtitulo'] ?? '' };
  }
}
