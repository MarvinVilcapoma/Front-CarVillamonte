import { EstadoMembresia, FaseTurno, OrigenReserva, SituacionReserva, TipoDocumento, TipoPlan } from '../modelos/tipos';

export const NOMBRE_FASE: Record<FaseTurno, string> = { Programado: 'Programada', EnCurso: 'En curso', Finalizado: 'Finalizada' };
export const NOMBRE_TIPO_PLAN: Record<TipoPlan, string> = { Regular: 'Regular · Lun–Vie', FinDeSemana: 'Fin de semana' };
export const NOMBRE_ESTADO_MEMBRESIA: Record<EstadoMembresia, string> = {
  PorIniciar: 'Por iniciar', Vigente: 'Vigente', Vencida: 'Vencida', Congelada: 'Congelada'
};
export const NOMBRE_SITUACION: Record<SituacionReserva, string> = {
  Pendiente: 'Pendiente', Asistio: 'Asistió', Falto: 'No asistió', Cancelada: 'Cancelada'
};
export const NOMBRE_ORIGEN: Record<OrigenReserva, string> = {
  Atleta: 'Reservó el atleta', Recepcion: 'Agregado en recepción', ReservaDeRecepcion: 'Reservó recepción'
};
export const NOMBRE_DOCUMENTO: Record<TipoDocumento, string> = { Dni: 'DNI', CarneExtranjeria: 'Carné de extranjería', Pasaporte: 'Pasaporte' };

/** "S/ 150" o "S/ 17.50". */
export function soles(monto: number): string {
  const redondeado = Math.round(monto * 100) / 100;
  return 'S/ ' + (Number.isInteger(redondeado) ? redondeado : redondeado.toFixed(2));
}

export function plural(cantidad: number, singular: string, enPlural = singular + 's'): string {
  return `${cantidad} ${cantidad === 1 ? singular : enPlural}`;
}

/** "Coach Carlos Ayala" o "Circuito libre · sin profesor". */
export function lineaProfesor(profesor: string | null): string {
  return profesor ? `Coach ${profesor}` : 'Circuito libre · sin profesor';
}

/**
 * Nombre y primer apellido: "Carlos Mendoza Ríos" → "Carlos Mendoza"; "Ana María Torres Vega" → "Ana Torres".
 * Con cuatro palabras o más, las dos últimas son los apellidos.
 */
export function profesorCorto(profesor: string | null): string {
  if (!profesor) return 'Circuito';
  const partes = profesor.trim().split(/\s+/);
  if (partes.length <= 2) return partes.join(' ');
  return `${partes[0]} ${partes[partes.length >= 4 ? partes.length - 2 : 1]}`;
}

export type TamanoTexto = 'normal' | 'largo' | 'muy-largo';

/** Para achicar la letra de un nombre según su largo: hasta `normal` caracteres, normal; hasta `largo`, largo; más, muy largo. */
export function tamanoTexto(texto: string, normal: number, largo: number): TamanoTexto {
  if (texto.length <= normal) return 'normal';
  return texto.length <= largo ? 'largo' : 'muy-largo';
}

/** Solo dígitos, como máximo n. */
export function soloDigitos(texto: string, maximo: number): string {
  return texto.replace(/\D/g, '').slice(0, maximo);
}

/** Documento como lo acepta la API: letras y números en mayúsculas, sin espacios ni guiones. */
export function limpiarDocumento(texto: string): string {
  return texto.replace(/[^0-9a-zA-Z]/g, '').toUpperCase().slice(0, 20);
}
