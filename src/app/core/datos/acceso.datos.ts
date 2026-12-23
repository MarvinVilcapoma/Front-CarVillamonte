import { Injectable, inject } from '@angular/core';
import { Api } from '../api/api';
import { CodigoEnviadoDto, CrearCuentaRequest, MiCuentaDto, SesionAbiertaDto, SesionDto } from '../modelos/tipos';

/** Ingresar, crear la cuenta, recuperar la contraseña y "Mi cuenta". */
@Injectable({ providedIn: 'root' })
export class AccesoDatos {
  private readonly api = inject(Api);

  ingresar(login: string, clave: string) {
    return this.api.post<SesionDto>('/api/auth/ingresar', { login, clave });
  }

  crearCuenta(datos: CrearCuentaRequest) {
    return this.api.post<CodigoEnviadoDto>('/api/auth/crear-cuenta', datos);
  }

  confirmarCorreo(documento: string, codigo: string) {
    return this.api.post<SesionDto>('/api/auth/confirmar-correo', { documento, codigo });
  }

  reenviarCodigo(documento: string) {
    return this.api.post<CodigoEnviadoDto>('/api/auth/reenviar-codigo', { documento });
  }

  olvideClave(documento: string) {
    return this.api.post<CodigoEnviadoDto>('/api/auth/olvide-clave', { documento });
  }

  restablecerClave(documento: string, codigo: string, clave: string) {
    return this.api.post<SesionDto>('/api/auth/restablecer-clave', { documento, codigo, clave });
  }

  /** Recepción pone la contraseña de un atleta o profesor sin correo confirmado. */
  claveSinCorreo(usuarioId: string, clave: string) {
    return this.api.put<void>('/api/auth/clave-sin-correo', { usuarioId, clave });
  }

  miCuenta() {
    return this.api.get<MiCuentaDto>('/api/mi-cuenta');
  }

  editarMiCuenta(celular: string | null, correo: string) {
    return this.api.put<MiCuentaDto>('/api/mi-cuenta', { celular, correo });
  }

  cambiarClave(claveActual: string, claveNueva: string) {
    return this.api.put<SesionDto>('/api/mi-cuenta/clave', { claveActual, claveNueva });
  }

  /** La de este dispositivo primero. */
  misSesiones() {
    return this.api.get<SesionAbiertaDto[]>('/api/mi-cuenta/sesiones');
  }

  cerrarSesion(id: string) {
    return this.api.post<void>(`/api/mi-cuenta/sesiones/${id}/cerrar`);
  }

  enviarCodigoCorreo() {
    return this.api.post<CodigoEnviadoDto>('/api/mi-cuenta/enviar-codigo');
  }

  confirmarMiCorreo(codigo: string) {
    return this.api.post<MiCuentaDto>('/api/mi-cuenta/confirmar-correo', { codigo });
  }
}
