# CAR Villamonte: pantallas, accesos y flujos

Guía visual del aplicativo para quien lo va a usar o presentar: qué hace cada rol, cómo se entra y qué hay en cada pantalla. Las reglas paso a paso están en [usos-y-flujos.md](https://github.com/MarvinVilcapoma/Api-CarVillamonte/blob/main/docs/usos-y-flujos.md), en el repositorio de la API.

> Copia de [la guía de la API](https://github.com/MarvinVilcapoma/Api-CarVillamonte/blob/main/docs/guia-de-pantallas.md). Las dos se actualizan juntas, con las mismas capturas.

Las capturas salen de una base de prueba: los nombres y documentos no son reales. Capturas y textos actualizados el 22 de diciembre de 2026, con el aplicativo tal como está hoy.

## Contenido

1. [Qué es y quién lo usa](#qué-es-y-quién-lo-usa)
2. [Pantallas de acceso](#pantallas-de-acceso)
3. [Flujo general](#flujo-general)
4. [Paso a paso](#paso-a-paso)
5. [Atleta](#atleta)
6. [Staff (recepción)](#staff-recepción)
7. [Administrador](#administrador)
8. [Coach y televisor](#coach-y-televisor)
9. [Celular y tablet](#celular-y-tablet)
10. [Huecos encontrados](#huecos-encontrados)

## Qué es y quién lo usa

CAR Villamonte es una web de reservas para el centro de entrenamiento: los atletas reservan sus clases y recepción controla los planes y la asistencia. Funciona en el navegador de una computadora, de una tablet o de un celular, y hay una pantalla aparte para el televisor del local.

Cada persona entra con su número de documento y su contraseña. Lo que ve depende de sus roles, y una persona puede tener varios.

| Rol | Quién es | Qué hace en el aplicativo |
|---|---|---|
| Atleta (cliente) | Quien entrena en el centro | Reserva y cancela clases; revisa sus planes, su historial y su cuenta |
| Staff (recepción) | Personal de recepción | Habilita documentos, asigna planes, gestiona planes y precios, arma el horario, toma asistencia y ve los reportes |
| Administrador | Responsable del centro | Todo lo del staff, más el personal, la configuración y la corrección de datos |
| Coach (profesor) | Quien dicta las clases | Ve sus clases y toma asistencia |
| Televisor | Pantalla del local | Muestra las clases del día, los cupos y frases que rotan |

## Pantallas de acceso

Todo empieza en una sola pantalla de acceso con tres modos: Ingresar, Crear cuenta y Olvidé mi contraseña. En computadora, la marca ocupa la mitad izquierda; en celular, la marca va centrada arriba del formulario. Al cambiar entre Ingresar y Crear cuenta, la pestaña dorada se desliza y el formulario entra desde ese lado.

| Pantalla | Qué pide | Qué pasa después |
|---|---|---|
| Ingresar | Documento o usuario, y contraseña | Entra a su página de inicio según su rol |
| Ingresar (televisor) | Usuario del televisor (por ejemplo, `tv-sala`) y contraseña | Abre directamente la pantalla del televisor |
| Crear cuenta | Documento, nombre, correo, celular opcional y la contraseña dos veces | Llega un código de 6 dígitos al correo; al escribirlo, la cuenta queda creada y la sesión iniciada |
| Olvidé mi contraseña | Documento | Llega un código al correo confirmado; con él se pone una contraseña nueva |

- **El código del correo** vence a los 15 minutos, admite 5 intentos y se puede pedir de nuevo.
- **Quien no tiene correo confirmado** no puede recuperar su contraseña por su cuenta: se la pone recepción desde la ficha del atleta.
- **Si recepción ya había habilitado el documento**, la cuenta nueva se une a ese registro y conserva sus planes. Si no, la persona entra como atleta sin plan, y recepción se lo asigna.
- **Cerrar sesión** desde el menú pregunta antes y cierra solo ese dispositivo. **Cerrar todas**, en Mi cuenta, o cambiar la contraseña cierran todas las sesiones de esa persona.
- **La sesión no vence:** se queda abierta hasta cerrarla. Si se configura un límite de días sin uso, se cierra sola pasado ese tiempo (nunca en el televisor).

Página de inicio según el rol: el atleta y el coach llegan al Calendario; el staff y el administrador, al Dashboard; el televisor, a su pantalla.

![Pantalla Ingresar en computadora](capturas/01-acceso-ingresar-escritorio.png)

*Ingresar, en computadora: la marca a la izquierda y el formulario a la derecha.*

<p>
  <img src="capturas/02-acceso-crear-movil.png" alt="Crear cuenta en celular" width="300">
  <img src="capturas/03-acceso-olvide-movil.png" alt="Olvidé mi contraseña en celular" width="300">
</p>

*Crear cuenta y Olvidé mi contraseña, en celular. Al pulsar Continuar llega el código al correo.*

## Flujo general

Una reserva pasa por tres manos: recepción habilita al atleta y arma el horario, el atleta reserva desde su celular, y en el local se marca la asistencia.

```mermaid
flowchart LR
  subgraph R[Recepción · staff]
    R1[Habilita el documento<br>y asigna el plan] --> R2[Arma el horario<br>con Generar horario]
  end
  subgraph A[Atleta]
    A1[Crea su cuenta<br>con el código del correo] --> A2[Reserva su clase<br>usa una del plan] --> A3[Ve su historial<br>asistió o faltó]
  end
  subgraph L[En el local]
    L1[Check-in<br>recepción o coach] --> L2[Televisor<br>clase y asistentes]
  end
  R2 --> A1
  A2 --> L1
  L1 --> A3
```

Cada reserva usa una clase del plan. Si el atleta no tiene correo, recepción le pone la contraseña en lugar del paso "Crea su cuenta". El staff y el administrador ven el resultado de todo esto en los reportes por fechas.

## Paso a paso

Cómo se usa el aplicativo de principio a fin, en el orden en que pasa en el local. Cada paso dice quién lo hace y en qué pantalla.

### 1. Puesta en marcha (una sola vez)

1. **Quien instala la API** configura el primer administrador: `PrimerAdmin:Clave` y su documento (`PrimerAdmin:Documento`), un usuario (`PrimerAdmin:Usuario`) o los dos. Al arrancar, la API lo crea si todavía no hay ningún administrador.
2. **El administrador** ingresa con ese documento y, en **Gestor de usuarios**, crea al personal: staff, coaches y la cuenta del televisor (por ejemplo, `tv-sala`). Conviene crear desde ya un segundo administrador: si uno olvida su contraseña, el otro le pone una nueva (ver [Recuperar el acceso](#9-recuperar-el-acceso)).
3. **El administrador**, en **Configuración**, revisa los feriados del año (los nacionales ya vienen cargados), agrega los días con horario especial y escribe las frases del televisor.
4. **Recepción**, en **Planes y precios**, arma el catálogo: nombre, tipo (Lunes a viernes o Fin de semana), clases, semanas y precio.
5. **Recepción**, en **Gestión de clases**, pulsa **Generar horario**: elige los días, el primer y el último ingreso, cada cuántos minutos entra un grupo, el coach y el cupo. Los turnos sueltos se agregan con **Nuevo turno**.
6. En el televisor del local se ingresa con su usuario: la pantalla queda fija y se actualiza sola.

### 2. Inscribir a un atleta

1. La persona llega a recepción y paga su plan. El pago no se registra en el aplicativo: el precio solo indica cuánto se cobra.
2. **Recepción**, en **Atletas**, escribe el documento en **Habilitar documento**. Con DNI, el nombre llega solo de RENIEC; con carné de extranjería o pasaporte, se escribe.
3. Elige el plan en las tarjetas. La vigencia se calcula sola. Si ya tiene un plan del mismo tipo, el nuevo se propone para empezar cuando termine el actual.
4. El atleta queda en la lista con su plan. Si tiene correo, crea su cuenta él mismo (paso 3); si no, recepción pulsa **Poner contraseña** en su panel de membresía y se la dice.

Si la persona creó su cuenta antes de pasar por recepción, ya aparece en Atletas con el filtro **Sin plan**: solo falta asignarle el plan.

### 3. El atleta crea su cuenta

1. En **Crear cuenta**, escribe su documento, nombre, correo, celular (opcional) y la contraseña dos veces.
2. Le llega un código de 6 dígitos al correo. Lo escribe y entra directo a su Calendario.
3. Si recepción ya lo había habilitado, la cuenta se une a ese registro y ve su plan; si no, entra sin plan hasta que recepción se lo asigne.

### 4. Reservar y cancelar

1. **El atleta**, en **Calendario**, elige el día y pulsa **Reservar** en un turno con cupo. La clase queda apartada de su plan y el cupo baja en todas las pantallas al instante.
2. Para cancelar, pulsa **Cancelar** en el Calendario o en **Mis reservas**. Se puede hasta que el turno empieza, y la clase vuelve a su plan.
3. **Si el atleta llama a recepción**, el staff abre su **ficha** (botón de calendario en Atletas) y, en la pestaña **Reservar**, reserva o cancela por él con las mismas reglas.

### 5. El día de la clase

1. **El televisor** muestra la clase en curso y la siguiente con sus asistentes, y los próximos ingresos.
2. **Recepción o el coach**, en **Check-in**, eligen el turno (**Ir a en curso** salta al que está pasando) y marcan a cada atleta que llegó, o pulsan **Asistieron todos**.
3. **Quien llega sin reserva:** recepción lo busca en el Check-in y pulsa **Agregar y marcar**. Solo en los turnos de hoy; si no le quedan clases, queda marcado "sin saldo".
4. Al marcar la asistencia, la clase pasa de reservada a usada.

### 6. Después de la clase

1. **El atleta** ve en **Mis reservas → Historial** si asistió o faltó. Una falta también gasta la clase.
2. **Recepción y el administrador** revisan en el **Dashboard** la asistencia real del día y, en **Reportes por fechas**, la ocupación, la asistencia por atleta y los **planes por vencer**, para avisar a quien debe renovar. El Excel de clases baja hasta 6 meses.

### 7. Renovar el plan

1. Cuando el atleta paga el siguiente plan, recepción abre su panel de **Membresía** y lo asigna. Si el actual sigue vigente, el nuevo empieza al día siguiente de que termina, y el atleta lo ve como "Luego: …" en su tarjeta.
2. Las clases que no usó vencen con su plan y no pasan al siguiente.
3. La pestaña **Planes** de la ficha muestra todos los planes que tuvo y desde cuándo es atleta.

### 7 bis. Corregir, congelar o quitar un plan

En **Atletas**, recepción abre el panel de **Membresía** y pulsa **Corregir, congelar o quitar** en el plan actual, o el botón de ajustes de un plan que sigue. Se abre, en el mismo panel:

1. **Corregir:** cambiar el plan o la fecha de inicio, si se eligió mal. Antes de guardar muestra en qué fecha vencería. Con clases usadas o reservadas, solo se cambia a un plan con clases suficientes.
2. **Congelar:** por viaje o lesión, desde un día hasta otro, o sin fecha de regreso si aún no se sabe. En esos días no puede reservar, y el vencimiento se corre los días del plan que estuvo congelado. Con una pausa abierta, luego se pone el último día congelado; también se puede quitar la pausa, y el vencimiento vuelve al de antes.
3. **Quitar 1 clase extra:** aparece solo si el plan tiene clases extra, para deshacer una sumada por error.
4. **Quitar este plan:** para un plan asignado por error. Solo si no tiene clases usadas ni reservadas; si las tiene, el botón explica por qué no se puede. Queda en su historial como quitado.

Si un cambio cancelaría reservas (por ejemplo, congelar días que ya tenía reservados), el aplicativo dice cuántas y pide confirmación. Cada clase cancelada vuelve a su plan.

### 8. Cambios en el horario

1. **Mover o corregir un turno:** en Gestión de clases, **Editar** (solo si aún no empieza). El cupo no puede quedar por debajo de las reservas que ya tiene.
2. **Dejar un día sin clases:** en Gestión de clases, **Dejar el día sin clases**. Se cancelan las reservas y cada atleta recupera su clase; el aplicativo pide confirmación y dice cuántas son.
3. **Feriado o cierre temprano:** el administrador lo agrega en **Configuración**. Si cierra todo el día o desde una hora, los turnos afectados se cancelan con confirmación.
4. El atleta ve el cambio al instante si tiene la app abierta; todavía no recibe un aviso (ver [huecos](#huecos-encontrados)).

### 9. Recuperar el acceso

| Quién olvidó su contraseña | Qué hace |
|---|---|
| Atleta o coach con correo confirmado | **Olvidé mi contraseña** en la pantalla de acceso: le llega un código y pone una nueva |
| Atleta o coach sin correo confirmado | Recepción le pone una nueva desde su panel de membresía (atleta) o el administrador desde el Gestor (coach) |
| Staff, otro administrador o el televisor | El administrador le pone una nueva en el **Gestor de usuarios**. Si usan "Olvidé mi contraseña", el mensaje les dice que contacten con el administrador o con soporte |
| El único administrador | No hay salida desde el aplicativo: quien administra el servidor pone `PrimerAdmin:RestablecerClave = true` con su usuario (o documento) y una clave nueva, y reinicia la API. Luego quita esos valores y el administrador cambia la clave en **Mi cuenta** |

### 10. Dar de baja

1. **Atleta que deja el centro:** recepción pulsa **Quitar** en su panel de membresía. Se cancelan sus reservas futuras y deja de poder ingresar; sus planes e historial se conservan y se ven en su ficha. Con **Volver a habilitar** regresa.
2. **Coach que se va:** el administrador lo desactiva en el Gestor de usuarios. Si tiene clases futuras, elige trasladarlas a otro coach o cancelarlas.
3. **Personal:** el administrador desactiva la cuenta en el Gestor; sus sesiones se cierran al instante.

## Atleta

El atleta tiene tres pantallas: Calendario, Mis reservas y Mi cuenta. Arriba de las dos primeras ve siempre su plan: cuántas clases usó, cuántas tiene reservadas y hasta cuándo vence. Si ya tiene el siguiente plan del mismo tipo, aparece debajo ("Luego: …").

- **Calendario semanal:** en computadora, una rejilla con los días en columnas y las horas de ingreso en filas. En celular, un día a la vez con sus clases en lista. Cada clase muestra al coach, los cupos libres y un botón según su estado: Reservar, Cancelar, Asistió, Reservado, Lleno o Sin plan.
- **Reglas al reservar:** solo días dentro de la vigencia de su plan, con clases disponibles y cupo. El plan Regular sirve de lunes a viernes; el de fin de semana, para sábados, domingos y feriados.
- **Reglas al cancelar:** el botón Cancelar aparece solo mientras la clase no ha empezado y no tiene la asistencia marcada, y se apaga solo cuando empieza aunque la página siga abierta. Si ya asistió, la clase dice "Asistió"; si ya empezó o pasó, no se puede cancelar.
- **Mis reservas:** las próximas clases (con Cancelar cuando todavía se puede) y el historial, con filtro por fechas y por Asistió / No asistió.
- **Mi cuenta:** se abre al tocar su nombre o su avatar. Muestra su perfil y sus planes, y deja cambiar el celular, el correo (con código de confirmación) y la contraseña. En **Tus sesiones abiertas** ve en qué dispositivos ingresó, con su último uso, y puede cerrar cualquiera o todas.

![Calendario semanal del atleta](capturas/04-atleta-calendario-escritorio.png)

*Calendario semanal: arriba, el plan del atleta; abajo, la rejilla de la semana.*

![Mis reservas](capturas/05-atleta-mis-reservas-escritorio.png)

*Mis reservas: las próximas clases, que todavía se pueden cancelar, y el historial con Asistió o No asistió.*

<img src="capturas/06-atleta-mi-cuenta-movil.png" alt="Mi cuenta en celular" width="300">

*Mi cuenta, en celular.*

<img src="capturas/21-movil-atleta-calendario.png" alt="Calendario del atleta en celular" width="300">

*Calendario en celular: un día a la vez, con el rango de la semana siempre en su propio renglón.*

## Staff (recepción)

Recepción trabaja en cinco pantallas, más el Calendario, donde puede abrir cualquier clase para ver sus asistentes.

| Pantalla | Para qué sirve |
|---|---|
| Dashboard | Resumen de hoy: clases, reservas, asistencia real, ocupación y la lista de turnos del día. En **Reportes por fechas**, la ocupación, la asistencia por atleta, los planes por vencer y el Excel |
| Check-in | Elegir el turno y marcar quién llegó; agrega a quien llega sin reserva |
| Gestión de clases | Crear o editar turnos uno por uno, generar el horario de varias semanas o dejar un día sin clases |
| Atletas (clientes) | Habilitar un documento, asignar planes, sumar una clase extra, corregir, congelar o quitar un plan ya asignado y poner la contraseña de quien no tiene correo. Un plan nuevo del mismo tipo se propone para empezar cuando termina el actual. Con el botón de calendario, abrir la ficha del atleta: reservar o cancelar por él, sus planes de siempre y su historial |
| Planes y precios | Crear, editar y desactivar los planes del catálogo |

- **Habilitar un documento:** con DNI, el nombre se completa solo desde RENIEC. Luego se elige el plan en una lista agrupada en Lunes a viernes y Fin de semana: uno de cada grupo, o los dos, y se quita tocándolo de nuevo. Abajo, cada plan elegido tiene su propio inicio (el de fin de semana puede empezar otro día) y su vencimiento, que se calcula solo; con dos planes, el total.
- **Generar horario:** se eligen los días, el primer y el último ingreso, cada cuántos minutos entra un grupo (30, 45 o 60), el coach y el cupo. Cada clase dura 80 minutos, según la configuración del local.
- **Ficha del atleta:** en Atletas, el botón de calendario de cada fila abre su ficha. Arriba, desde cuándo es atleta ("Atleta desde el 12 mar 2026 · hace 9 meses"), sus planes y las clases que le quedan. En **Reservar** se elige el día y aparecen los turnos como los ve el atleta: Reservar, Cancelar o el motivo por el que no se puede (lleno, sin clases, fuera de vigencia…). **Próximas** lista sus reservas que vienen, con Cancelar, y **Historial**, todas, con asistió, no asistió o cancelada. **Planes** muestra todos los que tuvo, también los vencidos y quitados, con sus fechas, clases usadas, precio y cuándo se asignó. De un atleta quitado se ven Planes e Historial.
- **Planes y precios:** todo el staff y los administradores los gestionan; no hace falta un permiso aparte. Cambiar un precio solo afecta a las próximas asignaciones.
- **Todo se actualiza en tiempo real:** una reserva hecha desde un celular aparece al instante en el Check-in, el Dashboard y el televisor.

![Dashboard de hoy](capturas/07-staff-dashboard-escritorio.png)

*Dashboard: el resumen del día para recepción.*

![Check-in](capturas/08-staff-checkin-escritorio.png)

*Check-in: se elige el turno y se marca a quien llegó.*

![Gestión de clases](capturas/09-staff-gestion-escritorio.png)

*Gestión de clases: los turnos del día, con Generar horario y Nuevo turno.*

![Habilitar documento con plan](capturas/10-staff-atletas-habilitar-escritorio.png)

*Atletas: habilitar un documento con un plan regular y uno de fin de semana.*

![Planes y precios](capturas/11-staff-planes-escritorio.png)

*Planes y precios: el catálogo de membresías.*

![Ficha del atleta](capturas/18-staff-ficha-atleta-escritorio.png)

*Ficha del atleta, pestaña Reservar: recepción reserva o cancela por él, con los turnos como los ve el atleta.*

<img src="capturas/19-staff-ficha-planes-movil.png" alt="Ficha del atleta, pestaña Planes, en celular" width="300">

*Pestaña Planes, en celular: todos los planes que tuvo, con fechas, clases usadas, precio y cuándo se asignó.*

![Corregir, congelar o quitar un plan](capturas/22-staff-membresia-corregir-escritorio.png)

*Membresía → Corregir, congelar o quitar: corregir el plan o la fecha, congelar y, más abajo, quitar el plan.*

## Administrador

El administrador ve todo lo del staff y suma tres cosas: el Gestor de usuarios, la Configuración y la corrección de datos.

- **Gestor de usuarios:** lista solo al personal (staff, administradores, coaches y televisores); los clientes están en Atletas. Desde aquí crea usuarios, les da roles, les pone contraseña y activa o desactiva cuentas. Lo que cada uno puede hacer viene con su rol.
- **Coach con clases futuras:** al desactivarlo o quitarle el rol, pide elegir entre trasladar sus clases a otro coach (primero los libres a esas horas) o cancelarlas (se pierden y se cancelan sus reservas).
- **Configuración:** dos secciones.
  - **Feriados y horarios:** los días especiales de cada año, con flechas para cambiar de año. Cada uno dice si se cierra todo el día, si se atiende hasta cierta hora o con su horario; si es feriado (plan de fin de semana) o un día normal (plan regular), y si se repite cada año. Con "Nuevo día" se agrega uno, y tocándolo se edita o se desactiva.
  - **Frases del televisor:** se agregan, se corrigen en la misma fila y se desactivan o reactivan. El televisor cambia al instante.
- **Corrección de datos:** solo el administrador puede corregir el documento y el nombre de una persona, aunque el nombre venga de RENIEC. Si cambia el documento, la persona ingresa desde entonces con el nuevo, y conserva sus reservas y planes. Hoy se hace desde el Gestor para el personal; para los atletas falta la pantalla (ver [huecos](#huecos-encontrados)).
- **Reportes por fechas (también el staff):** atajos de Hoy, 7 días, 30 días, Este mes y Mes pasado, o un rango propio. Tres vistas: ocupación por día, asistencia por atleta y planes por vencer. El Excel de clases descarga hasta 6 meses.

![Editar usuario en el Gestor](capturas/12-admin-usuarios-editar-escritorio.png)

*Gestor de usuarios: el panel Editar usuario, con los roles y los datos.*

![Reportes por fechas](capturas/13-admin-reportes-escritorio.png)

*Dashboard, vista Reportes por fechas (también la ve el staff).*

![Configuración](capturas/20-admin-configuracion-escritorio.png)

*Configuración: feriados y horarios especiales del año, y las frases del televisor en la otra pestaña.*

## Coach y televisor

El coach usa el aplicativo para ver sus clases y tomar asistencia; el televisor solo muestra información y no se toca.

- **Coach:** entra con su documento al Calendario, donde sus clases aparecen marcadas. En Check-in toma la asistencia de sus turnos, igual que recepción. Si el coach también entrena, se le agrega el rol de atleta y ve además Mis reservas.
- **Televisor:** su cuenta usa un usuario (por ejemplo, `tv-sala`) en vez de documento, y no puede tener otros roles. Muestra la clase en curso y la siguiente con sus asistentes, los próximos ingresos, los asistentes de hoy y frases que rotan. Se adapta al tamaño del televisor y se actualiza solo.
- **Modo TV desde recepción:** el staff y el administrador también pueden abrirlo con el botón Abrir modo TV del menú.
- **Controles del televisor:** al mover el mouse o tocar la pantalla aparece arriba una franja con Volver al panel (solo staff y administrador), Pantalla completa y Cerrar sesión. Se oculta sola a los pocos segundos, para que no tape las clases.

<img src="capturas/14-coach-checkin-movil.png" alt="Check-in del coach en celular" width="300">

*Check-in del coach, en celular.*

![Pantalla del televisor](capturas/15-tv.png)

*Televisor, en 1920 × 1080: la clase en curso y la siguiente con sus asistentes, los próximos ingresos, los asistentes de hoy y una frase.*

## Celular y tablet

El aplicativo se adapta a cuatro tamaños de pantalla. Se revisó en 360, 390, 768, 1024 y 1366 px de ancho, sin que nada se salga de la pantalla.

| Ancho de pantalla | Menú | Contenido |
|---|---|---|
| 1280 px o más (computadora) | Menú lateral completo; se puede contraer a íconos | Tablas y rejilla semanal |
| 1024 a 1279 px (laptop) | Menú lateral contraído a íconos; se expande con ☰ | Tablas y rejilla semanal con más ancho |
| 901 a 1023 px (tablet) | Menú en un panel que se abre con ☰ | Tablas y rejilla semanal |
| Hasta 900 px (celular o tablet vertical) | Barra inferior con hasta 5 accesos y Más, que abre el menú completo | Las tablas pasan a listas y el calendario muestra un día a la vez |

En celular, el avatar de arriba a la derecha abre Mi cuenta, y los formularios se abren en paneles que ocupan toda la pantalla.

<p>
  <img src="capturas/16-movil-admin-gestion.png" alt="Gestión de clases en celular" width="300">
  <img src="capturas/17-movil-menu-mas.png" alt="Menú Más en celular" width="300">
</p>

*Gestión de clases en celular, con los siete días en una fila y la barra inferior. El botón Más abre el menú completo, con el modo TV y la cuenta.*

## Huecos encontrados

Revisión del 22 de diciembre de 2026, recorriendo cada flujo de punta a punta en el aplicativo y en la API. Los que se resuelvan se borran de aquí y de [PENDIENTES.md](https://github.com/MarvinVilcapoma/Api-CarVillamonte/blob/main/PENDIENTES.md).

| N.º | Hueco | Qué pasa hoy | Propuesta |
|---|---|---|---|
| 1 | **Corregir el nombre o el documento de un atleta** | La API lo permite (staff el nombre, administrador también el documento), pero no hay pantalla: el Gestor solo lista al personal | Agregarlo en la ficha del atleta |
| 2 | **Aviso al atleta** si su turno cambia de hora o se cancela | Solo se entera si tiene la app abierta | Correo, WhatsApp o notificación (F13 en PENDIENTES) |
| 3 | **El atleta no ve los planes y precios** | La tarjeta "Sin plan de fin de semana" solo dice "Pídelo en recepción" | Lista de planes para el atleta (F10 en PENDIENTES) |
| 4 | **Correo sin autorizar en Brevo** | Si el correo no sale, nadie puede crear su cuenta solo ni recuperar su contraseña | Autorizar las IP en Brevo antes de abrir al público. Mientras tanto, recepción pone la contraseña |

Resuelto el 24 de diciembre: el único administrador que olvida su contraseña la recupera con `PrimerAdmin:RestablecerClave` en la configuración del servidor, y "Olvidé mi contraseña" le dice al personal (staff, administradores) que contacte con el administrador o con soporte, aunque escriba su usuario.

Resuelto el 22 de diciembre: un plan asignado por error ya se corrige, se congela o se quita desde el panel de Membresía ([paso 7 bis](#7-bis-corregir-congelar-o-quitar-un-plan)).

Revisado y sin hueco: quitar a un atleta libera sus reservas futuras; una falta gasta la clase; el cupo de un turno no baja de sus reservas; un plan nuevo del mismo tipo no se superpone; quien crea su cuenta sin pasar por recepción aparece en el filtro Sin plan.
