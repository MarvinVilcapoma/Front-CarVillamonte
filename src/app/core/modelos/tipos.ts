// Tipos de la API. Son los de docs/endpoints.md (sección "Tipos"); si la API cambia, cámbialos allá y acá.

export type Rol = 'Atleta' | 'Staff' | 'Admin' | 'Pantalla' | 'Profesor';
export type TipoDocumento = 'Dni' | 'CarneExtranjeria' | 'Pasaporte';
export type TipoPlan = 'Regular' | 'FinDeSemana';
export type FaseTurno = 'Programado' | 'EnCurso' | 'Finalizado';
export type EstadoMembresia = 'PorIniciar' | 'Vigente' | 'Vencida' | 'Congelada';
export type EstadoTurnoAtleta =
  | 'Disponible' | 'Reservado' | 'Lleno' | 'Cerrado' | 'SinPlan' | 'FueraDeVigencia' | 'SinClases' | 'PlanCongelado';
export type OrigenReserva = 'Atleta' | 'Recepcion' | 'ReservaDeRecepcion';
export type SituacionReserva = 'Pendiente' | 'Asistio' | 'Falto' | 'Cancelada';
export type DiaSemana = 'Monday' | 'Tuesday' | 'Wednesday' | 'Thursday' | 'Friday' | 'Saturday' | 'Sunday';
export type FiltroEstado = 'Activos' | 'Inactivos' | 'Todos';
export type FiltroCuenta = 'Todos' | 'Pendientes' | 'ConCuenta';

// Acceso
export interface UsuarioSesionDto {
  id: string; nombre: string; iniciales: string; roles: Rol[];
}
/** El token no vence: sirve hasta cerrar esa sesión, cerrar todas o cambiar la contraseña. */
export interface SesionDto { token: string; usuario: UsuarioSesionDto; }
/** Una de "Tus sesiones abiertas". inicio y ultimoUso, con zona: "2026-12-23T09:15:00-05:00". */
export interface SesionAbiertaDto {
  id: string; dispositivo: string; ultimaIp: string | null; inicio: string; ultimoUso: string; esEsta: boolean;
}
export interface CrearCuentaRequest {
  documento: string; tipoDocumento?: TipoDocumento | null; nombreCompleto: string; correo: string; celular: string | null; clave: string;
}
export interface CodigoEnviadoDto { correo: string; vence: string; reenviarDesde: string; }
export interface MiCuentaDto {
  tipoDocumento: TipoDocumento | null; documento: string | null; login: string | null; nombre: string;
  celular: string | null; correo: string | null; correoConfirmado: boolean; codigo: CodigoEnviadoDto | null;
}

// Turnos y calendario
export interface ConfiguracionTurnosDto {
  duracionMinutos: number; primerIngreso: string; ultimoIngreso: string; intervalosIngreso: number[]; cupoMaximo: number;
}
export interface TurnoDto {
  id: string; fecha: string; horaInicio: string; horaFin: string; profesorId: string | null; profesor: string | null;
  cupo: number; reservados: number; libres: number; asistieron: number; fase: FaseTurno; descripcion: string | null;
}
/**
 * Lo que la API dice sobre cancelar: si se puede al consultar y hasta cuándo (yyyy-MM-ddTHH:mm:ss, hora de Perú),
 * para que la pantalla apague el botón sola a esa hora (Reloj.sigueCancelable).
 */
