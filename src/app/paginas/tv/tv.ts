import { Component, DestroyRef, computed, inject, signal } from '@angular/core';
import { Router } from '@angular/router';
import { Logo } from '../../compartido/logo/logo';
import { CatalogosDatos } from '../../core/datos/catalogos.datos';
import { TurnoTvDto, TvDto } from '../../core/modelos/tipos';
import { Sesion } from '../../core/sesion/sesion';
import { TiempoReal } from '../../core/tiempo-real/tiempo-real';
import { Confirmaciones } from '../../core/ui/confirmaciones';
import { aMinutos, duracionTexto, fechaLarga, horaCorta, horaPeru, hoyPeru } from '../../core/utiles/fechas';
import { lineaProfesor, profesorCorto, tamanoTexto } from '../../core/utiles/textos';

const ANCHO = 1920;
const ALTO = 1080;
const SEGUNDOS_FRASE = 9;
const SEGUNDOS_INTEGRANTES = 6;
const SEGUNDOS_DESTACADOS = 15;
const POR_PAGINA_DESTACADOS = 2;
const PAGINAS_DESTACADOS = 2;
const SEGUNDOS_PAGINA = 10;
const POR_PAGINA = 5;
const RESPALDO_REST_MS = 60_000;
/** Los controles se ocultan solos tras este tiempo sin mover el mouse ni tocar la pantalla. */
const CONTROLES_MS = 4000;
/** Alto del encabezado en el lienzo de 1920×1080: la franja de controles lo tapa completo. */
const ALTO_ENCABEZADO = 150;

interface Destacado { turno: TurnoTvDto; enCurso: boolean; etiqueta: string; }

/** Pantalla del local: turnos en curso y siguientes, asistentes y frases. Se actualiza sola por SignalR. */
@Component({
  selector: 'app-modo-tv',
  imports: [Logo],
  host: {
    '(window:resize)': 'medir()',
    '(document:mousemove)': 'mostrarControles()', '(document:touchstart)': 'mostrarControles()', '(document:keydown)': 'mostrarControles()',
    '(document:fullscreenchange)': 'alCambiarPantallaCompleta()',
    '[class.sin-cursor]': '!controles()'
  },
  templateUrl: './tv.html',
  styleUrl: './tv.scss'
})
export class ModoTv {
  private readonly tiempoReal = inject(TiempoReal);
  private readonly catalogos = inject(CatalogosDatos);
  private readonly sesion = inject(Sesion);
  private readonly confirmaciones = inject(Confirmaciones);
  private readonly router = inject(Router);
  /** El staff y el administrador abren el TV desde su panel y pueden volver; la cuenta del televisor solo sale. */
  protected readonly puedeVolver = computed(() => this.sesion.esStaff());
  protected readonly controles = signal(false);
  protected readonly altoEncabezado = ALTO_ENCABEZADO;
  protected readonly pantallaCompleta = signal(!!document.fullscreenElement);
  private temporizadorControles: ReturnType<typeof setTimeout> | null = null;

  protected readonly tv = signal<TvDto | null>(null);
  protected readonly escala = signal(1);
  private readonly ahora = signal(Date.now());
  private desfase = 0;
  protected readonly profesorCorto = profesorCorto;
  protected readonly lineaProfesor = lineaProfesor;
  /** Con nombres largos la letra se achica en vez de cortarse. */
  protected readonly tamanoLinea = (profesor: string | null) => tamanoTexto(lineaProfesor(profesor), 26, 34);
  protected readonly tamanoCorto = (profesor: string | null) => tamanoTexto(profesorCorto(profesor), 14, 19);
  protected readonly horaCorta = horaCorta;

  private readonly segundo = computed(() => Math.floor(this.ahora() / 1000));
  private readonly momento = computed(() => new Date(this.ahora() + this.desfase));
  protected readonly hora = computed(() => horaPeru(this.momento()));
  protected readonly fecha = computed(() => fechaLarga(hoyPeru(this.momento())));
  private readonly minutoActual = computed(() => aMinutos(this.hora()));

