import { Component, ElementRef, OnDestroy, computed, forwardRef, inject, input, signal } from '@angular/core';
import { ControlValueAccessor, NG_VALUE_ACCESSOR } from '@angular/forms';
import { aMinutos, deMinutos } from '../../core/utiles/fechas';

const ALTO_PANEL = 290;
const ANCHO_MINIMO_PANEL = 236;

const dosDigitos = (n: number) => String(n).padStart(2, '0');

/**
 * Campo de hora en formato de 24 horas, con un panel de horas y minutos.
 * Funciona con ngModel ("HH:mm") y solo ofrece las horas entre min y max.
 */
@Component({
  selector: 'app-campo-hora',
  providers: [{ provide: NG_VALUE_ACCESSOR, useExisting: forwardRef(() => CampoHora), multi: true }],
  host: {
    '(document:pointerdown)': 'cerrarSiEsFuera($event)',
    '(document:keydown.escape)': 'cerrar()',
    '(window:resize)': 'cerrar()'
  },
  template: `
    <button #disparador type="button" class="disparador" [class.abierto]="abierto()" [disabled]="deshabilitado()"
      aria-haspopup="dialog" [attr.aria-expanded]="abierto()" (click)="alternar(disparador)">
      <span class="icono reloj">schedule</span>
      <span class="hora" [class.vacia]="!valor()">{{ valor() || '--:--' }}</span>
      <span class="icono flecha">expand_more</span>
    </button>

    @if (abierto() && posicion(); as p) {
      <div class="panel" role="dialog" aria-label="Elegir hora"
        [style.top.px]="p.arriba" [style.left.px]="p.izquierda" [style.width.px]="p.ancho">
        <div class="columna">
          <span class="titulo-columna">Hora</span>
          <div class="lista" role="listbox" aria-label="Hora">
            @for (h of horas(); track h) {
              <button type="button" role="option" [class.activa]="h === horaElegida()" [attr.aria-selected]="h === horaElegida()"
                (click)="elegirHora(h)">{{ dosDigitos(h) }}</button>
            }
          </div>
        </div>
        <span class="separador">:</span>
        <div class="columna">
          <span class="titulo-columna">Min</span>
          <div class="lista" role="listbox" aria-label="Minutos">
            @for (m of minutos(); track m) {
              <button type="button" role="option" [class.activa]="m === minutoElegido()" [attr.aria-selected]="m === minutoElegido()"
                (click)="elegirMinuto(m)">{{ dosDigitos(m) }}</button>
            }
          </div>
        </div>
      </div>
    }
  `,
  styles: `
    :host { display: block; }
    .disparador {
      width: 100%; height: 46px; display: flex; align-items: center; gap: 10px; padding: 0 12px 0 14px;
      border-radius: var(--radio); border: 1px solid var(--borde-2); background: var(--campo); color: var(--texto);
      cursor: pointer; transition: border-color .15s;
      &:hover:not(:disabled), &.abierto { border-color: var(--oro-borde); }
      &:focus-visible { outline: none; border-color: var(--oro-borde); box-shadow: 0 0 0 3px var(--oro-suave); }
      &:disabled { opacity: .5; cursor: not-allowed; }
    }
    .reloj { font-size: 20px; color: var(--oro); }
    .hora { flex: 1; text-align: left; font-size: 17px; font-weight: 600; letter-spacing: .04em; font-variant-numeric: tabular-nums; }
    .hora.vacia { color: var(--tenue-2); font-weight: 400; }
    .flecha { font-size: 20px; color: var(--tenue); transition: transform .15s; }
    .abierto .flecha { transform: rotate(180deg); color: var(--oro); }

    .panel {
      position: fixed; z-index: 60; display: flex; align-items: stretch; gap: 4px; padding: 10px;
      background: var(--tarjeta-2); border: 1px solid var(--borde-2); border-radius: 14px;
      box-shadow: 0 18px 40px rgba(0, 0, 0, .55);
    }
    .columna { flex: 1; display: flex; flex-direction: column; gap: 6px; min-width: 0; }
    .titulo-columna { font-size: 11px; font-weight: 600; letter-spacing: .08em; text-transform: uppercase; color: var(--tenue); text-align: center; }
    .separador { align-self: center; padding-top: 18px; font-size: 18px; font-weight: 600; color: var(--tenue-2); }
    .lista {
      height: 232px; padding: 12px 0 20px; overflow-y: auto; overscroll-behavior: contain; display: flex; flex-direction: column; gap: 2px;
      scrollbar-width: thin; scrollbar-color: var(--borde-2) transparent;
      mask-image: linear-gradient(to bottom, transparent 0, #000 14px, #000 calc(100% - 22px), transparent 100%);
      button {
        flex: none; height: 36px; border: none; border-radius: 8px; background: transparent; color: var(--texto-2);
        font-size: 15px; font-weight: 600; font-variant-numeric: tabular-nums; cursor: pointer;
        &:hover { background: var(--oro-suave); color: var(--texto); }
        &:focus-visible { outline: 1px solid var(--oro-borde); outline-offset: -1px; }
        &.activa { background: var(--degradado-oro); color: #111; }
      }
    }
  `
})
export class CampoHora implements ControlValueAccessor, OnDestroy {
  private readonly elemento = inject<ElementRef<HTMLElement>>(ElementRef);
  readonly min = input('00:00');
  readonly max = input('23:59');
  /** Cada cuántos minutos se ofrecen. */
  readonly paso = input(5);

