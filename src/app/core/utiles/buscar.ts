/** Texto sin tildes y en minúsculas, para buscar como la API ("lucia" encuentra "Lucía"). */
export function normalizar(texto: string): string {
  return texto.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase();
}

export function coincide(buscado: string, ...textos: (string | null | undefined)[]): boolean {
  const aguja = normalizar(buscado.trim());
  return !aguja || textos.some(texto => texto && normalizar(texto).includes(aguja));
}
