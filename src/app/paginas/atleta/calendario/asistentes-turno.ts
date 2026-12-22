import { Component, OnInit, computed, inject, input, output, signal } from '@angular/core';
import { RouterLink } from '@angular/router';
import { PanelLateral } from '../../../compartido/panel-lateral/panel-lateral';
import { TurnosDatos } from '../../../core/datos/turnos.datos';
import { AsistenciaCambiadaDto, AtletaCheckInDto, ListaCheckInDto, TurnoDto } from '../../../core/modelos/tipos';
import { Reloj } from '../../../core/tiempo-real/reloj';
import { TiempoReal } from '../../../core/tiempo-real/tiempo-real';
import { fechaCorta, horaCorta } from '../../../core/utiles/fechas';

/**
 * Quiénes reservaron una clase y si asistieron, para el staff y el administrador desde el calendario.
 * Se actualiza en tiempo real: cada asistencia llega sola y la lista se vuelve a pedir solo si entra o sale una reserva.
 */
@Component({
  selector: 'app-asistentes-turno',
  imports: [PanelLateral, RouterLink],
  template: `
    <app-panel-lateral [titulo]="titulo()" [subtitulo]="subtitulo()" [ancho]="460" (cerrar)="cerrar.emit()">
      @if (lista(); as l) {
        <div class="resumen">
          <div><span class="titulo">{{ l.atletas.length }}</span><span>de {{ l.turno.cupo }} cupos</span></div>
          <div><span class="titulo oro">{{ asistieron() }}</span><span>asistieron</span></div>
          <div><span class="titulo" [class.alerta]="terminado() && faltan() > 0">{{ faltan() }}</span><span>{{ terminado() ? 'faltaron' : 'por llegar' }}</span></div>
        </div>
        @if (l.turno.descripcion) { <div class="descripcion">{{ l.turno.descripcion }}</div> }
        <div class="atletas">
          @for (a of l.atletas; track a.reservaId) {
            <div class="atleta">
              <div class="avatar" [class.oro]="a.asistio">{{ a.iniciales }}</div>
              <div class="nombre">
                <div>{{ a.nombre }}</div>
                <div class="tenue">{{ a.documento ? 'Doc. ' + a.documento : '' }}@if (a.sinReserva) { · sin reserva }</div>
              </div>
              <span class="insignia" [class.oro-suave]="a.asistio" [class.alerta]="!a.asistio && terminado()">{{ situacion(a) }}</span>
            </div>
          } @empty {
            <div class="vacio"><span class="icono">group_off</span><span>Nadie reservó esta clase.</span></div>
          }
        </div>
      } @else if (error()) {
        <div class="vacio"><span class="icono">error</span><span>{{ error() }}</span></div>
      } @else {
        <div class="esqueleto resumen-carga"></div>
        @for (n of [1, 2, 3, 4]; track n) { <div class="esqueleto fila-carga"></div> }
      }
      <div pie>
        @if (puedeTomarAsistencia()) {
          <a class="boton-oro" [routerLink]="['/checkin']" [queryParams]="{ turno: turno().id }"><span class="icono">how_to_reg</span>Tomar asistencia</a>
        }
        <button class="boton" type="button" (click)="cerrar.emit()">Cerrar</button>
      </div>
    </app-panel-lateral>
  `,
  styles: `
    .resumen {
      display: grid; grid-template-columns: repeat(3, 1fr); gap: 8px;
      > div {
        display: flex; flex-direction: column; gap: 2px; padding: 10px 12px; border-radius: 12px;
        background: var(--tarjeta-2); border: 1px solid var(--borde-2); font-size: 12px; color: var(--tenue);
      }
      .titulo { font-size: 30px; color: var(--texto); &.oro { color: var(--oro); } &.alerta { color: var(--error); } }
    }
    .descripcion { font-size: 13px; color: var(--texto-2); padding: 10px 12px; border-radius: 10px; background: var(--oro-suave); }
    .atletas { display: flex; flex-direction: column; gap: 6px; }
    .atleta {
      display: flex; align-items: center; gap: 12px; padding: 10px 12px; border-radius: 12px; border: 1px solid var(--borde);
      .nombre { flex: 1; min-width: 0; font-weight: 600; font-size: 14px; .tenue { font-size: 12px; font-weight: 400; } }
    }
    .resumen-carga { height: 72px; }
    .fila-carga { height: 58px; }
    a.boton-oro { text-decoration: none; }
  `
})
export class AsistentesTurno implements OnInit {
  private readonly turnosDatos = inject(TurnosDatos);
  private readonly reloj = inject(Reloj);

