import { Component, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { BotonReenviar } from '../../compartido/boton-reenviar/boton-reenviar';
import { AccesoDatos } from '../../core/datos/acceso.datos';
import { CodigoEnviadoDto } from '../../core/modelos/tipos';
import { Sesion } from '../../core/sesion/sesion';
import { Avisos } from '../../core/ui/avisos';
import { Envio } from '../../core/ui/envio';
import { limpiarDocumento, soloDigitos } from '../../core/utiles/textos';

/** Crear la cuenta sola: datos y contraseña, y luego el código que llega al correo. */
@Component({
  selector: 'app-crear-cuenta',
  imports: [FormsModule, BotonReenviar],
  template: `
    @if (!enviado()) {
      <form class="formulario" (ngSubmit)="enviarDatos()">
        <div class="explicacion">Te enviaremos un código a tu correo para confirmar tu cuenta.</div>
        <div class="par">
          <div>
            <input class="campo grande" name="documento" [ngModel]="documento" (ngModelChange)="documento = limpiar($event)" placeholder="Documento (DNI, CE o pasaporte)" [class.con-error]="envio.campo('documento')">
            @if (envio.campo('documento'); as error) { <div class="error-texto">{{ error }}</div> }
          </div>
          <div>
            <input class="campo grande" name="nombre" [(ngModel)]="nombre" placeholder="Nombre completo" autocomplete="name" [class.con-error]="envio.campo('nombreCompleto')">
            @if (envio.campo('nombreCompleto'); as error) { <div class="error-texto">{{ error }}</div> }
          </div>
        </div>
        <div class="par">
          <div>
            <input class="campo grande" name="correo" type="email" [(ngModel)]="correo" placeholder="Correo electrónico" autocomplete="email" [class.con-error]="envio.campo('correo')">
            @if (envio.campo('correo'); as error) { <div class="error-texto">{{ error }}</div> }
          </div>
          <input class="campo grande" name="celular" inputmode="numeric" [ngModel]="celular" (ngModelChange)="celular = digitos($event)" placeholder="Celular (opcional)" autocomplete="tel">
        </div>
        <div class="par siempre">
          <input class="campo grande" name="clave" type="password" [(ngModel)]="clave" placeholder="Contraseña (mín. 6)" autocomplete="new-password">
          <input class="campo grande" name="clave2" type="password" [(ngModel)]="claveRepetida" placeholder="Repítela" autocomplete="new-password"
            [class.con-error]="claveRepetida && claveRepetida !== clave">
        </div>
        @if (claveRepetida) {
          <div class="pista" [class.bien]="claveRepetida === clave">{{ claveRepetida === clave ? 'Las contraseñas coinciden ✓' : 'Las contraseñas no coinciden' }}</div>
        }
        @if (envio.general()) { <div class="error-texto">{{ envio.general() }}</div> }
        <button class="boton-oro boton-ancho" type="submit" [disabled]="envio.ocupado()">{{ envio.ocupado() ? 'Enviando código…' : 'Continuar' }}</button>
      </form>
    } @else {
      <form class="formulario" (ngSubmit)="confirmar()">
        <div class="resaltado">
          <span class="rotulo oro">Revisa tu correo</span>
          <span>Enviamos un código de 6 dígitos a <strong>{{ enviado()!.correo }}</strong>. Vence en 15 minutos.</span>
        </div>
        <input class="campo grande codigo" name="codigo" inputmode="numeric" [(ngModel)]="codigo" placeholder="Código" autocomplete="one-time-code">
        @if (envio.mensaje()) { <div class="error-texto">{{ envio.mensaje() }}</div> }
        <button class="boton-oro boton-ancho" type="submit" [disabled]="envio.ocupado()">{{ envio.ocupado() ? 'Creando cuenta…' : 'Crear cuenta' }}</button>
        <app-boton-reenviar [reenviarDesde]="enviado()!.reenviarDesde" [ocupado]="envio.ocupado()" (reenviar)="reenviar()" />
        <button class="boton-texto" type="button" (click)="enviado.set(null)">Cambiar mis datos</button>
      </form>
    }
  `
})
export class CrearCuenta {
  private readonly acceso = inject(AccesoDatos);
  private readonly sesion = inject(Sesion);
  private readonly avisos = inject(Avisos);
  protected readonly envio = new Envio();
  protected readonly enviado = signal<CodigoEnviadoDto | null>(null);
  protected readonly limpiar = limpiarDocumento;
  protected readonly digitos = (texto: string) => soloDigitos(texto, 15);
  protected documento = '';
  protected nombre = '';
  protected correo = '';
  protected celular = '';
  protected clave = '';
  protected claveRepetida = '';
  protected codigo = '';

  protected async enviarDatos(): Promise<void> {
    const problema = this.validar();
    if (problema) return this.envio.mostrarError(problema);
    const enviado = await this.envio.ejecutar(() => this.acceso.crearCuenta({
      documento: this.documento, nombreCompleto: this.nombre.trim(), correo: this.correo.trim(),
      celular: this.celular || null, clave: this.clave
    }));
    if (!enviado) return;
    this.enviado.set(enviado);
    this.avisos.exito(`Te enviamos un código a ${enviado.correo}`);
  }

  protected async confirmar(): Promise<void> {
    const sesion = await this.envio.ejecutar(() => this.acceso.confirmarCorreo(this.documento, this.codigo));
    if (!sesion) return;
    this.avisos.exito('Cuenta creada · ¡Bienvenido al CAR!');
    this.sesion.entrar(sesion);
  }

  protected async reenviar(): Promise<void> {
    const enviado = await this.envio.ejecutar(() => this.acceso.reenviarCodigo(this.documento));
    if (enviado) { this.enviado.set(enviado); this.avisos.exito('Te enviamos un código nuevo'); }
  }

  private validar(): string | null {
    if (!this.documento) return 'Ingresa tu documento.';
    if (this.nombre.trim().length < 3) return 'Ingresa tu nombre completo.';
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(this.correo.trim())) return 'Ingresa un correo electrónico válido.';
    if (this.clave.length < 6) return 'La contraseña debe tener al menos 6 caracteres.';
    if (this.clave !== this.claveRepetida) return 'Las contraseñas no coinciden.';
    return null;
  }
}