  protected readonly turnos = computed(() => this.tv()?.turnos ?? []);
  protected readonly frases = computed(() => this.tv()?.frases.length ? this.tv()!.frases : ['Cada repetición cuenta. Hoy también.']);
  protected readonly indiceFrase = computed(() => Math.floor(this.segundo() / SEGUNDOS_FRASE) % this.frases().length);
  /** Todos los turnos que pasan por las tarjetas grandes: los actuales y, si hay más, los próximos 2. */
  private readonly candidatos = computed(() => elegirDestacados(this.turnos()));
  protected readonly paginasDestacados = computed(() => Math.max(1, Math.ceil(this.candidatos().length / POR_PAGINA_DESTACADOS)));
  protected readonly paginaDestacados = computed(() => Math.floor(this.segundo() / SEGUNDOS_DESTACADOS) % this.paginasDestacados());
  protected readonly destacados = computed(() => {
    const inicio = this.paginaDestacados() * POR_PAGINA_DESTACADOS;
    return this.candidatos().slice(inicio, inicio + POR_PAGINA_DESTACADOS);
  });
  protected readonly columnas = signal(3);
  protected readonly siguientes = computed(() => {
    const mostrados = new Set(this.candidatos().map(d => d.turno.id));
    return this.turnos().filter(t => t.fase === 'Programado' && !mostrados.has(t.id));
  });
  protected readonly paginas = computed(() => Math.max(1, Math.ceil(this.siguientes().length / POR_PAGINA)));
  protected readonly pagina = computed(() => Math.floor(this.segundo() / SEGUNDOS_PAGINA) % this.paginas());
  protected readonly turnosDePagina = computed(() => this.siguientes().slice(this.pagina() * POR_PAGINA, (this.pagina() + 1) * POR_PAGINA));
  protected readonly masLleno = computed(() => this.turnos().find(t => t.id === this.tv()?.turnoMasLlenoId) ?? null);
  protected readonly rotuloTurnos = computed(() => {
    const cantidad = this.turnos().length;
    const feriado = this.tv()?.feriado ? 'FERIADO · ' : '';
    if (!cantidad) return feriado + 'SIN TURNOS HOY';
    const cada = intervaloComun(this.turnos());
    return feriado + `${cantidad} ${cantidad === 1 ? 'TURNO' : 'TURNOS'}` + (cada ? ` · INGRESO CADA ${cada} MIN` : '');
  });

  constructor() {
    this.medir();
    const reloj = setInterval(() => this.ahora.set(Date.now()), 1000);
    const respaldo = setInterval(() => this.consultarSinHub(), RESPALDO_REST_MS);
    inject(DestroyRef).onDestroy(() => {
      clearInterval(reloj);
      clearInterval(respaldo);
      if (this.temporizadorControles) clearTimeout(this.temporizadorControles);
    });
    this.tiempoReal.escuchar<TvDto>('TvActualizada', tv => this.pintar(tv));
    this.tiempoReal.alReconectar(() => void this.verTv());
    void this.catalogos.tv().then(tv => this.pintar(tv)).catch(() => undefined);
    void this.verTv();
  }

  protected medir(): void {
    this.escala.set(Math.min(innerWidth / ANCHO, innerHeight / ALTO));
  }

  /** Integrantes del turno en grupos que rotan solos, primero los presentes. */
  protected integrantes(destacado: Destacado) {
    const ordenados = [...destacado.turno.atletas].sort((a, b) => Number(b.asistio) - Number(a.asistio) || a.nombre.localeCompare(b.nombre));
    const porPagina = this.columnas() * 4;
    const paginas = Math.max(1, Math.ceil(ordenados.length / porPagina));
    const actual = Math.floor(this.segundo() / SEGUNDOS_INTEGRANTES) % paginas;
    return { atletas: ordenados.slice(actual * porPagina, (actual + 1) * porPagina), paginas, actual };
  }

  protected estado(destacado: Destacado): string {
    const { turno, enCurso } = destacado;
    if (enCurso) return `${turno.presentes} presentes · termina en ${duracionTexto(Math.max(0, aMinutos(turno.horaFin) - this.minutoActual()))}`;
    const ingreso = `Ingreso en ${duracionTexto(Math.max(0, aMinutos(turno.horaInicio) - this.minutoActual()))}`;
    return turno.presentes ? `${ingreso} · ${turno.presentes} ${turno.presentes === 1 ? 'presente' : 'presentes'}` : ingreso;
  }

