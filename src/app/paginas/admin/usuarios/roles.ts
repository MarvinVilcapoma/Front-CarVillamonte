import { Rol } from '../../../core/modelos/tipos';

export interface InfoRol { rol: Rol; nombre: string; detalle: string; icono: string; }

/** Los roles en el orden en que se muestran, con lo que permite cada uno. */
export const ROLES: InfoRol[] = [
  { rol: 'Admin', nombre: 'Administrador', detalle: 'Todo lo del staff y además este gestor de usuarios.', icono: 'shield_person' },
  { rol: 'Staff', nombre: 'Staff', detalle: 'Recepción: dashboard, check-in, clases, atletas y planes.', icono: 'support_agent' },
  { rol: 'Profesor', nombre: 'Profesor', detalle: 'Coach: ve el calendario y toma la asistencia de sus turnos.', icono: 'sports' },
  { rol: 'Atleta', nombre: 'Atleta', detalle: 'Reserva clases con su plan.', icono: 'directions_run' },
  { rol: 'Pantalla', nombre: 'Televisor', detalle: 'Solo el modo TV. Va siempre solo, con usuario en vez de documento.', icono: 'tv' }
];

export const NOMBRE_ROL: Record<Rol, string> = Object.fromEntries(ROLES.map(r => [r.rol, r.nombre])) as Record<Rol, string>;

/** Staff, Admin y el televisor entran con contraseña que les pone el administrador. */
export function necesitaClave(roles: Rol[]): boolean {
  return roles.some(rol => rol === 'Staff' || rol === 'Admin' || rol === 'Pantalla');
}

export function iniciales(nombre: string): string {
  return nombre.split(/\s+/).filter(Boolean).slice(0, 2).map(palabra => palabra[0]).join('').toUpperCase();
}
