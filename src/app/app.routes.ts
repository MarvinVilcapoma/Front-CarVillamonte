import { inject } from '@angular/core';
import { Routes } from '@angular/router';
import { conRol, conSesion, sinSesion } from './core/sesion/guardas';
import { Sesion } from './core/sesion/sesion';

const STAFF = conRol('Staff', 'Admin');

export const routes: Routes = [
  {
    path: 'ingresar',
    canActivate: [sinSesion],
    loadComponent: () => import('./paginas/acceso/acceso').then(m => m.Acceso)
  },
  {
    path: 'tv',
    canActivate: [conSesion, conRol('Pantalla', 'Staff', 'Admin')],
    loadComponent: () => import('./paginas/tv/tv').then(m => m.ModoTv)
  },
  {
    path: '',
    canActivate: [conSesion, conRol('Atleta', 'Profesor', 'Staff', 'Admin')],
    loadComponent: () => import('./diseno/marco/marco').then(m => m.Marco),
    children: [
      {
        path: '',
        pathMatch: 'full',
        redirectTo: () => inject(Sesion).rutaDeInicio()
      },
      {
        path: 'calendario',
        data: { titulo: 'Calendario semanal', subtitulo: 'Reserva tu lugar en las clases de la semana' },
        loadComponent: () => import('./paginas/atleta/calendario/calendario').then(m => m.Calendario)
      },
      {
        path: 'mis-reservas',
        canActivate: [conRol('Atleta')],
        data: { titulo: 'Mis reservas', subtitulo: 'Tus próximas clases e historial de asistencia' },
        loadComponent: () => import('./paginas/atleta/mis-reservas/mis-reservas').then(m => m.MisReservas)
      },
      {
        path: 'mi-cuenta',
        data: { titulo: 'Mi cuenta', subtitulo: 'Tu perfil, tus datos de contacto y tu seguridad' },
        loadComponent: () => import('./paginas/cuenta/mi-cuenta').then(m => m.MiCuenta)
      },
      {
        path: 'dashboard',
        canActivate: [STAFF],
        data: { titulo: 'Dashboard', subtitulo: 'Resumen de hoy y reportes por fechas' },
        loadComponent: () => import('./paginas/staff/dashboard/dashboard').then(m => m.Dashboard)
      },
      {
        path: 'checkin',
        canActivate: [conRol('Staff', 'Admin', 'Profesor')],
        data: { titulo: 'Check-in', subtitulo: 'Marca la asistencia real en recepción' },
        loadComponent: () => import('./paginas/staff/checkin/checkin').then(m => m.CheckIn)
      },
      {
        path: 'gestion',
        canActivate: [STAFF],
        data: { titulo: 'Gestión de clases', subtitulo: 'Horarios, coaches y cupos máximos' },
        loadComponent: () => import('./paginas/staff/gestion/gestion').then(m => m.Gestion)
      },
      {
        path: 'atletas',
        canActivate: [STAFF],
        data: { titulo: 'Atletas (clientes)', subtitulo: 'Los clientes del centro: su habilitación, sus planes y su cuenta' },
        loadComponent: () => import('./paginas/staff/atletas/atletas').then(m => m.Atletas)
      },
      {
        path: 'planes',
        canActivate: [STAFF],
        data: { titulo: 'Planes y precios', subtitulo: 'Catálogo de membresías que se asignan a los atletas' },
        loadComponent: () => import('./paginas/staff/planes/planes').then(m => m.Planes)
      },
      {
        path: 'usuarios',
        canActivate: [conRol('Admin')],
        data: { titulo: 'Gestor de usuarios', subtitulo: 'El personal: staff, administradores, coaches y televisores' },
        loadComponent: () => import('./paginas/admin/usuarios/usuarios').then(m => m.Usuarios)
      },
      {
        path: 'configuracion',
        canActivate: [conRol('Admin')],
        data: { titulo: 'Configuración', subtitulo: 'Feriados, horarios especiales y frases del televisor' },
        loadComponent: () => import('./paginas/admin/configuracion/configuracion').then(m => m.Configuracion)
      }
    ]
  },
  { path: '**', redirectTo: '' }
];