  protected porcentaje(turno: TurnoTvDto): number {
    return Math.min(100, Math.round((turno.reservados / turno.cupo) * 100));
  }

  protected rango(cantidad: number): number[] {
    return Array.from({ length: cantidad }, (_, i) => i);
  }

  /** Al mover el mouse, tocar la pantalla o pulsar una tecla aparecen los controles; sin actividad se ocultan solos. */
  protected mostrarControles(): void {
    this.controles.set(true);
    if (this.temporizadorControles) clearTimeout(this.temporizadorControles);
    this.temporizadorControles = setTimeout(() => this.controles.set(false), CONTROLES_MS);
  }

  protected volverAlPanel(): void {
    void this.router.navigateByUrl(this.sesion.rutaDeInicio() === '/tv' ? '/calendario' : this.sesion.rutaDeInicio());
  }

  protected alCambiarPantallaCompleta(): void {
    this.pantallaCompleta.set(!!document.fullscreenElement);
  }

  protected alternarPantallaCompleta(): void {
    if (document.fullscreenElement) void document.exitFullscreen();
    else void document.documentElement.requestFullscreen().catch(() => undefined);
  }

  /** Cierra la sesión en el servidor: también en los demás dispositivos de esa cuenta. */
  protected async salir(): Promise<void> {
    const mensaje = this.puedeVolver()
      ? 'Se cierra tu sesión en todos tus dispositivos, también en el panel. Para volver a mostrar el TV, ingresa de nuevo.'
      : '¿Cerrar la sesión de esta pantalla? Para volver a mostrar las clases, habrá que ingresar con la cuenta del televisor.';
    if (await this.confirmaciones.preguntar('Cerrar sesión', mensaje, { aceptar: 'Sí, cerrar sesión', peligro: true })) await this.sesion.salir();
  }

  private async verTv(): Promise<void> {
    try {
      this.pintar(await this.tiempoReal.invocar<TvDto>('VerTv'));
    } catch {
      // Sin hub, se queda con lo que trajo la consulta REST; la reconexión vuelve a llamar a VerTv.
    }
  }

  /** Si el hub no conecta (red caída al encender), la pantalla se refresca por REST. */
  private consultarSinHub(): void {
    if (!this.tiempoReal.conectado) void this.catalogos.tv().then(tv => this.pintar(tv)).catch(() => undefined);
  }

  private pintar(tv: TvDto): void {
    this.desfase = new Date(tv.horaServidor).getTime() - Date.now();
    this.tv.set(tv);
  }
}

/**
 * Los turnos de las tarjetas grandes, de 2 en 2: primero los en curso (los más recientes) y el siguiente;
 * si hay más, la otra página muestra los próximos 2. Se rotan cada SEGUNDOS_DESTACADOS.
 */
function elegirDestacados(turnos: TurnoTvDto[]): Destacado[] {
  const enCurso = turnos.filter(t => t.fase === 'EnCurso').slice(-POR_PAGINA_DESTACADOS);
  const programados = turnos.filter(t => t.fase === 'Programado');
  const cupoProgramados = Math.max(0, POR_PAGINA_DESTACADOS * PAGINAS_DESTACADOS - enCurso.length);
  return [
    ...enCurso.map(turno => ({ turno, enCurso: true, etiqueta: 'EN CURSO' })),
    ...programados.slice(0, cupoProgramados).map((turno, i) => ({ turno, enCurso: false, etiqueta: etiquetaProgramado(i) }))
  ];
}

/** El primero que viene es "SIGUIENTE"; los demás, "MÁS TARDE" (antes salía "DESPUÉS" y luego "PRÓXIMO", al revés de lo que se lee). */
function etiquetaProgramado(posicion: number): string {
  return posicion === 0 ? 'SIGUIENTE' : 'MÁS TARDE';
}

/** Minutos entre un ingreso y el siguiente, si son siempre los mismos; null si el horario del día es irregular. */
function intervaloComun(turnos: TurnoTvDto[]): number | null {
  const inicios = [...new Set(turnos.map(t => aMinutos(t.horaInicio)))].sort((a, b) => a - b);
  const saltos = new Set(inicios.slice(1).map((m, i) => m - inicios[i]));
  return saltos.size === 1 ? [...saltos][0] : null;
}