  protected readonly valor = signal('');
  protected readonly abierto = signal(false);
  protected readonly deshabilitado = signal(false);
  protected readonly posicion = signal<{ arriba: number; izquierda: number; ancho: number } | null>(null);
  protected readonly dosDigitos = dosDigitos;

  protected readonly horaElegida = computed(() => this.valor() ? Number(this.valor().slice(0, 2)) : null);
  protected readonly minutoElegido = computed(() => this.valor() ? Number(this.valor().slice(3, 5)) : null);
  protected readonly horas = computed(() => {
    const desde = Math.floor(aMinutos(this.min()) / 60), hasta = Math.floor(aMinutos(this.max()) / 60);
    return Array.from({ length: hasta - desde + 1 }, (_, i) => desde + i);
  });
  protected readonly minutos = computed(() => this.minutosDe(this.horaElegida() ?? this.horas()[0]));

  private alCambiar: (valor: string) => void = () => {};
  private alTocar: () => void = () => {};

  writeValue(valor: string | null): void { this.valor.set(valor ? valor.slice(0, 5) : ''); }
  registerOnChange(fn: (valor: string) => void): void { this.alCambiar = fn; }
  registerOnTouched(fn: () => void): void { this.alTocar = fn; }
  setDisabledState(deshabilitado: boolean): void { this.deshabilitado.set(deshabilitado); }

  protected alternar(disparador: HTMLElement): void {
    if (this.abierto()) return this.cerrar();
    this.posicion.set(this.calcularPosicion(disparador.getBoundingClientRect()));
    this.abierto.set(true);
    document.addEventListener('scroll', this.cerrarSiSeMueve, true);
    setTimeout(() => this.mostrarElegidos());
  }

  protected cerrar(): void {
    if (!this.abierto()) return;
    this.abierto.set(false);
    document.removeEventListener('scroll', this.cerrarSiSeMueve, true);
    this.alTocar();
  }

  protected elegirHora(hora: number): void {
    const minutos = this.minutosDe(hora);
    const minuto = minutos.includes(this.minutoElegido() ?? -1) ? this.minutoElegido()! : minutos[0];
    this.cambiar(hora, minuto);
  }

  protected elegirMinuto(minuto: number): void {
    this.cambiar(this.horaElegida() ?? this.horas()[0], minuto);
    this.cerrar();
  }

  protected cerrarSiEsFuera(evento: Event): void {
    if (!this.elemento.nativeElement.contains(evento.target as Node)) this.cerrar();
  }

  /** Al desplazar la página o el panel lateral, el panel de horas quedaría suelto: se cierra. */
  private readonly cerrarSiSeMueve = (evento: Event): void => {
    const dentroDelPanel = (evento.target as HTMLElement).closest?.('.panel');
    if (!dentroDelPanel || !this.elemento.nativeElement.contains(dentroDelPanel)) this.cerrar();
  };

  ngOnDestroy(): void { document.removeEventListener('scroll', this.cerrarSiSeMueve, true); }

  private cambiar(hora: number, minuto: number): void {
    const valor = deMinutos(hora * 60 + minuto);
    this.valor.set(valor);
    this.alCambiar(valor);
  }

  /** Los minutos de esa hora que caen en el paso y entre min y max; incluye el actual aunque no caiga en el paso. */
  private minutosDe(hora: number): number[] {
    const desde = aMinutos(this.min()), hasta = aMinutos(this.max()), paso = Math.max(1, this.paso());
    const minutos = Array.from({ length: Math.ceil(60 / paso) }, (_, i) => i * paso)
      .filter(m => hora * 60 + m >= desde && hora * 60 + m <= hasta);
    const actual = this.minutoElegido();
    if (hora === this.horaElegida() && actual !== null && !minutos.includes(actual)) minutos.push(actual);
    return minutos.sort((a, b) => a - b);
  }

  private calcularPosicion(campo: DOMRect): { arriba: number; izquierda: number; ancho: number } {
    const ancho = Math.max(campo.width, ANCHO_MINIMO_PANEL);
    const izquierda = Math.min(campo.left, window.innerWidth - ancho - 8);
    const cabeAbajo = window.innerHeight - campo.bottom >= ALTO_PANEL + 8;
    const arriba = cabeAbajo ? campo.bottom + 6 : Math.max(8, campo.top - ALTO_PANEL - 6);
    return { arriba, izquierda: Math.max(8, izquierda), ancho };
  }

  /** Deja la hora y el minuto elegidos a la vista en sus listas. */
  private mostrarElegidos(): void {
    this.elemento.nativeElement.querySelectorAll<HTMLElement>('.lista .activa')
      .forEach(opcion => opcion.parentElement!.scrollTop = opcion.offsetTop - opcion.parentElement!.offsetTop - 90);
  }
}