export interface Cancelable { puedeCancelar: boolean; cancelableHasta: string | null; }
/** asistio y puedeCancelar solo importan cuando tiene reserva: la API aplica la regla de cancelación (asistencia, inicio y plazo). */
export interface TurnoCalendarioDto extends Cancelable {
  turno: TurnoDto; estado: EstadoTurnoAtleta | null; miReservaId: string | null; asistio: boolean;
}
export interface DiaCalendarioDto {
  fecha: string; feriado: string | null; cerrado: boolean; cierraA: string | null; planRequerido: TipoPlan; turnos: TurnoCalendarioDto[];
}
export interface SemanaDto { desde: string; hasta: string; ahora: string; dias: DiaCalendarioDto[]; }
export interface HorarioSugeridoDto { turno: TurnoDto; motivo: 'Habitual' | 'Proximo'; }
export interface ReservaDto extends Cancelable {
  id: string; turnoId: string; fecha: string; horaInicio: string; horaFin: string;
  profesor: string | null; fase: FaseTurno; asistio: boolean; activa: boolean; descripcion: string | null;
}
export interface GenerarTurnosRequest {
  semanaDe: string; dias: DiaSemana[]; semanas: number; desde: string; hasta: string; cadaMinutos: number;
  profesorId: string | null; cupo: number; reemplazar: boolean; confirmarCancelaciones: boolean; descripcion: string | null;
}
export interface GuardarTurnoRequest { fecha?: string; horaInicio: string; profesorId: string | null; cupo: number; descripcion: string | null; }

/** Largo máximo de la descripción de un turno (ReglasTurno.LargoDescripcion en la API). */
export const LARGO_DESCRIPCION_TURNO = 200;
export interface DiaSinClasesDto { fecha: string; turnosDesactivados: number; reservasCanceladas: number; }
export interface ResultadoGeneracionDto {
  creados: number; actualizados: number; desactivados: number; reservasCanceladas: number; fechasOmitidas: string[];
}

// Atletas y planes
export interface PaginaDto<T> { items: T[]; siguiente: string | null; total: number | null; }
export interface PausaDto { desde: string; hasta: string | null; }
export interface MembresiaDto {
  id: string; planId: string; tipo: TipoPlan; nombrePlan: string; precio: number; fechaInicio: string; fechaFin: string;
  clasesTotales: number; usadas: number; reservadas: number; disponibles: number;
  estado: EstadoMembresia; diasRestantes: number; pausa: PausaDto | null;
  /** false = recepción la quitó (solo llega así al pedir estado Inactivos o Todos). asignadaEn: cuándo se vendió. */
  activa: boolean; asignadaEn: string | null;
  /** Clases sumadas con "+1 clase extra" (ya van en clasesTotales). */
  clasesExtra: number;
}
/** pausa: sin enviar = no se toca; null = se quita; con hasta null = pausa abierta. */
export interface EditarMembresiaRequest { planId: string; fechaInicio: string; pausa?: PausaDto | null; }
export interface AtletaDto {
  id: string; tipoDocumento: TipoDocumento; documento: string; nombre: string; nombreConsultado: boolean; iniciales: string;
  tieneCuenta: boolean; habilitadoEn: string; planRegular: MembresiaDto | null; planFinDeSemana: MembresiaDto | null; siguientes: MembresiaDto[]; activo: boolean;
  /** false = no puede crear ni recuperar su contraseña solo: se la pone recepción. */
  correoConfirmado: boolean;
}
export interface ResumenAtletasDto { total: number; conCuenta: number; pendientes: number; }
/** Una reserva vista desde recepción. plan: null = recepción lo agregó sin saldo. */
export interface ReservaDeAtletaDto {
  id: string; turnoId: string; fecha: string; horaInicio: string; horaFin: string; profesor: string | null; plan: string | null;
  situacion: SituacionReserva; origen: OrigenReserva; reservadaEn: string; asistenciaEn: string | null; canceladaEn: string | null;
}
/** atletaId: ya es un atleta habilitado; se abre el que existe en vez de agregarlo otra vez. */
export interface ConsultaDocumentoDto {
  documento: string; tipoDocumento: TipoDocumento; encontrado: boolean; nombre: string | null; atletaId: string | null;
}
export interface HabilitarAtletaRequest {
  documento: string; tipoDocumento: TipoDocumento | null; nombreCompleto: string; planes: { planId: string; fechaInicio: string }[];
}
/** siguientes: los demás planes que aún cuentan (otro del mismo tipo que empieza al terminar el actual), por fecha de inicio. */
export interface MisPlanesDto { regular: MembresiaDto | null; finDeSemana: MembresiaDto | null; siguientes: MembresiaDto[]; }
export interface VigenciaDto { fechaInicio: string; fechaFin: string; }
export interface PlanDto {
  id: string; nombre: string; tipo: TipoPlan; clases: number; semanas: number; precio: number;
  precioPorClase: number; atletasConPlan: number; activo: boolean;
}
export interface GuardarPlanRequest { nombre: string; tipo: TipoPlan; clases: number; semanas: number; precio: number; }

