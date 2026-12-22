import { Injectable, inject } from '@angular/core';
import { Api, Filtros } from '../api/api';
import { GuardarPlanRequest, PlanDto, ProfesorDto, TvDto } from '../modelos/tipos';

/** Planes, profesores y el respaldo REST del modo TV. */
@Injectable({ providedIn: 'root' })
export class CatalogosDatos {
  private readonly api = inject(Api);

  planes(filtros: Filtros = {}) {
    return this.api.get<PlanDto[]>('/api/planes', filtros);
  }

  crearPlan(datos: GuardarPlanRequest) {
    return this.api.post<PlanDto>('/api/planes', datos);
  }

  editarPlan(id: string, datos: GuardarPlanRequest) {
    return this.api.put<PlanDto>(`/api/planes/${id}`, datos);
  }

  cambiarEstadoPlan(id: string, activo: boolean) {
    return this.api.put<void>(`/api/planes/${id}/estado`, { activo });
  }

  profesores(filtros: Filtros = {}) {
    return this.api.get<ProfesorDto[]>('/api/profesores', filtros);
  }

  tv() {
    return this.api.get<TvDto>('/api/tv');
  }
}