  readonly turno = input.required<TurnoDto>();
  readonly cerrar = output<void>();

  protected readonly lista = signal<ListaCheckInDto | null>(null);
  protected readonly error = signal('');

  private readonly turnoActual = computed(() => this.lista()?.turno ?? this.turno());
  protected readonly titulo = computed(() => {
    const t = this.turnoActual();
    return `${horaCorta(t.horaInicio)} – ${horaCorta(t.horaFin)}`;
  });
  protected readonly subtitulo = computed(() => {
    const t = this.turnoActual();
    return `${fechaCorta(t.fecha)} · ${t.profesor ? 'Coach ' + t.profesor : 'Circuito libre'}`;
  });
  protected readonly terminado = computed(() => this.turnoActual().fase === 'Finalizado');
  /** Solo hoy y con al menos un inscrito: sin atletas no hay a quién marcar. */
  protected readonly puedeTomarAsistencia = computed(() =>
    this.turnoActual().fecha === this.reloj.hoy() && (this.lista()?.atletas.length ?? 0) > 0);
  protected readonly asistieron = computed(() => this.lista()?.atletas.filter(a => a.asistio).length ?? 0);
  protected readonly faltan = computed(() => (this.lista()?.atletas.length ?? 0) - this.asistieron());

  constructor() {
    const tiempoReal = inject(TiempoReal);
    tiempoReal.escuchar<AsistenciaCambiadaDto>('AsistenciaCambiada', ({ turnoId, atleta }) => {
      if (turnoId === this.turno().id) this.aplicarCambio(atleta);
    });
    tiempoReal.escuchar<TurnoDto>('TurnoActualizado', turno => this.turnoActualizado(turno));
    tiempoReal.alReconectar(() => void this.cargar());
  }

  ngOnInit(): void {
    void this.cargar();
  }

  protected situacion(atleta: AtletaCheckInDto): string {
    if (atleta.asistio) return 'Asistió ✓';
    return this.terminado() ? 'Faltó' : 'Reservado';
  }

  private async cargar(): Promise<void> {
    try {
      this.lista.set(await this.turnosDatos.listaCheckIn(this.turno().id));
      this.error.set('');
    } catch {
      this.error.set('No se pudo cargar la lista de esta clase.');
    }
  }

  private aplicarCambio(atleta: AtletaCheckInDto): void {
    this.lista.update(lista => {
      if (!lista) return lista;
      const sinEl = lista.atletas.filter(a => a.reservaId !== atleta.reservaId);
      const atletas = atleta.quitado ? sinEl
        : lista.atletas.some(a => a.reservaId === atleta.reservaId)
          ? lista.atletas.map(a => a.reservaId === atleta.reservaId ? atleta : a)
          : [...lista.atletas, atleta];
      return { ...lista, atletas };
    });
  }

  /** Fase o cupos nuevos: se reemplaza el turno. Los atletas se vuelven a pedir solo si cambió la cantidad de reservas. */
  private turnoActualizado(turno: TurnoDto): void {
    const lista = this.lista();
    if (turno.id !== this.turno().id || !lista) return;
    this.lista.set({ ...lista, turno });
    if (turno.reservados !== lista.atletas.length) void this.cargar();
  }
}
