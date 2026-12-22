/**
 * Junta en un solo pedido las recargas que llegan seguidas y nunca corre dos a la vez.
 * Por ejemplo, al reservar: la pantalla recarga por su cuenta y enseguida llega el aviso de SignalR del mismo cambio.
 * Si se pide otra mientras una está en curso, corre una vez más al terminar, con los datos ya al día.
 */
export function recargaAgrupada(accion: () => Promise<unknown>, esperaMs = 150): () => Promise<void> {
  let temporizador: ReturnType<typeof setTimeout> | undefined;
  let enCurso = false;
  let otraVez = false;
  let esperando: (() => void)[] = [];

  const correr = async (): Promise<void> => {
    if (enCurso) {
      otraVez = true;
      return;
    }
    enCurso = true;
    const listos = esperando;
    esperando = [];
    try {
      await accion();
    } catch {
      // Cada acción muestra sus propios errores.
    } finally {
      enCurso = false;
      listos.forEach(resolver => resolver());
      if (otraVez) {
        otraVez = false;
        void correr();
      }
    }
  };

  return () => new Promise<void>(resolver => {
    esperando.push(resolver);
    clearTimeout(temporizador);
    temporizador = setTimeout(() => void correr(), esperaMs);
  });
}
