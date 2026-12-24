import { Component, OnInit, computed, inject, input, output, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { PanelLateral } from '../../../compartido/panel-lateral/panel-lateral';
import { AtletasDatos } from '../../../core/datos/atletas.datos';
import { UsuariosDatos } from '../../../core/datos/usuarios.datos';
import { ClasesDeCoachDto, DestinoClases, EditarUsuarioRequest, Rol, TipoDocumento, UsuarioDto } from '../../../core/modelos/tipos';
import { Sesion } from '../../../core/sesion/sesion';
import { Avisos } from '../../../core/ui/avisos';
import { Confirmaciones } from '../../../core/ui/confirmaciones';
import { Envio } from '../../../core/ui/envio';
import { NOMBRE_DOCUMENTO, limpiarDocumento, soloDigitos } from '../../../core/utiles/textos';
import { DestinoClasesCoach } from './destino-clases';
import { ROLES, necesitaClave } from './roles';

/** La ventana de las clases futuras abierta, y a quién le responde. */
interface PreguntaClases { resumen: ClasesDeCoachDto; accion: string; responder: (destino: DestinoClases | null) => void; }

const LARGO_DNI = 8;
const CLAVE_MINIMA = 6;

/**
 * Crear o editar un usuario (solo administrador): datos, roles, contraseña y estado.
 * El televisor (Pantalla) va siempre solo y entra con usuario; el administrador, con su documento, un usuario o los dos;
 * los demás, con su documento.
 */
@Component({
  selector: 'app-formulario-usuario',
  imports: [FormsModule, PanelLateral, DestinoClasesCoach],
  templateUrl: './formulario-usuario.html',
  styleUrl: './formulario-usuario.scss'
})
export class FormularioUsuario implements OnInit {
  private readonly datos = inject(UsuariosDatos);
  private readonly atletas = inject(AtletasDatos);
  private readonly avisos = inject(Avisos);
  private readonly confirmaciones = inject(Confirmaciones);
  private readonly sesion = inject(Sesion);

  readonly usuario = input<UsuarioDto | null>(null);
  readonly cerrar = output<void>();
  readonly guardado = output<void>();

  protected readonly envio = new Envio();
  protected readonly envioClave = new Envio();
  protected readonly infoRoles = ROLES;
  protected readonly nombresDocumento = NOMBRE_DOCUMENTO;
  protected readonly tiposDocumento = Object.keys(NOMBRE_DOCUMENTO) as TipoDocumento[];

  protected readonly roles = signal<Rol[]>([]);
  protected readonly preguntaClases = signal<PreguntaClases | null>(null);
  protected readonly nombreBloqueado = signal(false);
  protected readonly consultando = signal(false);
  protected nombre = '';
  protected tipoDocumento: TipoDocumento | '' = 'Dni';
  protected documento = '';
  protected login = '';
  protected celular = '';
  protected correo = '';
  protected clave = '';
  protected claveNueva = '';

  protected readonly esNuevo = computed(() => !this.usuario());
  protected readonly esYoMismo = computed(() => this.usuario()?.id === this.sesion.usuario()?.id);
  protected readonly esPantalla = computed(() => this.roles().includes('Pantalla'));
  protected readonly esAdministrador = computed(() => this.roles().includes('Admin'));
  protected readonly pideClave = computed(() => this.esNuevo() && necesitaClave(this.roles()));
  /** Signal del documento escrito, para saber si al editar cambió. */
  private readonly documentoEscrito = signal('');
  protected readonly cambiaDocumento = computed(() =>
    !this.esNuevo() && !!this.usuario()?.documento && this.documentoEscrito() !== this.usuario()!.documento);

  ngOnInit(): void {
    const u = this.usuario();
    if (!u) return;
    this.nombre = u.nombre;
    // El administrador corrige todo al editar, también el nombre de RENIEC y el documento.
    this.nombreBloqueado.set(false);
    this.tipoDocumento = u.tipoDocumento ?? '';
    this.documento = u.documento ?? '';
    this.documentoEscrito.set(this.documento);
    this.login = u.login ?? '';
    this.celular = u.celular ?? '';
    this.correo = u.correo ?? '';
    this.roles.set([...u.roles]);
  }

  protected tieneRol(rol: Rol): boolean {
    return this.roles().includes(rol);
  }

  /** El televisor va siempre solo; un administrador no puede quitarse su propio rol de Admin. */
  protected rolBloqueado(rol: Rol): boolean {
    if (this.esYoMismo() && rol === 'Admin') return true;
    return this.esPantalla() ? rol !== 'Pantalla' : rol === 'Pantalla' && this.roles().length > 0;
  }

  /** Por qué no se puede marcar o desmarcar ese rol; null si se puede. */
  protected motivoRolBloqueado(rol: Rol): string | null {
    if (!this.rolBloqueado(rol)) return null;
    if (this.esYoMismo() && rol === 'Admin') return 'No puedes quitarte tu propio rol de administrador';
    return this.esPantalla() ? 'La cuenta del televisor no tiene otros roles' : 'El televisor no se combina con otros roles';
  }

  protected alternarRol(rol: Rol): void {
    if (this.rolBloqueado(rol)) return;
    this.roles.update(roles => roles.includes(rol) ? roles.filter(r => r !== rol) : [...roles, rol]);
  }

  protected alCambiarDocumento(valor: string): void {
    this.documento = this.tipoDocumento === 'Dni' ? soloDigitos(valor, LARGO_DNI) : limpiarDocumento(valor);
    this.documentoEscrito.set(this.documento);
    if (this.tipoDocumento === 'Dni' && this.documento.length === LARGO_DNI && !this.nombreBloqueado()) void this.consultarDni();
  }

  protected async guardar(): Promise<void> {
    const problema = this.validar();
    if (problema) return this.envio.mostrarError(problema);
    if (this.cambiaDocumento() && !await this.confirmarCambioDeDocumento()) return;
    const destino = this.dejaDeSerCoach() ? await this.elegirDestinoClases('quitarle el rol de coach') : {};
    if (!destino) return;
    const hecho = await this.envio.ejecutar(() => this.esNuevo() ? this.crear() : this.actualizar(this.usuario()!, destino));
    if (!hecho) return;
    this.avisos.exito(this.esNuevo() ? `Usuario ${this.nombre.split(' ')[0]} creado` : 'Usuario actualizado');
    this.guardado.emit();
  }

  private confirmarCambioDeDocumento(): Promise<boolean> {
    const u = this.usuario()!;
    return this.confirmaciones.preguntar('Cambiar documento',
      `El documento de ${u.nombre} pasará de ${u.documento} a ${this.documento}. Desde ahora ingresará con el nuevo. Sus reservas, planes e historial se conservan.`,
      { aceptar: 'Sí, cambiarlo' });
  }

  protected async guardarClave(): Promise<void> {
    if (this.claveNueva.length < CLAVE_MINIMA) return this.envioClave.mostrarError(`La contraseña debe tener al menos ${CLAVE_MINIMA} caracteres.`);
    const hecho = await this.envioClave.ejecutar(async () => { await this.datos.cambiarClave(this.usuario()!.id, this.claveNueva); return true; });
    if (!hecho) return;
    this.claveNueva = '';
    this.avisos.exito('Contraseña cambiada · se cerraron sus sesiones abiertas');
  }

  protected async cambiarEstado(): Promise<void> {
    const u = this.usuario()!;
    const activar = !u.activo;
    // Un coach con clases futuras elige qué pasa con ellas: esa ventana ya es la confirmación.
    const destino = !activar && u.roles.includes('Profesor') ? await this.elegirDestinoClases('desactivarlo') : {};
    if (!destino) return;
    if (!destino.reasignarA && !destino.cancelarClases && !await this.confirmarEstado(u, activar)) return;
    const hecho = await this.envio.ejecutar(async () => { await this.datos.cambiarEstado(u.id, activar, destino); return true; });
    if (!hecho) return;
    this.avisos.exito(activar ? 'Usuario activado' : 'Usuario desactivado');
    this.guardado.emit();
  }

  private confirmarEstado(u: UsuarioDto, activar: boolean): Promise<boolean> {
    const mensaje = activar ? `${u.nombre} podrá volver a entrar con sus roles.` : `${u.nombre} ya no podrá entrar y se cierran sus sesiones. Sus datos e historial se conservan.`;
    return this.confirmaciones.preguntar(activar ? 'Activar usuario' : 'Desactivar usuario', mensaje,
      { aceptar: activar ? 'Sí, activar' : 'Sí, desactivar', peligro: !activar });
  }

  /** Al editar, se le quita el rol de coach que tenía. */
  private dejaDeSerCoach(): boolean {
    const u = this.usuario();
    return !!u && u.activo && u.roles.includes('Profesor') && !this.roles().includes('Profesor');
  }

  /**
   * Si tiene clases futuras, pregunta si pasan a otro coach o se cancelan. Sin clases no pregunta nada ({}).
   * null = eligió volver.
   */
  private async elegirDestinoClases(accion: string): Promise<DestinoClases | null> {
    const resumen = await this.envio.ejecutar(() => this.datos.clasesFuturas(this.usuario()!.id));
    if (!resumen) return null;
    if (resumen.clases === 0) return {};
    return new Promise(resolver => this.preguntaClases.set({
      resumen, accion, responder: destino => { this.preguntaClases.set(null); resolver(destino); }
    }));
  }

  private async consultarDni(): Promise<void> {
    const pedido = this.documento;
    this.consultando.set(true);
    try {
      const consulta = await this.atletas.consultarDocumento(pedido);
      if (pedido !== this.documento || !consulta.encontrado || !consulta.nombre) return;
      this.nombre = consulta.nombre;
      // Al crear, el nombre de RENIEC queda fijo; al editar, el administrador puede seguir corrigiéndolo.
      this.nombreBloqueado.set(this.esNuevo());
    } catch {
      // Sin respuesta del servicio de DNI: el nombre se escribe a mano.
    } finally {
      this.consultando.set(false);
    }
  }

  private validar(): string | null {
    const roles = this.roles();
    if (!roles.length) return 'Elige al menos un rol.';
    if (this.nombre.trim().length < 3) return 'Escribe el nombre completo.';
    if (this.esPantalla() && !this.login.trim()) return 'El televisor necesita un usuario para ingresar.';
    if (this.esAdministrador() && !this.documento && !this.login.trim()) return 'Escribe el documento o un usuario para que pueda ingresar.';
    if (!this.esPantalla() && !this.esAdministrador() && !this.documento) return 'Escribe el número de documento.';
    if (this.pideClave() && this.clave.length < CLAVE_MINIMA) return `La contraseña debe tener al menos ${CLAVE_MINIMA} caracteres.`;
    return null;
  }

  private datosEditables(): EditarUsuarioRequest {
    return {
      nombre: this.nombre.trim(),
      documento: this.esPantalla() ? null : this.documento || null,
      tipoDocumento: this.esPantalla() || !this.documento ? null : this.tipoDocumento || null,
      // Solo el televisor y el administrador tienen usuario: al quitar esos roles, el usuario se borra.
      login: this.esPantalla() || this.esAdministrador() ? this.login.trim() || null : null,
      celular: this.celular.trim() || null,
      correo: this.correo.trim() || null
    };
  }

  private async crear(): Promise<boolean> {
    await this.datos.crear({ ...this.datosEditables(), roles: this.roles(), clave: this.pideClave() ? this.clave : null });
    return true;
  }

  /** Datos y roles van por endpoints distintos: los roles solo se envían si cambiaron. */
  private async actualizar(u: UsuarioDto, destino: DestinoClases): Promise<boolean> {
    await this.datos.editar(u.id, this.datosEditables());
    const roles = this.roles();
    const cambiaronRoles = roles.length !== u.roles.length || roles.some(r => !u.roles.includes(r));
    if (cambiaronRoles) await this.datos.cambiarRoles(u.id, roles, destino);
    return true;
  }
}
