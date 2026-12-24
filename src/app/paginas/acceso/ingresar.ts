import { Component, inject, output } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { AccesoDatos } from '../../core/datos/acceso.datos';
import { Sesion } from '../../core/sesion/sesion';
import { Avisos } from '../../core/ui/avisos';
import { Envio } from '../../core/ui/envio';

/** Documento o usuario (televisores y administradores) y contraseña. */
@Component({
  selector: 'app-ingresar',
  imports: [FormsModule],
  template: `
    <form class="formulario" (ngSubmit)="ingresar()">
      <input class="campo grande" name="login" [(ngModel)]="login" placeholder="Documento o usuario" autocomplete="username" required>
      <input class="campo grande" name="clave" type="password" [(ngModel)]="clave" placeholder="Contraseña" autocomplete="current-password" required>
      @if (envio.mensaje()) { <div class="error-texto">{{ envio.mensaje() }}</div> }
      <button class="boton-oro boton-ancho" type="submit" [disabled]="envio.ocupado()">
        {{ envio.ocupado() ? 'Ingresando…' : 'Ingresar' }}
      </button>
      <div class="enlaces">
        <button class="boton-texto" type="button" (click)="cambiar.emit('olvide')">¿Olvidaste tu contraseña?</button>
      </div>
    </form>
  `
})
export class Ingresar {
  private readonly acceso = inject(AccesoDatos);
  private readonly sesion = inject(Sesion);
  private readonly avisos = inject(Avisos);
  readonly cambiar = output<'olvide'>();
  protected readonly envio = new Envio();
  protected login = '';
  protected clave = '';

  protected async ingresar(): Promise<void> {
    if (!this.login.trim() || !this.clave) return this.envio.mostrarError('Ingresa tu documento o usuario y tu contraseña.');
    const sesion = await this.envio.ejecutar(() => this.acceso.ingresar(this.login.trim(), this.clave));
    if (!sesion) return;
    this.avisos.exito(`¡Hola, ${sesion.usuario.nombre.split(' ')[0]}!`);
    this.sesion.entrar(sesion);
  }
}
