import { Component, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { BotonReenviar } from '../../compartido/boton-reenviar/boton-reenviar';
import { AccesoDatos } from '../../core/datos/acceso.datos';
import { CodigoEnviadoDto } from '../../core/modelos/tipos';
import { Sesion } from '../../core/sesion/sesion';
import { Avisos } from '../../core/ui/avisos';
import { Envio } from '../../core/ui/envio';

/** Olvidé mi contraseña: código al correo confirmado y contraseña nueva. */
@Component({
  selector: 'app-olvide-clave',
  imports: [FormsModule, BotonReenviar],
  template: `
    @if (!enviado()) {
      <form class="formulario" (ngSubmit)="pedirCodigo()">
        <div class="explicacion">Te enviaremos un código al correo que confirmaste. Si no tienes correo, pide en recepción que te pongan una contraseña.</div>
        <input class="campo grande" name="documento" [ngModel]="documento" (ngModelChange)="documento = limpiar($event)" placeholder="Documento">
        @if (envio.mensaje()) { <div class="error-texto">{{ envio.mensaje() }}</div> }
        <button class="boton-oro boton-ancho" type="submit" [disabled]="envio.ocupado()">{{ envio.ocupado() ? 'Enviando…' : 'Enviar código' }}</button>
      </form>
    } @else {
      <form class="formulario" (ngSubmit)="restablecer()">
        <div class="resaltado"><span>Te enviamos un código a <strong>{{ enviado()!.correo }}</strong>.</span></div>
        <input class="campo grande codigo" name="codigo" inputmode="numeric" [(ngModel)]="codigo" placeholder="Código" autocomplete="one-time-code">
        <input class="campo grande" name="clave" type="password" [(ngModel)]="clave" placeholder="Contraseña nueva (mín. 6)" autocomplete="new-password">
        <input class="campo grande" name="clave2" type="password" [(ngModel)]="claveRepetida" placeholder="Repite la contraseña" autocomplete="new-password">
        @if (envio.mensaje()) { <div class="error-texto">{{ envio.mensaje() }}</div> }
        <button class="boton-oro boton-ancho" type="submit" [disabled]="envio.ocupado()">{{ envio.ocupado() ? 'Guardando…' : 'Guardar contraseña' }}</button>
        <app-boton-reenviar [reenviarDesde]="enviado()!.reenviarDesde" [ocupado]="envio.ocupado()" (reenviar)="pedirCodigo()" />
      </form>
    }
  `
})
export class OlvideClave {
  private readonly acceso = inject(AccesoDatos);
  private readonly sesion = inject(Sesion);
  private readonly avisos = inject(Avisos);
  protected readonly envio = new Envio();
  protected readonly enviado = signal<CodigoEnviadoDto | null>(null);
  /** Sin espacios. No quita puntos ni guiones: el personal puede escribir su usuario y recibir el aviso de su rol. */
  protected readonly limpiar = (texto: string) => texto.replace(/\s/g, '').slice(0, 50);
  protected documento = '';
  protected codigo = '';
  protected clave = '';
  protected claveRepetida = '';

  protected async pedirCodigo(): Promise<void> {
    if (!this.documento) return this.envio.mostrarError('Ingresa tu documento.');
    const enviado = await this.envio.ejecutar(() => this.acceso.olvideClave(this.documento));
    if (!enviado) return;
    this.enviado.set(enviado);
    this.avisos.exito(`Te enviamos un código a ${enviado.correo}`);
  }

  protected async restablecer(): Promise<void> {
    if (this.clave.length < 6) return this.envio.mostrarError('La contraseña debe tener al menos 6 caracteres.');
    if (this.clave !== this.claveRepetida) return this.envio.mostrarError('Las contraseñas no coinciden.');
    const sesion = await this.envio.ejecutar(() => this.acceso.restablecerClave(this.documento, this.codigo, this.clave));
    if (!sesion) return;
    this.avisos.exito('Contraseña actualizada');
    this.sesion.entrar(sesion);
  }
}
