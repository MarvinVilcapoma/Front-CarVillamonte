import { Injectable, inject } from '@angular/core';
import { Api, Filtros } from '../api/api';
import { ClasesDeCoachDto, CrearUsuarioRequest, DestinoClases, EditarUsuarioRequest, PaginaDto, Rol, UsuarioDto } from '../modelos/tipos';

/** Gestor de usuarios: solo el administrador. Crea cuentas, decide los roles y activa o desactiva. */
@Injectable({ providedIn: 'root' })
export class UsuariosDatos {
  private readonly api = inject(Api);

  listar(filtros: Filtros) {
    return this.api.get<PaginaDto<UsuarioDto>>('/api/usuarios', filtros);
  }

  obtener(id: string) {
    return this.api.get<UsuarioDto>(`/api/usuarios/${id}`);
  }

  crear(datos: CrearUsuarioRequest) {
    return this.api.post<UsuarioDto>('/api/usuarios', datos);
  }

  /** Reemplaza todos los datos: se envían también los que no cambian. */
  editar(id: string, datos: EditarUsuarioRequest) {
    return this.api.put<UsuarioDto>(`/api/usuarios/${id}`, datos);
  }

  /** Reemplaza la lista completa de roles. Si deja de ser coach con clases futuras, destino dice qué pasa con ellas. */
  cambiarRoles(id: string, roles: Rol[], destino: DestinoClases = {}) {
    return this.api.put<UsuarioDto>(`/api/usuarios/${id}/roles`, { roles }, { ...destino });
  }

  cambiarEstado(id: string, activo: boolean, destino: DestinoClases = {}) {
    return this.api.put<void>(`/api/usuarios/${id}/estado`, { activo }, { ...destino });
  }

  /** Sus clases que aún no empiezan, para decidir qué pasa con ellas antes de que deje de ser coach. */
  clasesFuturas(id: string) {
    return this.api.get<ClasesDeCoachDto>(`/api/profesores/${id}/clases-futuras`);
  }

  /** Cierra sus sesiones abiertas. */
  cambiarClave(id: string, clave: string) {
    return this.api.put<void>(`/api/usuarios/${id}/clave`, { clave });
  }
}
