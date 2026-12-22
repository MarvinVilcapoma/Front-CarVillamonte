import { HttpClient, HttpParams } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { firstValueFrom } from 'rxjs';
import { environment } from '../../../environments/environment';

/** Valores de un filtro: los vacíos no se envían, y una lista se repite en la URL (?hojas=A&hojas=B). */
export type Filtros = Record<string, string | number | boolean | null | undefined | string[]>;

/** Llamadas a la API. Devuelve promesas para usarlas con async/await junto a las señales. */
@Injectable({ providedIn: 'root' })
export class Api {
  private readonly http = inject(HttpClient);

  get<T>(ruta: string, filtros?: Filtros): Promise<T> {
    return firstValueFrom(this.http.get<T>(this.url(ruta), { params: aParametros(filtros) }));
  }

  post<T>(ruta: string, cuerpo: unknown = {}, filtros?: Filtros): Promise<T> {
    return firstValueFrom(this.http.post<T>(this.url(ruta), cuerpo, { params: aParametros(filtros) }));
  }

  put<T>(ruta: string, cuerpo: unknown = {}, filtros?: Filtros): Promise<T> {
    return firstValueFrom(this.http.put<T>(this.url(ruta), cuerpo, { params: aParametros(filtros) }));
  }

  /** Descarga un archivo (Excel) con el nombre que manda la API. */
  async descargar(ruta: string, filtros: Filtros, nombrePorDefecto: string): Promise<void> {
    const respuesta = await firstValueFrom(
      this.http.get(this.url(ruta), { params: aParametros(filtros), observe: 'response', responseType: 'blob' })
    );
    const nombre = nombreDeArchivo(respuesta.headers.get('Content-Disposition')) ?? nombrePorDefecto;
    guardarArchivo(respuesta.body!, nombre);
  }

  private url(ruta: string): string {
    return environment.urlApi + ruta;
  }
}

function aParametros(filtros?: Filtros): HttpParams {
  let parametros = new HttpParams();
  for (const [clave, valor] of Object.entries(filtros ?? {})) {
    if (valor === null || valor === undefined || valor === '') continue;
    const valores = Array.isArray(valor) ? valor : [valor];
    for (const uno of valores) parametros = parametros.append(clave, String(uno));
  }
  return parametros;
}

function nombreDeArchivo(cabecera: string | null): string | null {
  const nombre = cabecera?.match(/filename\*=UTF-8''([^;]+)/)?.[1];
  return nombre ? decodeURIComponent(nombre) : null;
}

function guardarArchivo(contenido: Blob, nombre: string): void {
  const enlace = Object.assign(document.createElement('a'), { href: URL.createObjectURL(contenido), download: nombre });
  enlace.click();
  URL.revokeObjectURL(enlace.href);
}
