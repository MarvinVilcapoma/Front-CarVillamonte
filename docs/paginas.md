# Páginas del front

Qué tiene cada pantalla, quién la ve, qué endpoints usa y qué eventos de tiempo real escucha. Los endpoints están detallados en [docs/endpoints.md](https://github.com/MarvinVilcapoma/Api-CarVillamonte/blob/main/docs/endpoints.md) de la API.

## Pantalla de carga e íconos

- **Pantalla de carga:** está en `src/index.html` (HTML y CSS en línea, sin esperar a Angular ni a las fuentes): el logo "V" dorado latiendo, "CAR Villamonte" y una barra que avanza. `App` la desvanece al terminar la primera navegación, con guardas y carga perezosa incluidas; las redirecciones de una guarda no cuentan. Respeta "reducir movimiento".
- **Íconos** (`public/`): `favicon.svg` (el logo, para navegadores modernos), `favicon.ico` (16, 32 y 48 px), `apple-touch-icon.png` (180 px) e `icono-192.png`/`icono-512.png` para `site.webmanifest`, que permite instalar la web en el celular.

## Marco (todas las pantallas con sesión)

`src/app/diseno/marco/`. Sigue el modelo del menú de Multitech.

- **Escritorio y laptop (≥ 1024 px):**
  - Menú lateral fijo con la marca y los enlaces por grupo. "General" tiene Calendario y, según el rol, Mis reservas o Asistencia. "Staff" tiene Dashboard, Check-in, Gestión de clases, Atletas (clientes) y Planes y precios.
  - **Mi cuenta no está en el menú:** se abre con un clic en la tarjeta del usuario (abajo del menú) o en las iniciales del encabezado en tablet y celular.
  - El enlace activo va en dorado con una franja a la izquierda.
  - Abajo, "Abrir modo TV" (solo staff) y la tarjeta del usuario: iniciales, nombre, rol y el botón de cerrar sesión. Antes de salir pregunta "¿Cerrar sesión?" y avisa que se cierra solo en este dispositivo.
  - El botón ☰ del encabezado contrae el menú a solo íconos, con el nombre al pasar el mouse y los grupos separados por una línea. La preferencia se guarda en el navegador (`car.menuColapsado`) y vale para pantallas de 1280 px o más.
  - **Laptop (1024 a 1279 px):** el menú empieza contraído a íconos para dejar ancho al contenido, como la rejilla del calendario. ☰ lo expande solo mientras dure la visita. La fecha larga del encabezado se oculta por debajo de 1200 px y queda la hora.
- **Encabezado:** del mismo negro que la página. En escritorio muestra el título y el subtítulo de la pantalla, el punto de tiempo real (verde conectado, dorado reconectando, gris sin conexión) y la fecha de hoy en hora de Perú.
- **Tablet y celular (< 1024 px):**
  - El encabezado lleva ☰ con el logo y el nombre a la izquierda; a la derecha, el punto de tiempo real y las iniciales, que llevan a Mi cuenta.
  - ☰ abre el menú completo en un panel con X. Se cierra con X, tocando afuera, con Esc o al navegar.
  - El título de la pantalla pasa al inicio del contenido.
- **Celular (≤ 900 px):** además, una barra inferior con hasta 5 accesos y "Más", que abre el panel con el menú completo y el usuario. El staff ve Dashboard, Check-in, Clases, Atletas y Planes; el administrador encuentra Calendario, Gestor de usuarios y Configuración en "Más". El atleta ve Calendario y Reservas. En 380 px o menos, las etiquetas bajan a 10 px para que "Dashboard" se lea completo.
- **Ajustes de celular (≤ 600 px):** las tarjetas usan menos relleno; en Gestión de clases los siete días van en una fila (nombre arriba, número abajo); en reportes, Desde y Hasta van lado a lado; en Mis reservas, "Cancelar" baja a su propia línea (≤ 480 px); en Crear cuenta, las dos contraseñas van una debajo de la otra (≤ 400 px).
- **Revisión:** todas las pantallas y paneles se revisaron con Playwright en 360, 390, 768, 1024 y 1366 px, sin desbordes horizontales.
- Al entrar abre la conexión SignalR y refresca los datos del usuario (`GET /api/auth/yo`).
- **Fin de la sesión** (`core/sesion/sesion.ts`):
  - El token no vence: la sesión sigue abierta hasta cerrarla. `Sesion.salir()` cierra solo este dispositivo (`POST /api/auth/salir`) y `Sesion.salirDeTodas()`, todos (`POST /api/auth/salir-de-todas`). La clave `car.vence`, de cuando el token vencía, se borra al cerrar sesión.
  - Si la API responde 401 (la sesión se cerró desde otro dispositivo, se cambió la contraseña o venció por inactividad), `Sesion.terminar()` cierra una sola vez y muestra un único aviso: "Tu sesión terminó. Ingresa de nuevo.". Las demás peticiones que fallen a la vez devuelven `SesionTerminada`, que `Avisos.error` ignora: no salen avisos de error de más.
  - Si el 401 trae un motivo en `detail` (la cuenta se desactivó o se quedó sin roles), el aviso muestra ese motivo: "Tu cuenta ya no está habilitada. Acércate a recepción.".
  - Al cerrarse así, Ingresar recuerda la pantalla en que estaba (`?volver=`), y al ingresar de nuevo vuelve a ella.
- **Enlace directo** (`conSesion` en `core/sesion/guardas.ts`): quien abre una ruta sin sesión (por ejemplo, `/checkin?turno=…`) va a `/ingresar?volver=<ruta>` y, al ingresar, crear su cuenta o recuperar la contraseña, llega a esa ruta. Solo se aceptan rutas de la app. Si su rol no puede abrirla, la guarda de rol lo lleva a su inicio.

## Aviso de plan del atleta

`compartido/aviso-plan/aviso-plan.ts`, dentro del marco: sale arriba de todas las pantallas del atleta.

- **Sin un plan activo** (ni vigente, ni por iniciar, ni congelado):
  - Una franja dorada: "No tienes un plan activo. Aún no puedes reservar clases. Comunícate con recepción o con el administrador para que te asignen uno."
  - Si su plan venció, dice "Tu plan venció" con el nombre del plan y la fecha, y pide renovarlo.
  - Al entrar, además, una notificación de advertencia.
- **En tiempo real:** escucha `MisReservasCambiaron`. Cuando recepción le asigna un plan, la franja desaparece sola y llega "¡Listo! Ya tienes tu plan … Ya puedes reservar." También revisa al reconectar y a medianoche, cuando un plan puede vencer o empezar.

## Reloj y tiempo real

`src/app/core/tiempo-real/reloj.ts`.

- **Hora de Perú en memoria.** Avanza sola cada segundo y se sincroniza con la hora del servidor (`SemanaDto.ahora`, `TvDto.horaServidor`), así no depende de la hora del equipo.
- **Encabezado.** Muestra la fecha y la hora (HH:mm), que avanzan solas.
- **Medianoche.** Cada pantalla pasa sola al nuevo día, sin recargar:
  - Calendario: cambia el día resaltado y, si terminó la semana, pasa a la nueva.
  - Check-in: carga los turnos del nuevo día.
  - Gestión: si se veía "hoy", pasa al nuevo día.
  - Mis reservas y Dashboard: se vuelven a pedir.
- **Lo que cambia en la base** llega por SignalR:
  - Un turno que empieza o termina: la API lo revisa cada minuto y avisa con `TurnoActualizado`, `TvActualizada` y `DashboardActualizado`.
  - Reservas, asistencias y cambios de horario.
  - En Mis reservas, una clase pasa sola a "En curso" y, al terminar, al historial.

## Campo de hora

`compartido/campo-hora/campo-hora.ts`. Reemplaza al `<input type="time">` del navegador, que cambiaba de aspecto en cada equipo y podía mostrar "a. m." y "p. m.".

- Se ve como los demás campos: reloj dorado y la hora en formato de 24 horas (`06:00`). Vacío muestra `--:--`.
- Al tocarlo abre un panel con dos columnas, Hora y Min, con lo elegido en dorado. Al elegir la hora sigue abierto; al elegir los minutos se cierra. También se cierra con Escape, al tocar fuera o al desplazar la pantalla.
- Solo ofrece las horas entre `min` y `max`, y los minutos de 5 en 5 (`paso`). Si la hora guardada no cae en el paso (por ejemplo, 07:07), igual aparece.
- Funciona con `ngModel` y guarda `"HH:mm"`. Se usa en Nuevo turno y Generar horario (del primer al último ingreso de la configuración) y en "Atiende hasta las" de Feriados.

## Confirmaciones y listas largas

- **Confirmación antes de actuar.** Cada botón que cambia algo pregunta primero en un diálogo (`Confirmaciones`, botones "Volver" y "Sí, …"):
  - Atleta: reservar y cancelar una reserva (en el calendario y en Mis reservas).
  - Check-in: marcar o quitar la asistencia, "Asistieron todos" y "Agregar y marcar".
  - Atletas: asignar plan, "+1 clase extra", corregir, congelar o quitar un plan, quitar una clase extra, guardar contraseña, quitar y volver a habilitar.
  - Ya la tenían: cancelar turno, dejar el día sin clases, desactivar plan o usuario, y cerrar la sesión del televisor.
- **Listas largas** (`.lista-desplazable` y la directiva `appFinDeLista`): tienen su propio desplazamiento, así la página no se alarga y los filtros y la búsqueda quedan a la vista. Al llegar al final se carga sola la página siguiente; "Cargar más" queda como respaldo. Se usa en Atletas, Gestor de usuarios, el historial de Mis reservas, la lista del check-in y, en Configuración, Feriados y Frases. Feriados y frases llegan completos de la API (son listas cortas) y se muestran de 15 en 15.
- **Ayudas al pasar el mouse (`title`):** van en tres casos.
  - Botones de solo ícono: el mismo texto que su `aria-label` (Semana anterior, Cerrar (Esc), Cerrar menú…).
  - Botones apagados por una regla: dicen por qué (por ejemplo, "La clase ya empezó: no se edita", "No se crean turnos en días pasados", "No puedes quitarte tu propio rol de administrador").
  - Textos que se cortan con "…" (nombres, documentos con su plan, coaches, correos, descripciones): el texto completo.
  No se repite el `title` en botones que ya dicen su acción con texto visible.
  En el celular no hay mouse: lo que importa leer completo (el coach en el Calendario y en la ficha del atleta) usa hasta dos renglones bajo los 420 px en vez de cortarse, y los botones de los turnos se angostan para dejarle espacio.
- **Páginas con `:host { display: contents }`:** sus bloques son hijos directos de `main.contenido`, que es una columna flexible. Un bloque con `overflow` distinto de `visible` (como la tabla de Gestión de clases) lleva `flex: none`; si no, se encoge hasta caber en la pantalla y corta su contenido en vez de dejar que la página se desplace.

## Tiempo real optimizado

Cada aviso de SignalR actualiza solo lo que cambió:

| Aviso | Qué se pide | Antes |
|---|---|---|
| `AtletasCambiaron(id)` en Atletas y Usuarios | Esa persona y el resumen | La primera página entera; se perdían las páginas ya bajadas |
| Reservar o cancelar (respuesta propia y su aviso) | Una vez la semana y una vez los planes | Dos veces la semana y tres veces los planes |
| `TurnoActualizado` en el check-in | Nada, si no cambió la cantidad de reservas: las asistencias llegan una por una | La lista del turno en cada asistencia |
| `TurnoActualizado` (clase terminada) en Mis reservas | Nada: la reserva pasa sola al historial | Próximas, planes e historial desde la primera página |

- `recargaAgrupada` (`core/utiles/recarga.ts`) junta en un pedido las recargas que llegan juntas y nunca corre dos a la vez.
- `MisPlanes` (`core/datos/mis-planes.ts`) guarda los planes del atleta para el calendario, Mis reservas y el aviso de plan: si los tres piden a la vez, sale uno solo.
- Siguen igual, porque ya eran puntuales: `TurnoActualizado` en el calendario (reemplaza ese turno), `HorarioCambiado` (solo si la fecha está en la vista), `DashboardActualizado` y `TvActualizada` (traen los datos completos), y `AsistenciaCambiada` (una fila).

## Avisos (toasts)

`src/app/core/ui/avisos.ts` y `src/app/compartido/aviso/`. Al estilo de AdminHiitop y Multitech.

- Una píldora oscura abajo al centro. Si hay varias, se apilan hacia arriba (máximo 3).
- Cada aviso lleva un ícono según su tipo y un botón "Cerrar":
  - éxito: dorado, 3,5 s;
  - info: celeste, 3,5 s;
  - advertencia: ámbar, 4 s;
  - error: píldora roja, 4,5 s.
- En el celular se levantan sobre la barra inferior.
- Cada acción que cambia algo confirma con un aviso. Por ejemplo:
  - **Acceso:** "¡Hola, Rosa!" al ingresar, "Te enviamos un código a …" y "Cuenta creada · ¡Bienvenido al CAR!".
  - **Reservas:** "Reserva confirmada · …" y "Reserva cancelada · …".
  - **Check-in:** "… · asistencia registrada" o "… · se quitó la asistencia".
  - **Gestión y planes:** "Turno creado / actualizado / cancelado", "N turnos creados", "Plan … asignado a …" y "Contraseña guardada para …".
  - **Mi cuenta:** "Datos actualizados" y "Contraseña cambiada".
- Los errores de la API salen con el mensaje que devuelve la API.

## Acceso — `/ingresar`

`src/app/paginas/acceso/`. Solo sin sesión; con sesión abierta lleva a la pantalla de inicio del rol.

**Diseño:** pensado para no tener que desplazarse.
- En escritorio la pantalla se parte en dos: a la izquierda la marca con tres beneficios, a la derecha el formulario.
- En móvil la marca va centrada arriba del formulario (logo de 64 px), con el mismo brillo dorado del escritorio. El conjunto se centra en la altura de la pantalla; si no cabe, como en Crear cuenta, empieza arriba y se desplaza. Respeta la muesca y la barra del iPhone (`safe-area`).
- Al cambiar entre Ingresar y Crear cuenta, la pastilla dorada se desliza bajo los botones y el formulario entra desde el lado de la pestaña elegida (Recuperar contraseña entra desde la derecha). Con "reducir movimiento" activado en el sistema no hay animación.
- Crear cuenta usa dos columnas: documento y nombre, correo y celular, contraseña y repetición. En móvil solo las contraseñas siguen lado a lado.

| Vista | Qué hace | Endpoints |
|---|---|---|
| Ingresar | Documento (o usuario del televisor o del administrador) y contraseña | `POST /api/auth/ingresar` |
| Crear cuenta | Documento, tipo, correo, celular y contraseña. Luego, el código que llega al correo (que se muestra oculto, `**********ail.com`) y se puede reenviar con cuenta regresiva | `POST /api/auth/crear-cuenta`, `POST /api/auth/confirmar-correo`, reenviar |
| ¿Olvidaste tu contraseña? | Pide un código al correo confirmado (se muestra oculto) y con él pone una contraseña nueva. Sin correo, recepción le pone una. Pedir el código no cambia la contraseña actual. A staff y administradores les dice que contacten con el administrador o con soporte | `POST /api/auth/olvide-clave`, `POST /api/auth/restablecer-clave` |

Al ingresar, cada rol va a su inicio: el televisor a `/tv`, el staff a `/dashboard` y los demás a `/calendario`.

## Calendario — `/calendario`

`src/app/paginas/atleta/calendario/`. Lo ven atleta, profesor, staff y admin.

- **Tarjetas de plan:** plan regular (lun-vie) y de fin de semana. Muestran clases disponibles, usadas y reservadas, la vigencia y los días hábiles que quedan. Si falta un plan, la tarjeta lo indica.
- **Semana:** flechas para la semana anterior y la siguiente, y "Esta semana". En celular el rango ("21 – 27 de diciembre", "28 dic – 3 ene") va siempre en su propio renglón debajo de los botones, para que no salte según su largo.
  - En escritorio es una grilla de hora × día con la columna de hoy resaltada; los feriados y días cerrados se ven apagados.
  - En móvil se eligen los días con chips y los turnos salen en lista.
- **Cada turno:** coach con nombre y primer apellido ("Carlos Mendoza"; la letra se achica si es largo y, si es muy largo, va en dos líneas), descripción opcional (en la rejilla, un punto dorado y el texto al pasar el mouse; en móvil, completa), ocupación (reservados/cupo) y un botón según su estado: Reservar, Cancelar, Asistió, Reservado, Lleno, Sin plan, En curso o Finalizado. "Cancelar" aparece solo si la API manda `puedeCancelar` (sin asistencia y antes del inicio y del plazo) y no llegó `cancelableHasta`: `Reloj.sigueCancelable` lo compara cada minuto, así el botón se apaga solo con la página abierta. Si no, dice "Asistió" o "Reservado" sin acción. Las reglas están en `celda-turno.ts`.
- **Profesor:** en sus propios turnos de hoy tiene el enlace "Asistencia", que abre el check-in de ese turno.
- **Staff y administrador:** un clic en una clase (en móvil, el botón "Asistentes") abre un panel (`asistentes-turno.ts`) con cuántos reservaron, asistieron y faltan (o faltaron, si ya terminó), la descripción y la lista de atletas con su situación: Asistió, Reservado o Faltó. Si la clase es de hoy y tiene al menos un inscrito, "Tomar asistencia" abre el check-in. Usa `GET /api/checkin/turnos/{id}` y se actualiza en tiempo real: `AsistenciaCambiada` cambia una fila y `TurnoActualizado` vuelve a pedir la lista solo si cambió la cantidad de reservas.
- Al abrir la semana actual se desplaza a la hora actual.
- **Endpoints:** `GET /api/calendario/semana`, `POST /api/mis-reservas`, `PUT /api/mis-reservas/{id}/desactivar`.
- **Tiempo real:** `TurnoActualizado` actualiza ese turno sin recargar. `HorarioCambiado`, `MisReservasCambiaron` y la reconexión recargan la semana.

## Mis reservas — `/mis-reservas`

`src/app/paginas/atleta/mis-reservas/`. Solo atleta.

- Sus planes vigentes, en tarjetas.
- **Próximas** reservas. "Cancelar" (con confirmación) sale solo si `puedeCancelar` y hasta `cancelableHasta` (se apaga solo a esa hora); con la asistencia marcada sale "Asistió". Si la API rechaza la cancelación, la lista se vuelve a pedir. Se desplazan dentro de su tarjeta y se muestran de a 10 al bajar. La API las trae todas juntas porque son pocas (como mucho, las clases de sus planes activos), así que la paginación es solo en pantalla.
- **Historial** con asistencia (asistió / no asistió), de 15 en 15 por cursor, dentro de su tarjeta y con el total ("18 clases").
  - Filtros: fechas Desde y Hasta, y Todas / Asistió / No asistió (`situacion=Asistio` o `Falto`). "Limpiar" los quita. Cambiar varios seguidos hace un solo pedido.
  - Cuando termina una clase, pasa sola de Próximas al historial; si hay filtros puestos no se agrega, para no mostrar algo que no cumple el filtro.
- En móvil, pestañas Próximas / Historial.
- **Endpoints:** `GET /api/mis-reservas/proximas`, `GET /api/mis-reservas/historial` (`desde`, `hasta`, `situacion`, `tamano`, `cursor`, `conTotal`) y `GET /api/mis-reservas/planes`.
- **Tiempo real:** `MisReservasCambiaron`, `TurnoActualizado` y `HorarioCambiado`; al reconectar recarga las dos listas con los filtros puestos.

## Mi cuenta — `/mi-cuenta`

`src/app/paginas/cuenta/`. Todos los roles con marco. Se abre desde la tarjeta del usuario, no desde el menú.

- **Perfil:** iniciales, nombre, documento (o usuario), sus roles y dos fichas de estado: correo (confirmado, por confirmar o sin correo, en rojo si falta) y celular.
- **Mis planes** (solo atletas): las mismas tarjetas de plan del calendario, desde el almacén `MisPlanes`, con enlace a Mis reservas. Se actualizan en tiempo real con `MisReservasCambiaron` (lo escucha el aviso de plan del marco).
- **Datos de contacto:** correo y celular (opcional). "Guardar datos" se activa solo si algo cambió; "Deshacer" vuelve a lo guardado. Cambiar un correo ya confirmado pide confirmación, porque hay que volver a confirmarlo. Si el correo falta confirmar, el código de 6 dígitos se escribe ahí mismo y se puede reenviar.
- **Las dos tarjetas** (contacto y contraseña) tienen la misma altura, sin huecos, y sus botones ("Guardar datos" y "Cambiar contraseña") van al pie, a la misma altura. En el celular, las fichas de correo y celular van lado a lado.
- **Contraseña:** actual, y nueva y repetida lado a lado, con un botón para verlas y los requisitos en una línea (mínimo 6 caracteres, distinta de la actual, las dos coinciden). El botón se activa cuando se cumplen y pide confirmación; al cambiarla se guarda la sesión nueva que devuelve la API.
- **Tus sesiones abiertas** (tarjeta de ancho completo): una fila por dispositivo, con un ícono según sea celular, tablet o computadora, "Este dispositivo" en dorado, el último uso ("Hace 12 min", "Ayer, 21:40", con `momentoRelativo` de `core/utiles/fechas.ts`) y cuándo ingresó; debajo, en su propia línea, la IP. Las demás tienen un botón para cerrarlas, con confirmación. Abajo, "Cerrar todas", también con confirmación, cierra todas, esta incluida.
- **Endpoints:** `GET/PUT /api/mi-cuenta`, confirmación de correo, cambio de contraseña, `GET /api/mi-cuenta/sesiones`, `POST /api/mi-cuenta/sesiones/{id}/cerrar`, `POST /api/auth/salir-de-todas` y `GET /api/mis-reservas/planes` (atletas).

## Dashboard — `/dashboard`

`src/app/paginas/staff/dashboard/`. Staff y admin.

Dos pestañas: **Hoy** y **Reportes por fechas**.

- **Indicadores de hoy:** clases (finalizadas y en curso), reservas sobre cupos, asistencia real y ocupación.
- **Tabla de turnos de hoy:** hora, coach, barra de reservas, asistencia y estado (Programada, En curso o Finalizada). En móvil es una lista.
- **Gráfico "Reservas vs asistencia"** por turno.
- **Endpoint:** `GET /api/dashboard/hoy`.
- **Tiempo real:** `DashboardActualizado` reemplaza los datos. Llega al reservar, al cancelar, al marcar asistencia y cuando un turno empieza o termina.

**Reportes por fechas** (`reportes.*`, `core/datos/reportes.datos.ts`):
- **Rango:** atajos Hoy, 7 días, 30 días (el de inicio), Este mes y Mes pasado, o fechas Desde y Hasta a mano. "Excel de clases" descarga las clases y sus atletas del período (hasta 6 meses; si el rango es mayor, avisa y se desactiva).
- **Ocupación:** indicadores del período (clases, reservas sobre cupos con su ocupación, asistieron y faltaron), gráfico por día de reservas, asistencias y faltas, y la tabla por día. Pide todas las páginas de `GET /api/reportes/ocupacion` (hasta 100 días cada una).
- **Atletas:** asistencia de cada atleta con reservas en el período (reservas, asistió, faltó y porcentaje), con búsqueda, "Solo con faltas" y el Excel de sus clases en cada fila. `GET /api/reportes/asistencia` y `GET /api/reportes/atletas/{id}/excel`.
- **Planes por vencer:** los que vencen en el período, con su plan, precio, celular, clases sin usar y si ya renovó; con búsqueda y "Solo sin renovar". `GET /api/reportes/planes-por-vencer`.
- Las listas se cargan de a 30 al bajar. Cambiar varios filtros seguidos hace un solo pedido.

## Check-in — `/checkin`

`src/app/paginas/staff/checkin/`. Staff y admin ven todos los turnos de hoy; el profesor ve solo los suyos (en su menú se llama "Asistencia").

- **Elegir el turno:** chips en móvil, lista en escritorio, y "Ir a en curso". Con `?turno=<id>` se abre uno directo.
- **Lista de reservados del turno:** búsqueda sin importar tildes y un botón por atleta para marcar o desmarcar la asistencia, con confirmación. La lista se desplaza dentro de su tarjeta (el cupo es de 40 como máximo, así que no se pide por páginas).
- **"Asistieron todos"** marca a todos los reservados de una vez.
- **Agregar sin reserva** (solo staff): busca atletas por nombre o documento y "Agregar y marcar".
- **Endpoints:** `GET /api/turnos/del-dia`, la lista de check-in, marcar asistencia, asistieron-todos, agregar sin reserva y `GET /api/atletas?buscar=`.
- **Tiempo real:** `AsistenciaCambiada`, `TurnoActualizado` (recarga si es el turno abierto) y `HorarioCambiado`.

## Gestión de clases — `/gestion`

`src/app/paginas/staff/gestion/`. Staff y admin.

- **Semana y día:** chips de los días de la semana con flechas, y la tabla de turnos del día elegido: horario, coach, cupo máximo, reservas, estado y "Editar".
- **Nuevo turno / Editar** (panel lateral, `formulario-turno.ts`):
  - Campos: hora de inicio (con el [campo de hora](#campo-de-hora), solo dentro del horario de ingreso), coach (o circuito sin profesor), cupo máximo y descripción opcional (hasta 200 caracteres, por ejemplo "Movilidad y core").
  - "Desactivar" pide confirmación; si hay reservas, la API avisa cuántas se cancelan.
- **Generar horario** (panel lateral, `generar-horario.*`):
  - Días (con atajos lun-vie, sábado, todos), primer y último ingreso, cada cuántos minutos, coach, cupo por turno, descripción opcional para todas las clases, cuántas semanas repetir y si reemplaza lo existente.
  - Muestra un resumen antes de crear.
  - Los feriados se omiten y la respuesta dice cuáles.
- **"Dejar el día sin clases"**: desactiva todos los turnos del día, previa confirmación.
- **Endpoints:** `GET /api/turnos/configuracion`, crear, editar, desactivar, generar y dejar el día sin clases.
- Las acciones que cancelan reservas reciben un 409 con el detalle. El front lo muestra y reintenta con `confirmarCancelaciones: true` si se acepta.

## Atletas (clientes) — `/atletas`

`src/app/paginas/staff/atletas/`. Staff y admin.

- **Habilitar documento** (`habilitar-atleta.*`):
  - Se busca el documento. Con DNI, el nombre se completa solo; si no se encuentra, se escribe a mano.
  - Si el documento ya es de un atleta habilitado, muestra "Ya está en la lista" con "Ver atleta", que abre su panel de membresía aunque no esté entre las filas cargadas.
  - Luego se eligen tipo de documento, membresía e inicio; el vencimiento se calcula con la API.
  - La membresía se elige en una lista de filas livianas, en dos grupos: "Lunes a viernes" y "Fin de semana y feriados", del más barato al más caro. Cada fila muestra un círculo de selección, el nombre, las clases y semanas, y el precio; el precio por clase va en el título. Se elige como máximo uno por grupo: tocar otro lo reemplaza y tocar el elegido lo quita. Ninguno viene elegido ("Opcional · uno de cada tipo").
  - Con muchos planes, cada grupo muestra unas seis filas y media y se desplaza por dentro: la fila cortada avisa que hay más, y el inicio y "Agregar a la lista" no se alejan.
  - Al elegir planes aparece, por cada uno, una tarjeta pequeña con sus días, cuántas clases por semana da en promedio, su precio, su propio inicio (hoy por defecto) y su vencimiento (`GET /api/membresias/vigencia`). Si el plan empieza a contar otro día (un regular elegido para un sábado empieza el lunes), lo avisa. Con dos planes, el total. Sin ninguno, una línea avisa que se le asigna después desde Membresía.
  - Se envía `POST /api/atletas` con `planes: [{ planId, fechaInicio }]`.
- **Lista de atletas:**
  - Filtros Todos, Pendientes (sin cuenta), Con cuenta y Sin plan; estado Habilitados o Quitados; y búsqueda por nombre o documento.
  - Cada fila muestra plan, clases disponibles y vigencia, con la insignia "Cuenta activa" o "Pendiente".
  - Los quitados muestran "Quitado" y un botón "Habilitar", con confirmación, para volver a la lista.
  - Páginas de 30 que se cargan solas al bajar, dentro de la tarjeta, con "Mostrando 30 de 55".
- **Ficha del atleta** (panel, `ficha-atleta.*`): se abre con el botón de calendario de cada fila (en los quitados, con el de historial). Para reservar por quien llama o no puede usar la web, y para conocer su historia.
  - Arriba, su nombre, documento, "Atleta desde el 12 mar 2026 · hace 9 meses" (`habilitadoEn`, en hora de Perú) y cada plan actual con sus clases disponibles (en rojo si no le quedan).
  - **Reservar:** la tira de días de la semana (no deja ir a semanas pasadas ni elegir días pasados) y los turnos del día con la misma vista del Calendario del atleta (`vistaDeTurno`): Reservar, Cancelar, Asistió o el motivo (Lleno, Sin clases, Fuera de plan, Congelado, Cerrada). Reservar y cancelar piden confirmación con el nombre, el día y la hora.
  - **Próximas:** sus reservas pendientes, de la más cercana a la más lejana, con quién la hizo y de qué plan; "Cancelar" hasta que empieza el turno, y "En curso" después.
  - **Historial:** todas, también las canceladas, de la más reciente a la más antigua, en páginas de 20 que se cargan al bajar.
  - **Planes:** todos los que tuvo (`GET /api/atletas/{id}/membresias?estado=Todos`), del más reciente al más antiguo: nombre, tipo, estado (o "Quitado"), fechas con año, congelamiento, clases usadas y reservadas, precio y fecha de asignación. Los vencidos y quitados se ven más apagados.
  - De un atleta quitado se ven Planes e Historial. Se actualiza en vivo si el atleta reserva o cancela desde su app, o si cambian los cupos.
  - Datos: `GET /api/atletas/{id}/semana` (la semana como la ve el atleta, con la regla de cancelar de recepción), `GET /api/atletas/{id}/reservas`, `POST /api/atletas/{id}/reservas` y `PUT …/reservas/{reservaId}/desactivar`.
- **Membresía del atleta** (panel, `membresia-atleta.*`): ningún plan viene elegido; el botón dice "Elige un plan para asignar" hasta que se elija uno. Con más de cinco planes del tipo elegido, la lista se desplaza por dentro y el inicio y el botón quedan a la vista. Asignar otro plan con inicio y vencimiento, "+1 clase extra", poner la contraseña de quien no tiene correo confirmado (la primera o una nueva; se la dicen en persona y la cambia en "Mi cuenta") y quitar el plan.
  - Debajo del plan actual se listan los que siguen del mismo tipo ("Luego: …", de `AtletaDto.siguientes`).
  - La fecha de inicio se propone al día siguiente de que termina el último plan de ese tipo ("Inicio · al terminar el actual"): dos planes del mismo tipo no se superponen y así los días se suman. Si igual se elige una fecha que se cruza, la API responde con la fecha desde la que puede empezar.
- **Corregir, congelar o quitar un plan** (`gestionar-membresia.*`, dentro del panel de Membresía): se abre con "Corregir, congelar o quitar" bajo el plan actual, o con el botón de ajustes de un plan que sigue, y se vuelve con la flecha. Cuatro bloques:
  - **Corregir:** plan del mismo tipo y fecha de inicio; muestra "Vencería el …" antes de guardar (`vigencia`). Si el plan con que se vendió ya no está en el catálogo, aparece igual como opción.
  - **Congelar:** desde y hasta, o "Aún no sabe cuándo vuelve" (pausa abierta). Con una pausa abierta, pide el último día congelado; con cualquier pausa, "Quitar la pausa".
  - **Clases extra:** "Quitar 1 clase extra" solo si `clasesExtra > 0`.
  - **Quitar el plan:** apagado si tiene clases usadas o reservadas, con el motivo en el título y debajo del botón.
  - Al congelar o quitar la pausa se envían el plan y la fecha que ya tiene, no lo que esté a medio editar en Corregir. Si la API responde 409 por reservas que se cancelarían, se pide confirmación y se repite con `confirmarCancelaciones=true` (`Confirmaciones.conConfirmacion`). Al terminar, el atleta se recarga y el panel vuelve a su vista normal.
- **Endpoints:** `GET /api/atletas`, resumen, `consultar-documento`, habilitar, membresías, `vigencia`, clase extra y quitarla, corregir o congelar (`PUT /api/membresias/{id}`), quitar un plan (`PUT /api/membresias/{id}/estado`), contraseña sin correo y estado.
- **Tiempo real:** `AtletasCambiaron` trae el Id de quien cambió: se pide solo esa persona y se reemplaza su fila (o sale si ya no cumple el filtro), sin perder las páginas cargadas. `PlanesCambiaron` recarga los planes.

## Planes y precios — `/planes`

`src/app/paginas/staff/planes/`. Staff y admin: los dos crean, editan y desactivan planes, sin un permiso aparte.

- Planes agrupados en Regular (lun-vie) y Fin de semana: nombre, clases, semanas y precio.
- **Nuevo / Editar plan** (panel, `formulario-plan.ts`): nombre, tipo, clases, semanas y precio en soles. También desactivarlo.
- **Endpoints:** `GET /api/planes`, crear, editar y cambiar estado.
- **Tiempo real:** `PlanesCambiaron`.

## Gestor de usuarios — `/usuarios`

`src/app/paginas/admin/usuarios/`. Solo administrador; en el menú va en el grupo "Administración". Muestra solo al **personal**: staff, administradores, profesores (coaches) y televisores. Los atletas, que son los clientes, se ven en Atletas.

- **Lista:**
  - Pide `GET /api/usuarios?soloPersonal=true`. Filtros por rol (Administrador, Staff, Profesor, Televisor) y por estado (Activos, Inactivos, Todos). Quien es coach y además atleta sale aquí; quien solo es atleta, no.
  - Búsqueda por nombre, documento o usuario. Páginas que se cargan solas al bajar, dentro de la tarjeta, con "Mostrando N de M".
  - Cada fila muestra sus roles y "Sin cuenta" o "Desactivado".
- **Nuevo usuario / Editar** (panel, `formulario-usuario.*`):
  - **Roles:** se marcan con una tarjeta por rol que explica qué permite.
    - El televisor va siempre solo.
    - Un administrador no puede quitarse su propio rol de Admin.
  - **Datos:**
    - Tipo y número de documento. Al crear, con DNI de 8 dígitos el nombre se completa solo y queda fijo.
    - Al editar, el administrador corrige todo: tipo, documento y nombre, también el que vino de la consulta del DNI. Si cambia el documento, avisa que la persona ingresará con el nuevo y pide confirmación antes de guardar.
    - Nombre, celular y correo.
    - El televisor usa "Usuario del televisor" en vez de documento.
    - Con el rol de administrador aparece además "Usuario (opcional)": puede ingresar con su documento, con ese usuario o con los dos, y basta con uno. Al quitar los roles de televisor y administrador, el usuario se borra.
  - **Contraseña:**
    - Al crear Staff, Admin o Televisor se pone la inicial.
    - Al editar se puede cambiar, y se cierran sus sesiones abiertas.
  - **Activar / Desactivar** el usuario, con confirmación. No aplica a uno mismo.
  - **Coach con clases futuras** (`destino-clases.ts`): al desactivar a un coach, o quitarle el rol al guardar, se piden sus clases futuras. Si tiene, en vez de la confirmación sale una ventana con dos opciones:
    - Trasladarlas a otro coach. Viene elegido el primero libre; los que ya dictan a esa hora se pueden elegir y dicen en cuántas clases se cruzan.
    - Cancelarlas, en rojo: se pierden las clases y se cancelan sus reservas.
- **Endpoints:**
  - `GET/POST /api/usuarios`, `PUT /api/usuarios/{id}`, `/roles`, `/clave` y `/estado` (con `reasignarA` o `cancelarClases` si el coach tiene clases).
  - `GET /api/profesores/{id}/clases-futuras`.
  - Para el DNI, `GET /api/atletas/consulta-documento/{documento}`.
- **Tiempo real:** `AtletasCambiaron` (los atletas también son usuarios): se actualiza solo la fila de esa persona.

## Configuración — `/configuracion`

`src/app/paginas/admin/configuracion/`. Solo el administrador (en el menú, grupo Administración; en celular, en "Más"). La API también limita `/api/feriados` y `/api/frases` al administrador. Dos secciones; la elegida queda en la URL (`?seccion=frases`).

- **Feriados y horarios** (`feriados.*`, `formulario-feriado.ts`):
  - Año con flechas y Activos o Desactivados. Cada fila: fecha, nombre y tres insignias: la atención (cerrado todo el día en rojo, "Atiende hasta las 13:00" en dorado o "Atiende con su horario"), el tipo de día (feriado con plan de fin de semana o día normal con plan regular) y si se repite. Los días ya pasados se ven apagados.
  - "Nuevo día" abre un panel: nombre, fecha, si se repite, tipo de día y atención (Cerrado, Hasta una hora con la hora, o Su horario). Un recuadro explica qué pasa con los turnos de ese día.
  - Tocar una fila la edita. La fecha y si se repite no se editan: se desactiva y se crea otro.
  - Si el cambio cancela reservas, la API responde 409 con cuántas y se pide confirmación (`Confirmaciones.conConfirmacion`). Desactivar avisa que los turnos desactivados no vuelven solos.
- **Frases del televisor** (`frases.*`): campo para agregar (hasta 200 caracteres, con contador). Cada frase se corrige en su fila (Enter guarda, Escape vuelve) y se desactiva; en Desactivadas se reactiva. Desactivar la última avisa que el TV mostrará una de respaldo.
- **Endpoints:** `GET/POST /api/feriados`, `PUT /api/feriados/{id}` y `/estado`; `GET/POST /api/frases`, `PUT /api/frases/{id}` y `/estado`.

## Modo TV — `/tv`

`src/app/paginas/tv/`. Cuenta de televisor, staff y admin. Pensada para el TV del local: lienzo de 1920×1080 que se escala a la pantalla.

- **Cabecera:** logo, fecha, cantidad de turnos, "Ingreso cada N min" solo si todos los ingresos del día van con la misma separación, y reloj grande con segundos. El reloj usa la hora del servidor, no la del equipo.
- **Turnos destacados (tarjetas grandes), de 2 en 2:**
  - Primera página: los turnos actuales, es decir los EN CURSO (con pulso dorado, los 2 más recientes) y el SIGUIENTE. Si ninguno está en curso, SIGUIENTE y MÁS TARDE.
  - Si hay más turnos, una segunda página muestra los próximos 2 (MÁS TARDE). Las páginas se alternan cada 15 s, con un indicador arriba y una entrada suave.
  - Cada uno muestra horario, coach (la letra se achica con nombres largos), la descripción opcional en dorado y la ocupación. Si está en curso, cuántos presentes hay y cuánto falta para terminar. Si no, cuánto falta para el ingreso.
  - **Integrantes:** los presentes van primero. Quien ya tiene asistencia marcada sale en dorado (la ficha completa con el degradado oro del front y un ✓); el resto queda en gris. Si no entran todos, rotan cada 6 s.
  - Un turno pasa a EN CURSO solo: la API revisa cada minuto (`RelojDeTurnos`) y avisa por SignalR cuando empieza o termina.
- **Próximos ingresos:** los turnos programados de hoy que no salen en las tarjetas grandes, de 5 en 5, rotando cada 10 s.
- **Asistentes hoy:** presentes de todas las reservas del día ("1 de 11 reservas"), y el turno más lleno.
- **Frases motivadoras:** rotan cada 9 s.
- **Estados especiales:** día de descanso (sin turnos) y "Jornada finalizada".
- **Franja de controles:** no se ve mientras nadie toca la pantalla, y el cursor se esconde. Al mover el mouse, tocar o presionar una tecla, baja una franja que tapa el encabezado; se oculta sola a los 4 s sin actividad.
  - **Volver al panel** (solo staff y administrador): vuelve a su página de inicio sin cerrar la sesión.
  - **Pantalla completa / Salir de pantalla completa.**
  - **Cerrar sesión**, con confirmación. Al staff y al administrador les avisa que se cierra la sesión de este dispositivo, también en el panel; a la cuenta del televisor, que habrá que volver a ingresar con ella para mostrar las clases.
- **Datos:**
  - Al cargar, `GET /api/tv`.
  - Luego `TvActualizada` por SignalR, y `VerTv` al conectar y reconectar.
  - Sin conexión al hub, consulta `GET /api/tv` cada minuto.
