import { Injectable, signal } from '@angular/core';

const CONSULTA_COMPACTA = '(max-width: 900px)';
const CONSULTA_MENU_EN_PANEL = '(max-width: 1023px)';
const CONSULTA_LAPTOP = '(max-width: 1279px)';

/**
 * Tamaños de pantalla, igual que en Multitech:
 * - menuEnPanel (< 1024 px, tablet y celular): el menú lateral fijo se cambia por un panel que se abre con ☰.
 * - compacta (≤ 900 px, celular o tablet vertical): además, las tablas pasan a listas y aparece la barra inferior.
 * - laptop (< 1280 px): con el menú lateral fijo, este empieza contraído a íconos para dejar ancho al contenido.
 */
@Injectable({ providedIn: 'root' })
export class Pantalla {
  readonly compacta = this.escuchar(CONSULTA_COMPACTA);
  readonly menuEnPanel = this.escuchar(CONSULTA_MENU_EN_PANEL);
  readonly laptop = this.escuchar(CONSULTA_LAPTOP);
  /** La pone el marco mientras muestra la barra de navegación inferior, para que los avisos queden encima. */
  readonly barraInferior = signal(false);

  private escuchar(consulta: string) {
    const media = matchMedia(consulta);
    const valor = signal(media.matches);
    media.addEventListener('change', evento => valor.set(evento.matches));
    return valor.asReadonly();
  }
}
