import { Injectable, inject } from '@angular/core';
import { Api, Filtros } from '../api/api';
import { HorarioSugeridoDto, MisPlanesDto, PaginaDto, ReservaDto, SemanaDto } from '../modelos/tipos';

/** Calendario del atleta y sus reservas. */
@Injectable({ providedIn: 'root' })
export class ReservasDatos {
  private readonly api = inject(Api);

  semana(fecha?: string) {
    return this.api.get<SemanaDto>('/api/calendario/semana', { fecha });
  }

  sugeridos(cantidad = 4) {
    return this.api.get<HorarioSugeridoDto[]>('/api/calendario/sugeridos', { cantidad });
  }

  reservar(turnoId: string) {
    return this.api.post<ReservaDto>('/api/mis-reservas', { turnoId });
  }

  cancelar(reservaId: string) {
    return this.api.put<void>(`/api/mis-reservas/${reservaId}/desactivar`);
  }

  proximas() {
    return this.api.get<ReservaDto[]>('/api/mis-reservas/proximas');
  }

  historial(filtros: Filtros) {
    return this.api.get<PaginaDto<ReservaDto>>('/api/mis-reservas/historial', filtros);
  }

  misPlanes() {
    return this.api.get<MisPlanesDto>('/api/mis-reservas/planes');
  }
}
