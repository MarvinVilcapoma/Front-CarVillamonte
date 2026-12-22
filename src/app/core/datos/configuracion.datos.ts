import { Injectable, inject } from '@angular/core';
import { Api } from '../api/api';
import { FeriadoDto, FraseDto, GuardarFeriadoRequest } from '../modelos/tipos';

export type EstadoLista = 'Activos' | 'Inactivos';

/** Filas que se muestran de una vez; al bajar hasta el final aparecen las siguientes. */
export const TAMANO_PAGINA = 15;

/** Configuración del local (solo el administrador): feriados y horarios especiales, y las frases del televisor. */
@Injectable({ providedIn: 'root' })
export class ConfiguracionDatos {
  private readonly api = inject(Api);

  feriados(anio: number, estado: EstadoLista) {
    return this.api.get<FeriadoDto[]>('/api/feriados', { anio, estado });
  }

  /** Si con este cambio el día queda cerrado y tiene reservas, la API responde 409 hasta confirmar. */
  crearFeriado(datos: GuardarFeriadoRequest, confirmarCancelaciones: boolean) {
    return this.api.post<FeriadoDto>('/api/feriados', datos, { confirmarCancelaciones });
  }

  /** La fecha y si se repite no cambian: para eso se desactiva y se crea otro. */
  editarFeriado(id: string, datos: Omit<GuardarFeriadoRequest, 'fecha' | 'seRepite'>, confirmarCancelaciones: boolean) {
    return this.api.put<FeriadoDto>(`/api/feriados/${id}`, datos, { confirmarCancelaciones });
  }

  cambiarEstadoFeriado(id: string, activo: boolean, confirmarCancelaciones: boolean) {
    return this.api.put<void>(`/api/feriados/${id}/estado`, { activo }, { confirmarCancelaciones });
  }

  frases(estado: EstadoLista) {
    return this.api.get<FraseDto[]>('/api/frases', { estado });
  }

  crearFrase(texto: string) {
    return this.api.post<FraseDto>('/api/frases', { texto });
  }

  editarFrase(id: string, texto: string) {
    return this.api.put<FraseDto>(`/api/frases/${id}`, { texto });
  }

  cambiarEstadoFrase(id: string, activo: boolean) {
    return this.api.put<void>(`/api/frases/${id}/estado`, { activo });
  }
}
