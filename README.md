# Front CAR Villamonte

Web de reservas del CAR Villamonte: escritorio, móvil y modo TV. Hecha en Angular 20 con componentes standalone, signals y sin zone.js. Habla con la [API Api-CarVillamonte](https://github.com/MarvinVilcapoma/Api-CarVillamonte) por REST y por SignalR (`/hubs/pantallas`).

## Cómo correrla

Necesitas Node 20 o superior y la API corriendo en el puerto 5232.

```bash
npm install
npm start        # http://localhost:4200
npm run servidor # http://localhost:4200, pero contra la API publicada (la de environment.ts)
npm run red      # igual, pero visible desde otros equipos de la red (celular, TV)
npm run build    # compila para producción en dist/
```

En desarrollo, la API se busca en el mismo equipo que sirve el front, en el puerto 5232. Por eso desde un celular de la red basta con abrir `http://<ip-de-la-pc>:4200`.

Para usar otra API sin tocar el código, escribe esto en la consola del navegador y recarga:

```js
localStorage.setItem('car.urlApi', 'http://localhost:5299');   // para volver: localStorage.removeItem('car.urlApi')
```

En producción, la URL de la API está en `src/environments/environment.ts`.

## Publicar en IIS

`npm run build` deja el sitio en `dist/Front-CarVillamonte/browser/`: se sube el contenido de esa carpeta. Incluye `web.config` (sale de `public/web.config`), que:

- Responde con `index.html` las rutas de Angular (`/atletas`, `/mi-cuenta`…). Sin eso, recargar o abrir un enlace directo da 404. Necesita el módulo **URL Rewrite** de IIS. No toca `/api` ni `/hubs`, por si la API va como aplicación dentro del mismo sitio.
- Sirve `site.webmanifest` con su tipo (`application/manifest+json`).
- Pide al navegador no guardar `index.html` en caché, así una versión nueva se ve al instante. Los `.js` y `.css` cambian de nombre en cada compilación.

Antes de compilar, pon en `environment.ts` la dirección pública de la API (o `''` si va en el mismo sitio). Si el front no va en la raíz del sitio sino en una carpeta, compila con `npm run build -- --base-href /carpeta/`.

## Usuarios de prueba

Son los de la semilla de la API: [docs/datos-de-prueba.md](https://github.com/MarvinVilcapoma/Api-CarVillamonte/blob/main/docs/datos-de-prueba.md). Cada rol entra a una pantalla distinta:

| Rol | Pantalla de inicio |
|---|---|
| Atleta | Calendario semanal y Mis reservas. Mi cuenta (todos los roles) se abre con un clic en el usuario |
| Profesor | Calendario y check-in de sus turnos de hoy |
| Staff | Dashboard (hoy y reportes por fechas), Check-in, Gestión de clases, Atletas (clientes), Planes; en el calendario ve los asistentes de cada clase |
| Admin | Lo del staff y el Gestor de usuarios (solo el personal) |
| Televisor | Modo TV (1920×1080, se escala a la pantalla) |

## Páginas

Qué tiene cada pantalla, quién la ve, qué endpoints usa y qué eventos escucha: [docs/paginas.md](docs/paginas.md).

Para quien usa el aplicativo: [guía de pantallas con capturas](docs/guia-de-pantallas.md) (con el paso a paso de cada flujo) y [usos y flujos](https://github.com/MarvinVilcapoma/Api-CarVillamonte/blob/main/docs/usos-y-flujos.md).

## Estructura

```
src/app/
  core/
    api/           Api (get/post/put/descargar), interceptor del token y ApiError
    sesion/        Sesion (token y usuario en localStorage) y guardas por rol. Una sesión sin un rol que abra su inicio se cierra con un aviso, para no entrar en un bucle de redirecciones
    tiempo-real/   TiempoReal: una conexión SignalR por sesión, que se reconecta sola (ver "Tiempo real")
    datos/         Un servicio por área: acceso, reservas, turnos, atletas, catálogos
    modelos/       Los DTO de docs/endpoints.md
    ui/            Avisos, confirmaciones, Envio (estado de un formulario) y tamaño de pantalla
    utiles/        Fechas en hora de Perú, textos y búsqueda sin tildes
  compartido/      Logo, aviso, panel lateral, confirmación, tarjeta de plan, campo de hora…
public/            favicon.svg/.ico, apple-touch-icon, íconos 192/512, site.webmanifest y web.config (IIS)
src/index.html     Incluye la pantalla de carga con el logo; la quita App al terminar la primera navegación
  diseno/marco/    Menú lateral, encabezado e indicador de tiempo real
  paginas/         acceso, atleta, cuenta, staff, tv
```

## Tiempo real

`TiempoReal.escuchar(evento, manejador)` se suscribe a un evento del hub y se da de baja sola al destruirse la pantalla. Cada pantalla escucha solo lo suyo:

| Evento | Pantallas |
|---|---|
| `TurnoActualizado` | Calendario, Check-in |
| `HorarioCambiado` | Calendario, Check-in, Gestión |
| `MisReservasCambiaron` | Calendario, Mis reservas |
| `AsistenciaCambiada` | Check-in |
| `DashboardActualizado` | Dashboard |
| `AtletasCambiaron`, `PlanesCambiaron` | Atletas, Planes |
| `TvActualizada` (+ `VerTv`) | Modo TV |

**Reconexión.** Si la conexión se corta, se reintenta cada 5 s, o enseguida al volver internet o la pestaña. También cuando el servidor la cierra a propósito, que la reconexión automática de SignalR no cubre: al apagar la API de forma ordenada o al cerrar las sesiones de quien cambió su contraseña (en ese caso vuelve en 1 a 2 s con el token nuevo). Si la API rechaza el token, se comprueba la sesión: si ya no vale, se cierra. Al reconectar, y también si la primera conexión tardó, cada pantalla vuelve a pedir sus datos. La fecha y la hora salen de `Reloj` (`core/tiempo-real/reloj.ts`): avanzan solas, sincronizadas con el servidor, y a medianoche cada pantalla pasa al nuevo día sin recargar. El modo TV, además, consulta `GET /api/tv` cada minuto mientras no haya conexión.

## Convenciones

- Archivos con fin de línea LF, nombres en español y métodos cortos.
- Las fechas y horas se calculan siempre en `America/Lima` (`core/utiles/fechas.ts`), no con la hora del equipo.
- Las acciones que la API puede rechazar con 409 pidiendo confirmación usan `conConfirmacion(...)`: muestra el mensaje de la API y reintenta con `confirmarCancelaciones: true`.
