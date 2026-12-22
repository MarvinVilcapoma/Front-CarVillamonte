import { Component, computed, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { ConfiguracionDatos, EstadoLista, TAMANO_PAGINA } from '../../../core/datos/configuracion.datos';
import { FraseDto } from '../../../core/modelos/tipos';
import { Avisos } from '../../../core/ui/avisos';
import { Confirmaciones } from '../../../core/ui/confirmaciones';
import { Envio } from '../../../core/ui/envio';
import { plural } from '../../../core/utiles/textos';
import { FinDeLista } from '../../../compartido/fin-de-lista/fin-de-lista';

const LARGO_MAXIMO = 200;

/** Frases que rotan en el televisor. Se agregan, se corrigen en la misma fila y se desactivan; el TV cambia al instante. */
@Component({
  selector: 'app-frases',
  imports: [FormsModule, FinDeLista],
  templateUrl: './frases.html',
  styleUrl: './configuracion.scss'
})
export class Frases {
  private readonly datos = inject(ConfiguracionDatos);
  private readonly avisos = inject(Avisos);
  private readonly confirmaciones = inject(Confirmaciones);

  protected readonly largoMaximo = LARGO_MAXIMO;
  protected readonly estado = signal<EstadoLista>('Activos');
  protected readonly frases = signal<FraseDto[]>([]);
  protected readonly cargando = signal(true);
  private readonly mostradas = signal(TAMANO_PAGINA);
  protected readonly visibles = computed(() => this.frases().slice(0, this.mostradas()));
  protected readonly hayMas = computed(() => this.frases().length > this.mostradas());
  protected readonly envio = new Envio();
  protected readonly nueva = signal('');
  /** La frase que se está corrigiendo y su texto escrito. */
  protected readonly editando = signal<string | null>(null);
  protected textoEditado = '';
  protected readonly resumen = computed(() => this.estado() === 'Activos'
    ? plural(this.frases().length, 'frase rota en el televisor', 'frases rotan en el televisor')
    : plural(this.frases().length, 'frase desactivada', 'frases desactivadas'));

  constructor() {
    void this.cargar();
  }

  protected elegirEstado(estado: EstadoLista): void {
    this.estado.set(estado);
    this.editando.set(null);
    void this.cargar();
  }

  protected async agregar(): Promise<void> {
    const texto = this.nueva().trim();
    if (texto.length < 3) return this.envio.mostrarError('Escribe la frase.');
    const creada = await this.envio.ejecutar(() => this.datos.crearFrase(texto));
    if (!creada) return;
    this.nueva.set('');
    this.avisos.exito('Frase agregada · ya sale en el televisor');
    if (this.estado() === 'Activos') this.frases.update(lista => [...lista, creada]);
  }

  protected mostrarMas(): void {
    this.mostradas.update(cantidad => cantidad + TAMANO_PAGINA);
  }

  protected editar(frase: FraseDto): void {
    this.textoEditado = frase.texto;
    this.editando.set(frase.id);
  }

  protected async guardar(frase: FraseDto): Promise<void> {
    const texto = this.textoEditado.trim();
    if (texto === frase.texto) return this.editando.set(null);
    if (texto.length < 3) return this.envio.mostrarError('Escribe la frase.');
    const guardada = await this.envio.ejecutar(() => this.datos.editarFrase(frase.id, texto));
    if (!guardada) return;
    this.editando.set(null);
    this.frases.update(lista => lista.map(f => f.id === frase.id ? guardada : f));
    this.avisos.exito('Frase corregida');
  }

  protected async cambiarEstado(frase: FraseDto): Promise<void> {
    if (frase.activa && this.frases().length === 1 && !await this.confirmaciones.preguntar('Desactivar la última frase',
      'Sin frases, el televisor muestra una de respaldo: “Cada repetición cuenta. Hoy también.”', { aceptar: 'Sí, desactivar', peligro: true })) return;
    const hecho = await this.envio.ejecutar(async () => { await this.datos.cambiarEstadoFrase(frase.id, !frase.activa); return true; });
    if (!hecho) return;
    this.frases.update(lista => lista.filter(f => f.id !== frase.id));
    this.avisos.exito(frase.activa ? 'Frase desactivada' : 'Frase activada · vuelve al televisor');
  }

  private async cargar(): Promise<void> {
    this.cargando.set(true);
    this.mostradas.set(TAMANO_PAGINA);
    try {
      this.frases.set(await this.datos.frases(this.estado()));
    } catch (error) {
      this.avisos.error(error);
    } finally {
      this.cargando.set(false);
    }
  }
}