// Check-in, dashboard y TV
export interface AtletaCheckInDto {
  reservaId: string; atletaId: string; nombre: string; iniciales: string; documento: string | null;
  asistio: boolean; sinSaldo: boolean; sinReserva: boolean; quitado: boolean;
}
export interface ListaCheckInDto { turno: TurnoDto; atletas: AtletaCheckInDto[]; }
export interface AsistenciaCambiadaDto { turnoId: string; atleta: AtletaCheckInDto; }
// Reportes por fechas
export interface OcupacionDiaDto {
  fecha: string; turnos: number; cupos: number; reservas: number; asistentes: number; faltas: number;
  porcentajeOcupacion: number; porcentajeAsistencia: number;
}
export interface AsistenciaAtletaDto {
  atletaId: string; nombre: string; documento: string | null; reservas: number; asistencias: number; faltas: number; porcentajeAsistencia: number;
}
/** yaRenovo: tiene otro plan activo del mismo tipo que vence después. */
export interface PlanPorVencerDto {
  atletaId: string; nombre: string; documento: string | null; celular: string | null; plan: MembresiaDto; yaRenovo: boolean;
}
export interface DashboardDto {
  fecha: string; turnos: number; finalizados: number; enCurso: number; reservas: number; cupos: number;
  asistentes: number; porcentajeAsistencia: number; porcentajeOcupacion: number; detalle: TurnoDto[];
}
export interface AtletaTvDto { nombre: string; iniciales: string; asistio: boolean; }
export interface TurnoTvDto {
  id: string; horaInicio: string; horaFin: string; profesor: string | null; cupo: number; reservados: number;
  presentes: number; fase: FaseTurno; atletas: AtletaTvDto[]; descripcion: string | null;
}
export interface TvDto {
  horaServidor: string; feriado: string | null; turnos: TurnoTvDto[]; asistentes: number; reservados: number;
  turnoMasLlenoId: string | null; frases: string[];
}

// Catálogos
export interface ProfesorDto {
  id: string; nombre: string; nombreConsultado: boolean; tipoDocumento: TipoDocumento | null; documento: string | null;
  tieneCuenta: boolean; activo: boolean;
}

// Usuarios (solo administrador)
export interface UsuarioDto {
  id: string; nombre: string; nombreConsultado: boolean; tipoDocumento: TipoDocumento | null; documento: string | null; login: string | null;
  celular: string | null; correo: string | null; correoConfirmado: boolean; roles: Rol[]; tieneCuenta: boolean; activo: boolean;
}
export interface EditarUsuarioRequest {
  nombre: string; documento: string | null; tipoDocumento: TipoDocumento | null; login: string | null;
  celular: string | null; correo: string | null;
}
export interface CrearUsuarioRequest extends EditarUsuarioRequest { roles: Rol[]; clave: string | null; }
// Configuración (solo administrador)
/** fecha: la de ese año (o la próxima vez que cae). cierraA: atiende solo hasta esa hora. esFeriado false: día de semana con horario especial. */
export interface FeriadoDto {
  id: string; fecha: string; nombre: string; cerrado: boolean; seRepite: boolean; activo: boolean; cierraA: string | null; esFeriado: boolean;
}
export interface GuardarFeriadoRequest {
  nombre: string; fecha: string; seRepite: boolean; cerrado: boolean; cierraA: string | null; esFeriado: boolean;
}
export interface FraseDto { id: string; texto: string; activa: boolean; }
/** Clases que un coach aún no dicta y quiénes podrían tomarlas (cruces = 0: libre en todos esos horarios). */
export interface ClasesDeCoachDto { clases: number; reservas: number; reemplazos: ReemplazoDto[]; }
export interface ReemplazoDto { profesorId: string; nombre: string; cruces: number; }
/** Qué hacer con esas clases al dejar de ser coach: trasladarlas a otro o cancelarlas. */
export interface DestinoClases { reasignarA?: string; cancelarClases?: boolean; }
