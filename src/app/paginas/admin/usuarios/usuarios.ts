import { Component, DestroyRef, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { UsuariosDatos } from '../../../core/datos/usuarios.datos';
import { Rol, UsuarioDto } from '../../../core/modelos/tipos';
import { TiempoReal } from '../../../core/tiempo-real/tiempo-real';
import { Avisos } from '../../../core/ui/avisos';
import { NOMBRE_DOCUMENTO } from '../../../core/utiles/textos';
import { recargaAgrupada } from '../../../core/utiles/recarga';
import { FinDeLista } from '../../../compartido/fin-de-lista/fin-de-lista';
import { FormularioUsuario } from './formulario-usuario';
import { NOMBRE_ROL, ROLES, iniciales } from './roles';

type Estado = 'Activos' | 'Inactivos' | 'Todos';
type Panel = { usuario: UsuarioDto | null } | null;

const TAMANO_PAGINA = 30;
const ESPERA_BUSQUEDA_MS = 300;

/** Gestor de usuarios (solo administrador): quién entra y con qué rol. */
@Component({
  selector: 'app-usuarios',
  imports: [FormsModule, FormularioUsuario, FinDeLista],
  templateUrl: './usuarios.html',
  styleUrl: './usuarios.scss'
})
export class Usuarios {
  private readonly datos = inject(UsuariosDatos);
  private readonly avisos = inject(Avisos);

  protected readonly usuarios = signal<UsuarioDto[]>([]);
  protected readonly total = signal<number | null>(null);
  protected readonly siguiente = signal<string | null>(null);
  protected readonly cargando = signal(true);
  protected readonly busqueda = signal('');
  protected readonly rol = signal<Rol | ''>('');
  protected readonly estado = signal<Estado>('Activos');
  protected readonly panel = signal<Panel>(null);

  /** Los atletas (clientes) se ven en Atletas; aquí solo el personal. */
  protected readonly roles = ROLES.filter(info => info.rol !== 'Atleta');
  protected readonly nombreRol = NOMBRE_ROL;
  protected readonly nombreDocumento = NOMBRE_DOCUMENTO;
  protected readonly iniciales = iniciales;
  protected readonly estados: Estado[] = ['Activos', 'Inactivos', 'Todos'];
  private temporizador?: ReturnType<typeof setTimeout>;

  constructor() {
    const tiempoReal = inject(TiempoReal);
    // Llega el Id de quien cambió (atleta o no): se actualiza solo su fila.
    tiempoReal.escuchar<string>('AtletasCambiaron', id => void this.actualizarFila(id));
    tiempoReal.alReconectar(() => void this.recargar());
    inject(DestroyRef).onDestroy(() => clearTimeout(this.temporizador));
    void this.recargar();
  }

  protected alBuscar(texto: string): void {
    this.busqueda.set(texto);
    clearTimeout(this.temporizador);
    this.temporizador = setTimeout(() => void this.recargar(), ESPERA_BUSQUEDA_MS);
  }

  protected elegirRol(rol: Rol | ''): void {
    this.rol.set(rol);
    void this.recargar();
  }

  protected elegirEstado(estado: Estado): void {
    this.estado.set(estado);
    void this.recargar();
  }

  protected cargarMas(): void {
    if (this.cargando() || !this.siguiente()) return;
    void this.cargarPagina(this.siguiente());
  }

  protected identificacion(usuario: UsuarioDto): string {
    if (usuario.documento) return `${usuario.tipoDocumento ? this.nombreDocumento[usuario.tipoDocumento] : 'Doc.'} ${usuario.documento}`;
    return usuario.login ? `Usuario ${usuario.login}` : 'Sin documento';
  }

  protected alGuardar(): void {
    this.panel.set(null);
    void this.recargar();
  }

  /** Agrupada: guardar y el aviso de SignalR del mismo cambio hacen un solo pedido. */
  private readonly recargar = recargaAgrupada(async () => {
    this.siguiente.set(null);
    await this.cargarPagina(null);
  });

  /** Reemplaza solo esa fila, o la quita si ya no cumple el filtro. Alguien nuevo recarga la primera página si aún no se bajó más. */
  private async actualizarFila(id: string): Promise<void> {
    if (!this.usuarios().some(u => u.id === id)) {
      if (this.usuarios().length <= TAMANO_PAGINA) void this.recargar();
      return;
    }
    const actualizado = await this.datos.obtener(id).catch(() => null);
    if (actualizado && this.coincide(actualizado)) {
      this.usuarios.update(lista => lista.map(u => u.id === id ? actualizado : u));
      return;
    }
    this.usuarios.update(lista => lista.filter(u => u.id !== id));
    this.total.update(total => total === null ? null : Math.max(0, total - 1));
  }

  private coincide(usuario: UsuarioDto): boolean {
    const estado = this.estado();
    if (estado !== 'Todos' && usuario.activo !== (estado === 'Activos')) return false;
    const rol = this.rol();
    if (rol) return usuario.roles.includes(rol);
    return usuario.roles.some(r => r !== 'Atleta');
  }

  private async cargarPagina(cursor: string | null): Promise<void> {
    this.cargando.set(true);
    try {
      const pagina = await this.datos.listar({
        tamano: TAMANO_PAGINA, cursor, conTotal: !cursor, buscar: this.busqueda().trim(), rol: this.rol(), estado: this.estado(),
        soloPersonal: true
      });
      this.usuarios.update(lista => cursor ? [...lista, ...pagina.items] : pagina.items);
      this.siguiente.set(pagina.siguiente);
      if (!cursor) this.total.set(pagina.total);
    } catch (error) {
      this.avisos.error(error);
    } finally {
      this.cargando.set(false);
    }
  }
}
