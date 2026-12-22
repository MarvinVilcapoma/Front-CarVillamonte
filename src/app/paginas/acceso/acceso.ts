import { Component, signal } from '@angular/core';
import { Logo } from '../../compartido/logo/logo';
import { CrearCuenta } from './crear-cuenta';
import { Ingresar } from './ingresar';
import { OlvideClave } from './olvide-clave';

type Modo = 'ingresar' | 'crear' | 'olvide';

/** Pantalla de acceso: ingresar, crear cuenta y olvidé mi contraseña. */
@Component({
  selector: 'app-acceso',
  imports: [Logo, Ingresar, CrearCuenta, OlvideClave],
  templateUrl: './acceso.html',
  styleUrl: './acceso.scss'
})
export class Acceso {
  protected readonly modo = signal<Modo>('ingresar');
  protected readonly titulos: Record<Modo, string> = {
    ingresar: 'Ingresar', crear: 'Crear cuenta', olvide: 'Recuperar contraseña'
  };
}
