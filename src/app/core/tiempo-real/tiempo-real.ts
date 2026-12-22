import { DestroyRef, Injectable, effect, inject, signal } from '@angular/core';
import { HttpError, HubConnection, HubConnectionBuilder, HubConnectionState, LogLevel } from '@microsoft/signalr';
import { environment } from '../../../environments/environment';
import { Sesion } from '../sesion/sesion';

export type EstadoConexion = 'desconectado' | 'conectando' | 'conectado' | 'reconectando';

const REINTENTO_MS = 5000;
/**
 * Tras un 401 con la sesión aún válida: suele ser el intento que salió con el token anterior justo al cambiar la
 * contraseña (el servidor cierra la conexión antes de que llegue el token nuevo). Se reintenta pronto.
 */
const REINTENTO_TRAS_TOKEN_MS = 1000;

/**
 * Una sola conexión al hub por sesión. El hub solo avisa: los cambios se hacen por REST.
 * Las pantallas se suscriben con escuchar(...) y la suscripción se quita sola al salir de la pantalla.
 *
 * Reconexión: la automática de SignalR solo cubre los cortes con error. Si el servidor cierra la conexión a propósito
 * (al apagarse de forma ordenada o al cerrar las sesiones de un usuario que cambió su contraseña), aquí se vuelve a
 * conectar cada 5 s, o enseguida si vuelve internet o la pestaña vuelve a estar a la vista. Al volver, cada pantalla
 * pide de nuevo sus datos.
 */
@Injectable({ providedIn: 'root' })
export class TiempoReal {
  private readonly sesion = inject(Sesion);
  private conexion: HubConnection | null = null;
  private arranque: Promise<void> | null = null;
  private readonly alReconectarse = new Set<() => void>();
  /** Corta la espera entre reintentos. */
  private despertar: (() => void) | null = null;

  readonly estado = signal<EstadoConexion>('desconectado');

  constructor() {
    effect(() => {
      if (!this.sesion.activa()) void this.detener();
    });
    window.addEventListener('online', () => this.despertar?.());
    document.addEventListener('visibilitychange', () => {
      if (document.visibilityState === 'visible') this.despertar?.();
    });
  }

  /** Conecta si aún no lo está. La reconexión automática no cubre el primer intento: se reintenta aquí. */
  iniciar(): Promise<void> {
    this.arranque ??= this.conectar();
    return this.arranque;
  }

  /** Reintenta hasta conectar. Si hubo un corte o algún intento fallido, avisa a las pantallas para que recarguen. */
  private async conectar(esReconexion = false): Promise<void> {
    const conexion = this.conexionCreada();
    let fallo = esReconexion;
    while (this.conexion === conexion && this.sesion.activa()) {
      try {
        this.estado.set(fallo ? 'reconectando' : 'conectando');
        await conexion.start();
        if (fallo) this.reconectado();
        else this.estado.set('conectado');
        return;
      } catch (error) {
        fallo = true;
        this.estado.set('desconectado');
        if (esNoAutorizado(error)) return this.verificarSesion();
        await this.esperar(REINTENTO_MS);
      }
    }
  }

  /** El servidor cerró la conexión sin error: SignalR no reintenta solo, así que se reintenta aquí. */
  private alCerrarse(conexion: HubConnection): void {
    this.estado.set('desconectado');
    if (this.conexion !== conexion || !this.sesion.activa()) return;
    this.arranque = this.conectar(true);
  }

  /** La API rechazó el token: si la sesión ya no vale, el interceptor la cierra; si vale, se vuelve a intentar. */
  private async verificarSesion(): Promise<void> {
    try {
      await this.sesion.refrescar();
      await this.esperar(REINTENTO_TRAS_TOKEN_MS);
      if (this.sesion.activa()) this.arranque = this.conectar(true);
    } catch {
      // Sin sesión válida: el interceptor ya la cerró y detener() limpia la conexión.
    }
  }

  private esperar(ms: number): Promise<void> {
    return new Promise<void>(resolver => {
      const temporizador = setTimeout(listo, ms);
      this.despertar = listo;
      function listo(): void {
        clearTimeout(temporizador);
        resolver();
      }
    }).finally(() => this.despertar = null);
  }

  async detener(): Promise<void> {
    const conexion = this.conexion;
    this.conexion = null;
    this.arranque = null;
    this.estado.set('desconectado');
    await conexion?.stop();
  }

  /** Escucha un evento mientras viva la pantalla que lo pide (usa su DestroyRef). */
  escuchar<T>(evento: string, manejador: (datos: T) => void, destruir = inject(DestroyRef)): void {
    const conexion = this.conexionCreada();
    conexion.on(evento, manejador);
    destruir.onDestroy(() => conexion.off(evento, manejador));
  }

  /** Se llama al volver la conexión: los avisos enviados durante el corte se perdieron, hay que volver a pedir los datos. */
  alReconectar(manejador: () => void, destruir = inject(DestroyRef)): void {
    this.alReconectarse.add(manejador);
    destruir.onDestroy(() => this.alReconectarse.delete(manejador));
  }

  /** Llama a un método del hub (por ejemplo VerTv) cuando la conexión ya está lista. */
  async invocar<T>(metodo: string): Promise<T> {
    await this.iniciar();
    return this.conexionCreada().invoke<T>(metodo);
  }

  get conectado(): boolean {
    return this.conexion?.state === HubConnectionState.Connected;
  }

  private conexionCreada(): HubConnection {
    if (!this.conexion) this.conexion = this.crearConexion();
    return this.conexion;
  }

  private crearConexion(): HubConnection {
    const conexion = new HubConnectionBuilder()
      .withUrl(`${environment.urlApi}/hubs/pantallas`, {
        accessTokenFactory: () => this.sesion.token() ?? '',
        withCredentials: false
      })
      .withAutomaticReconnect({ nextRetryDelayInMilliseconds: () => REINTENTO_MS })
      .configureLogging(environment.produccion ? LogLevel.None : LogLevel.Warning)
      .build();
    conexion.onreconnecting(() => this.estado.set('reconectando'));
    conexion.onreconnected(() => this.reconectado());
    conexion.onclose(() => this.alCerrarse(conexion));
    return conexion;
  }

  private reconectado(): void {
    this.estado.set('conectado');
    this.alReconectarse.forEach(manejador => manejador());
  }
}

function esNoAutorizado(error: unknown): boolean {
  return error instanceof HttpError ? error.statusCode === 401 : String(error).includes('401');
}
