// Fechas y horas. La API trabaja en hora de Perú: fechas "2026-12-14" y horas "18:30:00".

export const ZONA_PERU = 'America/Lima';
export const DIAS = ['Domingo', 'Lunes', 'Martes', 'Miércoles', 'Jueves', 'Viernes', 'Sábado'];
export const DIAS_CORTOS = ['Dom', 'Lun', 'Mar', 'Mié', 'Jue', 'Vie', 'Sáb'];
export const MESES = ['enero', 'febrero', 'marzo', 'abril', 'mayo', 'junio', 'julio', 'agosto', 'septiembre', 'octubre', 'noviembre', 'diciembre'];
export const MESES_CORTOS = ['ene', 'feb', 'mar', 'abr', 'may', 'jun', 'jul', 'ago', 'sep', 'oct', 'nov', 'dic'];

const formatoFechaPeru = new Intl.DateTimeFormat('en-CA', { timeZone: ZONA_PERU, year: 'numeric', month: '2-digit', day: '2-digit' });
const formatoHoraPeru = new Intl.DateTimeFormat('en-GB', { timeZone: ZONA_PERU, hour: '2-digit', minute: '2-digit', second: '2-digit', hour12: false });

/** Fecha de hoy en Perú, "2026-12-14", sin importar la zona del equipo. */
export function hoyPeru(momento = new Date()): string {
  return formatoFechaPeru.format(momento);
}

/** Hora actual en Perú, "18:30:05". */
export function horaPeru(momento = new Date()): string {
  return formatoHoraPeru.format(momento);
}

/** "2026-12-14" a Date a mediodía local, para calcular el día de la semana sin saltos por zona horaria. */
export function aFecha(fecha: string): Date {
  return new Date(fecha + 'T12:00:00');
}

export function aTextoFecha(fecha: Date): string {
  const relleno = (n: number) => String(n).padStart(2, '0');
  return `${fecha.getFullYear()}-${relleno(fecha.getMonth() + 1)}-${relleno(fecha.getDate())}`;
}

export function sumarDias(fecha: string, dias: number): string {
  const resultado = aFecha(fecha);
  resultado.setDate(resultado.getDate() + dias);
  return aTextoFecha(resultado);
}

/** Lunes de la semana de esa fecha. */
export function lunesDe(fecha: string): string {
  const dia = aFecha(fecha).getDay();
  return sumarDias(fecha, -((dia + 6) % 7));
}

/** "18:30:00" → "18:30". */
export function horaCorta(hora: string | null | undefined): string {
  return (hora ?? '').slice(0, 5);
}

export function aMinutos(hora: string): number {
  return Number(hora.slice(0, 2)) * 60 + Number(hora.slice(3, 5));
}

export function deMinutos(minutos: number): string {
  const relleno = (n: number) => String(n).padStart(2, '0');
  return `${relleno(Math.floor(minutos / 60))}:${relleno(minutos % 60)}`;
}

/** "Lunes, 14 de diciembre de 2026". */
export function fechaLarga(fecha: string): string {
  const f = aFecha(fecha);
  return `${DIAS[f.getDay()]}, ${f.getDate()} de ${MESES[f.getMonth()]} de ${f.getFullYear()}`;
}

/** "Lun 14 dic". */
export function fechaCorta(fecha: string): string {
  const f = aFecha(fecha);
  return `${DIAS_CORTOS[f.getDay()]} ${f.getDate()} ${MESES_CORTOS[f.getMonth()]}`;
}

/** "12 mar 2026": con el año, para fechas que pueden ser de otros años. */
export function fechaConAnio(fecha: string): string {
  const f = aFecha(fecha);
  return `${f.getDate()} ${MESES_CORTOS[f.getMonth()]} ${f.getFullYear()}`;
}

/** Cuánto pasó desde una fecha hasta hoy: "12 días", "5 meses", "1 año y 3 meses". */
export function tiempoDesde(fecha: string, hoy = hoyPeru()): string {
  const desde = aFecha(fecha), hasta = aFecha(hoy);
  let meses = (hasta.getFullYear() - desde.getFullYear()) * 12 + hasta.getMonth() - desde.getMonth();
  if (hasta.getDate() < desde.getDate()) meses--;
  if (meses < 1) {
    const dias = Math.max(0, Math.round((hasta.getTime() - desde.getTime()) / 86_400_000));
    return dias === 1 ? '1 día' : `${dias} días`;
  }
  const anios = Math.floor(meses / 12), resto = meses % 12;
  const textoMeses = resto === 1 ? '1 mes' : `${resto} meses`;
  if (!anios) return textoMeses;
  const textoAnios = anios === 1 ? '1 año' : `${anios} años`;
  return resto ? `${textoAnios} y ${textoMeses}` : textoAnios;
}

/** "Hoy", "Mañana" o "Lun 14 dic". */
export function cuando(fecha: string, hoy = hoyPeru()): string {
  if (fecha === hoy) return 'Hoy';
  if (fecha === sumarDias(hoy, 1)) return 'Mañana';
  return fechaCorta(fecha);
}

/** "14 – 20 de diciembre" o "28 dic – 3 ene". */
export function rangoSemana(desde: string, hasta: string): string {
  const a = aFecha(desde), b = aFecha(hasta);
  if (a.getMonth() === b.getMonth()) return `${a.getDate()} – ${b.getDate()} de ${MESES[b.getMonth()]}`;
  return `${a.getDate()} ${MESES_CORTOS[a.getMonth()]} – ${b.getDate()} ${MESES_CORTOS[b.getMonth()]}`;
}

/** Minutos que faltan como texto: "25 min" o "1 h 05". */
export function duracionTexto(minutos: number): string {
  if (minutos < 60) return `${minutos} min`;
  return `${Math.floor(minutos / 60)} h ${String(minutos % 60).padStart(2, '0')}`;
}

/**
 * Un momento con zona de Perú ("2026-12-23T09:15:00-05:00") contado desde ahora: "Hace 12 min", "Hoy, 09:15",
 * "Ayer, 21:40" o "Lun 14 dic, 09:15".
 */
export function momentoRelativo(momento: string, ahora = new Date()): string {
  const minutos = Math.floor((ahora.getTime() - Date.parse(momento)) / 60_000);
  if (minutos < 1) return 'Hace un momento';
  if (minutos < 60) return `Hace ${minutos} min`;
  const fecha = momento.slice(0, 10), hora = momento.slice(11, 16), hoy = hoyPeru(ahora);
  if (fecha === hoy) return `Hoy, ${hora}`;
  if (fecha === sumarDias(hoy, -1)) return `Ayer, ${hora}`;
  return `${fechaCorta(fecha)}, ${hora}`;
}
