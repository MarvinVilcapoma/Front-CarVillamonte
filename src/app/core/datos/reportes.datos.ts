import { Injectable, inject } from '@angular/core';
import { Api, Filtros } from '../api/api';
import { AsistenciaAtletaDto, OcupacionDiaDto, PaginaDto, PlanPorVencerDto } from '../modelos/tipos';

/** El tamaño de página más grande que acepta la API. */
const TAMANO_MAXIMO = 100;

/** Reportes por rango de fechas (staff): ocupación por día, asistencia por atleta, planes por vencer y Excel. */
@Injectable({ providedIn: 'root' })
export class ReportesDatos {
  private readonly api = inject(Api);

  /** Todos los días del rango, del más reciente al más antiguo (como mucho unos 6 meses: dos páginas). */
  async ocupacion(desde: string, hasta: string): Promise<OcupacionDiaDto[]> {
    const dias: OcupacionDiaDto[] = [];
    let cursor: string | null = null;
    do {
      const pagina: PaginaDto<OcupacionDiaDto> = await this.api.get('/api/reportes/ocupacion', { desde, hasta, tamano: TAMANO_MAXIMO, cursor });
      dias.push(...pagina.items);
      cursor = pagina.siguiente;
    } while (cursor);
    return dias;
  }

  asistencia(filtros: Filtros) {
    return this.api.get<PaginaDto<AsistenciaAtletaDto>>('/api/reportes/asistencia', filtros);
  }

  planesPorVencer(filtros: Filtros) {
    return this.api.get<PaginaDto<PlanPorVencerDto>>('/api/reportes/planes-por-vencer', filtros);
  }

  excelClases(desde: string, hasta: string) {
    return this.api.descargar('/api/reportes/clases/excel', { desde, hasta }, `clases-${desde}-al-${hasta}.xlsx`);
  }

  excelAtleta(atletaId: string, desde: string, hasta: string) {
    return this.api.descargar(`/api/reportes/atletas/${atletaId}/excel`, { desde, hasta }, `atleta-${desde}-al-${hasta}.xlsx`);
  }
}
