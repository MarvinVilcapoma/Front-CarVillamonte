import { Injectable, inject } from '@angular/core';
import { Api, Filtros } from '../api/api';
import {
  AtletaDto, ConsultaDocumentoDto, EditarMembresiaRequest, HabilitarAtletaRequest, MembresiaDto, PaginaDto, ReservaDeAtletaDto, ReservaDto, ResumenAtletasDto,
  SemanaDto, TipoPlan, VigenciaDto
} from '../modelos/tipos';

/** Atletas habilitados y sus membresías. */
@Injectable({ providedIn: 'root' })
export class AtletasDatos {
  private readonly api = inject(Api);

  listar(filtros: Filtros) {
    return this.api.get<PaginaDto<AtletaDto>>('/api/atletas', filtros);
  }

  obtener(id: string) {
    return this.api.get<AtletaDto>(`/api/atletas/${id}`);
  }

  resumen() {
    return this.api.get<ResumenAtletasDto>('/api/atletas/resumen');
  }

  consultarDocumento(documento: string) {
    return this.api.get<ConsultaDocumentoDto>(`/api/atletas/consulta-documento/${encodeURIComponent(documento)}`);
  }

  /** Devuelve el id del atleta. */
  habilitar(datos: HabilitarAtletaRequest) {
    return this.api.post<string>('/api/atletas', datos);
  }

  corregirNombre(id: string, nombreCompleto: string) {
    return this.api.put<AtletaDto>(`/api/atletas/${id}`, { nombreCompleto });
  }

  cambiarEstado(id: string, activo: boolean) {
    return this.api.put<void>(`/api/atletas/${id}/estado`, { activo });
  }

  /** De la más reciente a la más antigua. Con estado Todos llegan también las quitadas (activa: false). */
  membresias(id: string, filtros: Filtros = {}) {
    return this.api.get<MembresiaDto[]>(`/api/atletas/${id}/membresias`, filtros);
  }

  asignarPlan(id: string, planId: string, fechaInicio: string) {
    return this.api.post<MembresiaDto>(`/api/atletas/${id}/membresias`, { planId, fechaInicio });
  }

  vigencia(tipo: TipoPlan, semanas: number, inicio: string) {
    return this.api.get<VigenciaDto>('/api/membresias/vigencia', { tipo, semanas, inicio });
  }

  claseExtra(membresiaId: string) {
    return this.api.post<MembresiaDto>(`/api/membresias/${membresiaId}/clase-extra`);
  }

  quitarClaseExtra(membresiaId: string) {
    return this.api.put<MembresiaDto>(`/api/membresias/${membresiaId}/quitar-clase-extra`);
  }

  /** Corrige el plan o la fecha, y congela. Si cancelaría reservas responde 409 hasta confirmar. */
  editarMembresia(membresiaId: string, datos: EditarMembresiaRequest, confirmarCancelaciones: boolean) {
    return this.api.put<MembresiaDto>(`/api/membresias/${membresiaId}`, datos, { confirmarCancelaciones });
  }

  /** Quitar un plan asignado por error: solo si no tiene clases usadas ni reservadas. */
  quitarMembresia(membresiaId: string) {
    return this.api.put<void>(`/api/membresias/${membresiaId}/estado`, { activo: false });
  }

  /** La semana como la ve el atleta; puedeCancelar sigue la regla de recepción (sin plazo mínimo). */
  semana(id: string, fecha: string) {
    return this.api.get<SemanaDto>(`/api/atletas/${id}/semana`, { fecha });
  }

  /** Próximas e historial, de la más reciente a la más antigua. */
  reservas(id: string, filtros: Filtros) {
    return this.api.get<PaginaDto<ReservaDeAtletaDto>>(`/api/atletas/${id}/reservas`, filtros);
  }

  reservarPor(id: string, turnoId: string) {
    return this.api.post<ReservaDto>(`/api/atletas/${id}/reservas`, { turnoId });
  }

  cancelarPor(id: string, reservaId: string) {
    return this.api.put<void>(`/api/atletas/${id}/reservas/${reservaId}/desactivar`);
  }
}
