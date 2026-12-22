import { EstadoTurnoAtleta, PlanesNecesarios, TurnoCalendarioDto } from './tipos-calendario';
import { plural } from '../../../core/utiles/textos';

/** Cómo se ve un turno del calendario según su estado para el atleta. */
export interface VistaTurno {
  etiquetaBoton: string;
  claseBoton: 'oro' | 'linea-oro' | 'apagado';
  habilitado: boolean;
  textoCupos: string;
  textoCorto: string;
  colorCupos: string;
  reservado: boolean;
  lleno: boolean;
  pasado: boolean;
  porcentaje: number;
}

const BOTON_POR_ESTADO: Record<EstadoTurnoAtleta, string> = {
  Disponible: 'Reservar', Reservado: 'Reservado', Lleno: 'Lleno', Cerrado: 'Cerrada',
  SinPlan: 'Sin plan', FueraDeVigencia: 'Fuera de plan', SinClases: 'Sin clases', PlanCongelado: 'Congelado'
};

/** sePuedeCancelar: lo que dice la API, ya contrastado con la hora actual (Reloj.sigueCancelable). */
export function vistaDeTurno(item: TurnoCalendarioDto, plan: PlanesNecesarios, sePuedeCancelar: boolean): VistaTurno {
  const { turno, estado } = item;
  const reservado = estado === 'Reservado';
  const cancelable = reservado && sePuedeCancelar;
  const pasado = turno.fase !== 'Programado';
  const lleno = !reservado && turno.libres === 0;
  return {
    etiquetaBoton: etiquetaBoton(item, cancelable),
    claseBoton: estado === 'Disponible' ? 'oro' : cancelable ? 'linea-oro' : 'apagado',
    habilitado: estado === 'Disponible' || cancelable,
    reservado,
    lleno,
    pasado,
    textoCupos: textoLargo(item, plan, pasado, lleno),
    textoCorto: reservado ? '✓' : pasado ? plural(turno.reservados, 'atleta') : lleno ? 'Sin cupos' : `${turno.libres} libre${turno.libres === 1 ? '' : 's'}`,
    colorCupos: reservado ? 'var(--oro)' : lleno || pasado ? '#6b6b6b' : turno.libres <= 3 ? 'var(--oro)' : '#9a9a9a',
    porcentaje: Math.min(100, Math.round((turno.reservados / turno.cupo) * 100))
  };
}

/** Con reserva, "Cancelar" solo mientras la API lo permita; si no, dice cómo quedó. */
function etiquetaBoton(item: TurnoCalendarioDto, cancelable: boolean): string {
  const { estado, turno: { fase } } = item;
  if (estado === 'Reservado') return item.asistio ? 'Asistió' : cancelable ? 'Cancelar' : 'Reservado';
  if (!estado) return fase === 'EnCurso' ? 'En curso' : fase === 'Finalizado' ? 'Cerrada' : 'Ver';
  if (estado === 'Cerrado' && fase === 'EnCurso') return 'En curso';
  return BOTON_POR_ESTADO[estado];
}

function textoLargo(item: TurnoCalendarioDto, plan: PlanesNecesarios, pasado: boolean, lleno: boolean): string {
  const { turno, estado } = item;
  if (estado === 'Reservado') return item.asistio ? 'Asistió ✓' : 'Reservado ✓';
  if (pasado) return `${turno.fase === 'EnCurso' ? 'En curso' : 'Finalizado'} · ${plural(turno.reservados, 'atleta')}`;
  if (estado === 'SinPlan') return plan.finDeSemana ? 'Requiere plan fin de semana' : 'Sin plan activo';
  if (estado === 'FueraDeVigencia') return 'Fuera de vigencia';
  if (estado === 'SinClases') return 'Plan sin clases';
  if (estado === 'PlanCongelado') return 'Plan congelado';
  if (lleno) return 'Sin cupos';
  return turno.libres === 1 ? '1 cupo libre' : `${turno.libres} cupos libres`;
}
