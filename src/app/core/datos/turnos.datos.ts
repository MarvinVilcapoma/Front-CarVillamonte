import { Injectable, inject } from '@angular/core';
import { Api, Filtros } from '../api/api';
import {
  AtletaCheckInDto, ConfiguracionTurnosDto, DashboardDto, DiaSinClasesDto, GenerarTurnosRequest, GuardarTurnoRequest,
  ListaCheckInDto, ResultadoGeneracionDto, TurnoDto
} from '../modelos/tipos';

/** Turnos, check-in y dashboard: las pantallas de recepción. */
@Injectable({ providedIn: 'root' })
export class TurnosDatos {
  private readonly api = inject(Api);

  delDia(fecha: string, filtros: Filtros = {}) {
    return this.api.get<TurnoDto[]>('/api/turnos', { fecha, ...filtros });
  }

  configuracion() {
    return this.api.get<ConfiguracionTurnosDto>('/api/turnos/configuracion');
  }

  crear(datos: GuardarTurnoRequest) {
    return this.api.post<TurnoDto>('/api/turnos', datos);
  }

  editar(id: string, datos: GuardarTurnoRequest) {
    return this.api.put<TurnoDto>(`/api/turnos/${id}`, datos);
  }

  desactivar(id: string, confirmarCancelaciones: boolean) {
    return this.api.put<void>(`/api/turnos/${id}/estado`, { activo: false }, { confirmarCancelaciones });
  }

  dejarDiaSinClases(fecha: string, confirmarCancelaciones: boolean) {
    return this.api.put<DiaSinClasesDto>(`/api/turnos/dia/${fecha}/desactivar`, {}, { confirmarCancelaciones });
  }

  generar(datos: GenerarTurnosRequest) {
    return this.api.post<ResultadoGeneracionDto>('/api/turnos/generar', datos);
  }

  listaCheckIn(turnoId: string) {
    return this.api.get<ListaCheckInDto>(`/api/checkin/turnos/${turnoId}`);
  }

  marcarAsistencia(reservaId: string, asistio: boolean) {
    return this.api.put<AtletaCheckInDto>(`/api/checkin/reservas/${reservaId}`, { asistio });
  }

  asistieronTodos(turnoId: string) {
    return this.api.put<ListaCheckInDto>(`/api/checkin/turnos/${turnoId}/asistieron-todos`);
  }

  agregarSinReserva(turnoId: string, atletaId: string) {
    return this.api.post<AtletaCheckInDto>(`/api/checkin/turnos/${turnoId}/sin-reserva`, { atletaId });
  }

  dashboard() {
    return this.api.get<DashboardDto>('/api/dashboard/hoy');
  }
}
