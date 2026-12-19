# Vivalta · Asistente de captación (PROPIETARIOS) · concepto GOSELL

Asistente INMA de la línea de propietarios (captación de viviendas para vender).

- **Instancia n8n:** `https://n8n-vivalta.serversvisionarius.com`
- **Chatwoot:** `https://vivalta-panel.serversvisionarius.com`, cuenta **3 (Vendedores)**,
  bandeja **7** (WhatsApp `+34960329221`). Automatización de Chatwoot `INMA propietarios`
  → webhook del agente. Los avisos internos (a José Luis y a Jaime) salen por la cuenta 1 con la plantilla
  `aviso_interno`.
- **CRM:** `https://crm.vivalta.serversvisionarius.com/api/v1` (documentación en `/api/v1/docs`).
- **Workflows del asistente** (los únicos que se han tocado o se tocarán):

| Workflow | ID | Qué hace | Cambio del 16/12/2026 |
|---|---|---|---|
| `PROPIETARIOS · Agente` | `7fdXD6AXrgqejJ1p` | INMA: contesta por WhatsApp, propone horas, agenda y avisa a José Luis | Enlace del calendario, llama a «Tras el turno», llamadas de 20 min y retoques del prompt |
| `PROPIETARIOS · Entrada` | `M7ieh79SYC9B3HwK` | Crea el contacto y manda la bienvenida `bienvenida_gosell` | Sin cambios (el freno «Sin repetir» es del 9/12) |
| `PROPIETARIOS · Leads del CRM` | `TuL5s9jbDuX78Uzm` | Cada 10 min, bienvenida a los leads nuevos del CRM | **Arreglado**: ya no vuelve a coger un lead procesado |
| `PROPIETARIOS · Huecos llamada` | `8m2sxB0bpH30T6JZ` | Horas libres de José Luis en Mobilia | Llamadas de 20 min y días bloqueados |
| `PROPIETARIOS · Agendar llamada` | `GfKquccAaPft05fD` | Crea, cambia o anula la llamada en Mobilia | 20 min, días bloqueados; guarda la llamada y la apunta en el CRM; al cambiar o anular borra la tarea anterior (19/12) |
| `PROPIETARIOS · Aviso` | `97aZLpCbrnTa4MZI` | Avisos a José Luis | Menos WhatsApps; todo queda en el CRM |
| `PROPIETARIOS · Leer adjunto` | `iK6LFwdQoYsKdLw1` | Transcribe audios y describe fotos | Sin cambios |
| `PROPIETARIOS · Etapa CRM` | `mBvQf7QNwyk8hrfO` | El único que escribe en los leads del CRM | **Ampliado y conectado**; desde el 19/12 apunta también el resultado de la llamada |
| `PROPIETARIOS · Tras el turno` | `Z7Tq8L5OajYLbC0u` | Después de cada respuesta de INMA: fase y ficha del CRM | **Nuevo** |
| `PROPIETARIOS · Recogedor` | `8gXa9jrv3fKvx0sb` | Relanza los mensajes que se quedan sin respuesta | **Nuevo** |
| `PROPIETARIOS · Calendario` | `iwTho6DndDV28y2L` | Enlace «añadir a mi calendario» de la llamada | **Nuevo** |
| `PROPIETARIOS · Recordatorios` | `qULFLxMyVmSWrpDN` | Recordatorio al propietario y pregunta a José Luis después de la llamada | **Nuevo**; desde el 19/12 mira si la llamada está «Finalizado» en Mobilia |
| `PROPIETARIOS · Tareas en Mobilia` | `UbRhE9QfeG5DoCAu` | Devuelve las tareas de llamada de José Luis en Mobilia (lo usa `Recordatorios`) | **Nuevo** (19/12) |
| `PROPIETARIOS · Resultado llamada` | `5MiAUYmQqGS3Lmmw` | Página donde José Luis marca cómo fue la llamada | **Nuevo**; desde el 19/12 con un botón por cada resultado del CRM |
| `PROPIETARIOS · Seguimientos` | `OLvtr6Lt3sVszy38` | Seguimientos a quien no contesta y a quien se queda a medias | **Nuevo** |

El resto de escenarios de la instancia (alquiler, compradores, Venta inteligente, la cuenta 1…) no se han tocado.

## Cambios del 16/12/2026 (feedback de José Luis y Joshua)

Se revisaron la grabación del grupo del 9 al 16/12, los vídeos y el audio de José Luis del 11/12, las capturas de
Joshua y la API del CRM. De ahí salió una lista: U1 y A1-A13 para captación, C para el CRM y J para otros asistentes.
Está hecho todo lo de captación. Lo de los otros asistentes (J) no se toca sin confirmación, y lo que la API del CRM no
permite (C) está en «Pendiente», al final de esta sección.

### U1. Dos conversaciones sin respuesta desde el 12/12

El 12/12 OpenAI retiró `gpt-5` y el agente falló hasta que se cambió el modelo esa tarde. Dos propietarios se quedaron
sin respuesta:

- A una ya no se le podía escribir sin plantilla (habían pasado más de 24 h). Se avisó a José Luis para que la llame y
  su lead pasó a «SEG- (templado)» con próximo seguimiento ese día.
- El otro decía que era un error, y José Luis ya lo había descartado.

Las dos conversaciones quedaron marcadas como leídas para que el recogedor no las relance.

### A1. Recogedor (`PROPIETARIOS · Recogedor`, cada 5 minutos)

Mira las conversaciones de la bandeja 7 cuyo último mensaje es del propietario y lleva más de 6 minutos sin respuesta
(hasta 72 h):

- Se salta las que tienen el atributo `bot` en `Off` y las que INMA está contestando en ese momento.
- Si INMA no ha leído el mensaje, se lo vuelve a pasar como si acabara de llegar: como mucho 2 veces por mensaje, con
  4 minutos entre intentos y 5 conversaciones por pasada.
- Avisa a Jaime, una vez por mensaje, si tras 2 intentos sigue sin respuesta, si han pasado más de 23 h (luego ya no se
  puede escribir sin plantilla) o si INMA leyó un mensaje con texto y no contestó.
- Lleva la cuenta en `inma_recogedor`.

### A2-A5 y A11. El CRM se mueve con la conversación

Todo lo que INMA escribe en el CRM pasa por `PROPIETARIOS · Etapa CRM`, con estas reglas:

- **Fase, solo hacia delante:** Sin contactar → WS enviado → SEG- (templado) → LL. fijada, además de Descartado.
- «Interesante (caliente)», «Cita Personal - VAL» y «Captado» los lleva José Luis: INMA no les cambia la fase ni los
  descarta. Tampoco toca los leads «Anteriores».
- De Descartado solo se sale si el propietario agenda una llamada. Si anula la llamada, LL. fijada vuelve a SEG.
- **Ficha:** nunca pisa un campo que haya cambiado una persona en el CRM (lo mira en el historial del lead) ni borra
  datos. La dirección solo se rellena si está vacía. La población y la provincia sí se corrigen, porque las del
  formulario salen de la conexión del propietario. La cualificación de descarte, solo si está vacía.
- **Llamada fijada:** se pone al agendar o cambiar la llamada. Al anularla, solo se vacía si sigue siendo la anulada.
- **Próximo seguimiento:** solo si está vacío o ya ha pasado.
- Encuentra los leads con el buscador del CRM. Desde el 19/12 también encuentra los teléfonos guardados con espacios,
  puntos o +34, pero devuelve además los que contienen esas cifras: solo se usan los que acaban en los mismos 9
  dígitos. Si no encuentra nada, los busca en la lista completa.

Quién lo llama y qué queda en el CRM:

| Cuándo | Qué queda en el CRM |
|---|---|
| El propietario contesta (`Tras el turno`) | Sin contactar o WS enviado → **SEG- (templado)** |
| Después de cada respuesta de INMA (`Tras el turno`) | **Ficha**: dirección, población, provincia, tipo, habitaciones, baños, ascensor, terraza, jardín, balcón, estado, año de reforma, motivo (categoría y detalle), precio objetivo y plazo |
| Agenda o cambia la llamada (`Agendar llamada`) | **LL. fijada** y `llamada_fijada` con la fecha y la hora |
| Anula la llamada (`Agendar llamada`) | Vuelve a **SEG- (templado)** y se vacía `llamada_fijada` |
| «No le interesa», «es un error», «no he pedido nada» (`Aviso`) | **Descartado**, cualificación «Nos descarta» y el motivo |
| Es una inmobiliaria o un agente (`Aviso`) | **Descartado**, cualificación «Descartado» y el motivo |
| Prefiere WhatsApp, pide una hora fuera de horario, no se pudo agendar o pide hablar ya (`Aviso`) | **SEG- (templado)**, próximo seguimiento ese día y una nota |
| La ficha o «añade a la ficha» (`Aviso`) | Una nota en el historial del lead |
| José Luis marca cómo fue la llamada (`Resultado llamada`) o la pone «Finalizado» en Mobilia (`Recordatorios`) | `resultado_llamada` (desde el 19/12): ver «Lo nuevo del CRM» |

La ficha la saca `gpt-5.4-mini` de la conversación que ha visto INMA, con los audios transcritos y las fotos
descritas, y solo con lo que dice el propietario. Las simulaciones (`prueba`) calculan los cambios, pero no escriben
en el CRM.

**Leads actuales:** la lista para ponerlos al día según sus conversaciones (8 a SEG- (templado) y 11 a Descartado) se
aplicó el 18/12, después de volver a mirar cada lead: 16 cambios. Los otros 3 ya los había movido INMA al contestar al
seguimiento (dos a LL. fijada y uno a SEG).

### A6 y A7. Llamadas de 20 minutos y días bloqueados

- Las llamadas son de 20 minutos, de lunes a viernes: 13:00, 13:20, 13:40, 16:00, 16:20 y 16:40 (6 al día).
- Una hora que no cae en una de esas (por ejemplo, las 13:10) cuenta como ocupada: INMA ofrece las más cercanas.
- **Cómo bloquea José Luis un día**, en su agenda de Mobilia o en su Google Calendar, que se sincroniza con Mobilia:
  - con una tarea de **día completo**;
  - o con una tarea **sin hora de fin** cuyo asunto empiece por «Sin llamadas», «Bloqueo», «Vacaciones» o «Festivo».
- Cualquier tarea con hora de fin bloquea desde su inicio hasta su fin, también si dura varios días. Una tarea sin
  hora de fin ocupa solo una llamada.

### A8. Recordatorio de la llamada (`PROPIETARIOS · Recordatorios`, cada 10 minutos)

- Si la llamada se agendó otro día, o al menos 5 h antes, se manda la plantilla `recordatorio_llamada` entre 3 h y
  45 min antes de la llamada, y solo entre las 8:00 y las 21:00. Dice: «Hola María, te recuerdo que hoy a las 16:20 te
  llama José Luis…» y lleva el botón «Necesito cambiar la hora».
- Antes se comprueba en el CRM. No se manda si el lead está descartado, si la llamada fijada ya no está o es otra hora,
  o si ya hay una llamada apuntada desde que se agendó.
- El recordatorio queda en la memoria de INMA: si el propietario contesta, la conversación sigue con normalidad.

### A13. Cómo fue la llamada (`Recordatorios` y `PROPIETARIOS · Resultado llamada`)

- Después de cada franja le llega a José Luis un solo WhatsApp con las llamadas de esa franja y un enlace por llamada:
  a las 14:30 el de la franja de las 13:00 y a las 17:30 el de la de las 16:00. Si la llamada no es de una franja, una
  hora después.
- No se pregunta por las llamadas que José Luis ya ha apuntado él en el CRM, ni por las de los leads a los que ya ha
  cambiado la fase o la cualificación.
- El enlace (`/webhook/resultado-llamada?t=…`) abre una página con un cuadro para un comentario y un botón por cada
  resultado de llamada del CRM (desde el 19/12; antes «Aplazada» y «No se hizo» iban en el mismo botón):
  - **✅ Hecha:** evento de llamada saliente «Contesta» en el CRM y resultado «Realizada».
  - **📵 No contesta:** evento de llamada «No contesta» y resultado «No contesta». El lead vuelve a SEG- (templado), se
    vacía la llamada fijada y el próximo seguimiento pasa al siguiente día laborable.
  - **🕓 Aplazada** y **❌ No se hizo:** lo mismo que «No contesta», con una nota en vez del evento y el resultado
    «Aplazada» o «No se hizo».
- Si se vuelve a abrir una llamada ya marcada, la página dice «Ya está marcada».
- Las llamadas de prueba y las de propietarios que no están en el CRM no escriben nada en el CRM.
- Desde el 19/12, si José Luis marca la tarea como «Finalizado» en Mobilia, no hace falta el enlace: ver
  «Arreglos del 19/12/2026», punto 3.

### A9. Añadir la llamada al calendario (`PROPIETARIOS · Calendario`)

Al agendar o cambiar la llamada, después de la confirmación sale un mensaje aparte con un enlace
(`/webhook/llamada-gosell?t=…`):

- En iPhone, iPad o Mac abre un archivo `.ics` con aviso 30 minutos antes.
- En el resto abre Google Calendar con la llamada ya rellenada.
- Si la llamada se ha anulado, el enlace lo dice.

Lo añade el nodo `Partir mensajes` del agente ([`agente_partir_mensajes.js`](agente_partir_mensajes.js)), no la IA.

### A10 y A11. Seguimientos (`PROPIETARIOS · Seguimientos`, de lunes a viernes de 10:07 a 18:07, cada hora)

- **No contestó a la bienvenida:** a los 2 días se le manda la plantilla `seguimiento_gosell`. Si sigue sin contestar,
  la misma plantilla 5 días después. Nunca más de dos. Solo si la bienvenida llegó; si falló, hay que llamarle.
- **Contestó pero no fijó llamada:** a los 3 días sin movimiento, `gpt-5.5` lee la conversación y solo si mostró
  interés y no hay llamada cerrada se le manda `retomar_gosell`, una sola vez. No se manda si dijo que no, que ya ha
  vendido, que es una inmobiliaria o que no le escriban, si ya habló con José Luis o si solo hay respuestas automáticas.
- Solo se escribe a leads que cumplen todo esto:
  - en Sin contactar, WS enviado o SEG- (templado), sin cualificación ni llamada fijada;
  - sin llamada agendada, y sin ningún aviso de los últimos 7 días que tenga que resolver José Luis (otra hora,
    prefiere WhatsApp, pide hablar…);
  - con el bot encendido y el último mensaje de hace entre 2 y 45 días;
  - sin nada hecho por José Luis en el lead: llamada, cita, visita o cambio de fase o de cualificación.
- Se dejan fuera las personas con más de dos conversaciones (las del incidente del 8/12, ver abajo).
- Como mucho 10 seguimientos por pasada. Cada envío queda en `inma_seguimientos`, en la memoria de INMA y como nota en
  el CRM.

### A12. Menos avisos a José Luis (`PROPIETARIOS · Aviso`)

- «Añade a la ficha» y «no le interesa» ya no le llegan por WhatsApp: van solo al CRM, como nota o descarte.
- La ficha del propietario le llega como mucho una vez cada 24 h por conversación, y el resto de motivos una vez cada
  2 h.
- Lo que no sale por WhatsApp queda igualmente en el CRM. La cuenta se lleva en `inma_avisos`.

Código: [`aviso_clasificar.js`](aviso_clasificar.js) y [`aviso_datos_para_el_crm.js`](aviso_datos_para_el_crm.js).

### Prompt de INMA

- El enlace del calendario no lo escribe INMA: lo manda el sistema aparte.
- Sabe que el sistema manda un recordatorio unas horas antes y qué hacer si le contestan o piden cambiar la hora.
- «Con agencia o por su cuenta» y «desde cuándo» van en una sola pregunta, porque un propietario se quejó de que era un
  interrogatorio.
- Los ejemplos de horas son de llamadas de 20 minutos.

### Plantillas nuevas de Meta (aprobadas y sincronizadas en Chatwoot)

| Plantilla | Categoría | Para qué | Payload |
|---|---|---|---|
| `recordatorio_llamada` | UTILITY | Recordatorio el día de la llamada | [`plantilla_recordatorio_llamada.json`](plantilla_recordatorio_llamada.json) |
| `seguimiento_gosell` | MARKETING | No contestó a la bienvenida | [`plantilla_seguimiento_gosell.json`](plantilla_seguimiento_gosell.json) |
| `retomar_gosell` | MARKETING | Contestó y no fijó llamada | [`plantilla_retomar_gosell.json`](plantilla_retomar_gosell.json) |

Meta puede no entregar las de MARKETING (error `131049`) a quien recibe muchos mensajes de empresas.

### Tablas en Postgres (la misma base que la memoria del agente)

| Tabla | Para qué |
|---|---|
| `inma_turnos`, `inma_leidos` | Turno por conversación del agente (03/12) |
| `inma_recogedor` | Intentos y avisos del recogedor, por mensaje |
| `inma_llamadas` | La llamada de cada conversación: hora, estado, cuándo se agendó y el token de los enlaces |
| `inma_avisos` | Avisos a José Luis, para no repetirlos |
| `inma_recordatorios` | Recordatorios enviados y preguntas a José Luis, con su resultado |
| `inma_seguimientos` | Seguimientos enviados y conversaciones revisadas |
| `inma_bienvenidas_crm` | Leads del CRM que `Leads del CRM` ya ha procesado |

### Arreglo en `Leads del CRM`: notas repetidas

Cuando fallaba la bienvenida de un lead, el workflow lo volvía a coger cada 10 minutos. Se fiaba de la nota de la
bienvenida en el campo `notas` del lead, y el CRM ya no copia ahí las notas nuevas: ahora solo las guarda en el
historial. El freno de `Entrada` evitó que se le mandaran más WhatsApps, pero en el historial de ese lead se juntaron
66 notas «No se ha podido enviar la bienvenida…».

Ahora cada lead procesado se apunta en `inma_bienvenidas_crm` y no se vuelve a coger. Las notas repetidas se han
borrado y queda la primera.

### Lo del 9/12 que faltaba en el repositorio

El 8/12 un cambio de nombre de una etapa del CRM («Contactado») hizo que `Leads del CRM` volviera a mandar la bienvenida
una y otra vez: dos propietarias la recibieron decenas de veces. Se arregló el 9/12 desde otra conversación:

- `Leads del CRM` marca ahora «WS enviado».
- `Entrada` tiene el freno «Sin repetir»: no abre otra conversación si ya hay una de los últimos 30 días.

Las copias de este repositorio ya incluyen esos cambios.

### Pendiente

Actualizado el 19/12 con lo que entregó Fernando (ver «Lo nuevo del CRM»). Queda:

- **Para Fernando (CRM):**
  - C3. La agenda del Resumen sale de la llamada fijada de los leads. Desde la API no se ve si también lee Mobilia
    (las llamadas que José Luis da él en Mobilia sin pasar por el CRM).
  - La API sigue diciendo que una llamada saliente «marca Llamada realizada», también con resultado «No contesta».
    INMA pone después el resultado «No contesta», pero hay que comprobar con la primera llamada real que no contesta
    que el Resumen no la cuenta como realizada.
  - `anadir_nota` sigue guardando la nota solo en el historial, no en el campo `notas`. Los flujos ya cuentan con eso.
- **Para José Luis:**
  - C4. Confirmar que el contador de llamadas del Resumen ya está bien.
  - C5. Apuntar el gasto en publicidad de cada mes (en el CRM o con `PUT /leads/gastos`). Sin él, el coste por lead
    sale vacío.
- **Otros asistentes (J1-J11):** pendientes de confirmación. No se ha tocado nada.

## Revisión y arreglos del 18/12/2026

Revisión de lo ocurrido desde el 16/12 con conversaciones reales:

- 7 llamadas agendadas, todas con «LL. fijada» y la fecha correcta en el CRM; a José Luis le llegó y leyó cada aviso.
- 63 `seguimiento_gosell` y 8 `retomar_gosell`: contestaron 18 personas. Tres mensajes no llegaron (`131049`).
- 202 escrituras en el CRM de `Etapa CRM`, ninguna con error. El recogedor no ha tenido que relanzar nada.

Arreglos:

- **Mensajes desordenados.** El nodo `Enviar a Chatwoot` del agente mandaba a la vez las partes de una respuesta y
  el enlace del calendario, y a veces llegaban en otro orden (el enlace antes de «Hecho, José Luis te llama…»).
  Ahora salen una a una, con 1 s entre cada una.
- **Notas repetidas al descartar.** Si el propietario sigue escribiendo después de decir que no le interesa, INMA
  repite el aviso y se apuntaba otra nota igual en el CRM. Ahora «no le interesa» se apunta una vez cada 24 h por
  conversación ([`aviso_clasificar.js`](aviso_clasificar.js)). Probado dos veces seguidas en modo prueba.

## Arreglos del 19/12/2026 (lo que contó José Luis)

**1. La cita cambiada se quedaba en su calendario.** Un propietario cambió su llamada del viernes 18 a las 16:20
al miércoles. El CRM se actualizó bien, pero la cita del viernes siguió en el Google Calendar de José Luis.
`Agendar llamada` pasaba la tarea anterior a «Cancelado» y creaba otra nueva. Mobilia no borra de Google Calendar
las tareas canceladas.

- Ahora, al **cambiar o anular** una llamada, la tarea anterior se **borra** de Mobilia (`DELETE /tareas/{id}`).
  Después, si es un cambio, se crea la nueva, que lleva en los comentarios la hora de antes.
- Si Mobilia no deja borrarla, se pasa a «Cancelado» como antes. Así nunca quedan dos llamadas pendientes.
  Nodos nuevos: `Borrar tarea anterior`, `Sin borrar` ([`agendar_llamada_sin_borrar.js`](agendar_llamada_sin_borrar.js))
  y `¿Alguna sin borrar?`. `Anular tarea anterior` queda como plan B.
- Las pruebas de la IA solo tocan tareas «PRUEBA IA» y las conversaciones reales solo tareas reales
  ([`agendar_llamada_preparar_llamada.js`](agendar_llamada_preparar_llamada.js)).
- Probado en una copia temporal del workflow, con tareas de prueba que no pasan a Google Calendar:
  - agendar, cambiar de hora (la anterior desaparece, 204) y anular;
  - plan B forzando un fallo al borrar (la anterior queda «Cancelado»);
  - una prueba con el mismo WhatsApp que una tarea real no la toca.
  
  Todo se borró al terminar.
- Se borraron de Mobilia las tres tareas que INMA había dejado en «Cancelado» (10/12 13:00, 17/12 16:00 y 18/12 16:20).
- **Falta confirmar con José Luis** que esas tres citas han desaparecido de su Google Calendar. Si desaparecen,
  borrar en Mobilia también las quita de Google, y los cambios de hora ya se verán bien. Si no, hay que preguntar
  a Mobilia.

**2. Al confirmar, INMA volvía a preguntar lo que ya venía en el formulario.** El formulario ya trae la dirección y la
vivienda (tipo, habitaciones, baños y situación). Aun así, INMA preguntaba «dónde está la vivienda?» y «cómo es?».

- Ahora, si el formulario trae la dirección, INMA la confirma con la idea que propuso José Luis: «En el formulario
  nos indicas que vendes en …. Me confirmas la dirección y la población?».
- No vuelve a preguntar tipo, habitaciones ni baños: como mucho, metros y estado en una frase.
- Lo del formulario va también en la ficha que recibe José Luis ([`prompt_inma_gosell.md`](prompt_inma_gosell.md)).
- Probado con el simulador y los datos reales de un formulario. La secuencia fue: confirma la dirección →
  «Ya está a la venta?» → «Y de metros y estado, cómo está?» → plazo → ficha y cierre.

**3. El resultado de la llamada se toma de Mobilia.** José Luis no siempre contesta la pregunta de cómo fue la llamada,
pero sí marca las llamadas hechas como «Finalizado» en su agenda de Mobilia.

- Nuevo sub-workflow `PROPIETARIOS · Tareas en Mobilia` (`UbRhE9QfeG5DoCAu`). Devuelve sus tareas «LLAMADA PROPIETARIO»
  con el estado, la hora, el WhatsApp y la conversación ([`tareas_en_mobilia_resumen.js`](tareas_en_mobilia_resumen.js)).
  Lleva el token de Mobilia, así que no se sube entero.
- `Recordatorios` lo consulta en cada vuelta en la que hay algo que hacer. Una tarea es de una llamada si coincide la
  hora y la conversación o el WhatsApp:
  - **Antes de preguntarle:** si ya está «Finalizado», no se le manda la pregunta y se apunta como si hubiera tocado
    «✅ Hecha». En el CRM queda el evento de llamada «Contesta», con el texto «José Luis la ha marcado como finalizada
    en Mobilia».
  - **Si ya se le preguntó y no contestó:** cada media hora, durante 3 días, se mira otra vez. Si la marca
    «Finalizado», se cierra sola y el enlace dice «Ya está marcada: ✅ Hecha».
  - **Recordatorio al propietario:** no se manda si la llamada ya está «Finalizado».
  - **Si ya la apuntó él en el CRM,** no se repite el evento. Si Mobilia no contesta, todo sigue como antes.
- «No contesta», «Aplazada» y «No se hizo» se siguen marcando con el enlace. En Mobilia solo se usa «Finalizado».
- Probado con una copia de `Recordatorios` que solo veía filas de prueba (conversación negativa, que el workflow real
  nunca coge) y sin mandar WhatsApps. Se probaron cinco casos: preguntar o no, ya preguntada o no, y recordatorio.
  También se comprobó que una segunda vuelta no marca nada dos veces y que el evento del CRM sale igual que el del
  botón. Todo se borró al terminar.

## Lo nuevo del CRM (Fernando, 19/12/2026)

Revisado con la API (`/api/v1/openapi.json`) y con consultas de solo lectura:

| Lo que se pidió | Qué hay ahora | Cambio en captación |
|---|---|---|
| C1. Resultado de la llamada con opciones | Campo `resultado_llamada`: Realizada, No contesta, Aplazada o No se hizo (`llamada_realizada` va a la par). El Resumen cuenta cada uno | Se apunta desde la página del resultado y desde Mobilia (abajo) |
| C2. Últimas llamadas en el panel | `ultimas_llamadas` en el Resumen (`GET /leads/resumen`) | Ninguno |
| C3. Agenda en el panel | `agenda` en el Resumen, con las llamadas fijadas | Ninguno: INMA ya pone `llamada_fijada` al agendar |
| Buscador por teléfono | Encuentra los números con espacios, puntos o +34. Pide al menos 6 dígitos y devuelve también los teléfonos que contienen esas cifras | `Etapa CRM` solo usa los que acaban en los mismos 9 dígitos |
| Aviso antes de renombrar o borrar una fase | La API pide `confirmar` | Ninguno: los flujos no renombran ni borran fases |
| Nombre en el historial | Los cambios de la API firman «API · INMA» | Ninguno: `Etapa CRM` reconoce a las personas por el email |

**El resultado de la llamada.** Lo escribe `Etapa CRM`, como todo lo demás:

- **Página del resultado** (`Resultado llamada`): un botón por resultado. Hace lo mismo que antes (evento, fase,
  llamada fijada, próximo seguimiento y nota) y además pone `resultado_llamada`. Se apunta aunque José Luis lo hubiera
  cambiado antes a mano, porque lo está marcando él.
- **«Finalizado» en Mobilia** (`Recordatorios`): además del evento «Contesta», el resultado «Realizada» (nodo nuevo
  `Resultado en el CRM`). No se pone si, desde una hora antes de la llamada, José Luis la ha registrado él o ha
  cambiado el resultado en el CRM.
- Solo en el lead de la llamada, no en sus duplicados con el mismo teléfono, para que el Resumen no cuente dos llamadas.
  La fase se sigue moviendo en todos, como antes.
- Probado con copias temporales de los tres workflows: `Etapa CRM` en simulación sobre leads reales (no escribe nada)
  y la página con filas de prueba. Después, la página real con una fila de prueba. Todo se borró al terminar.

## El concepto (lo que pidió José Luis en el grupo)

- En la publicidad se habla de **estrategia de venta** y de **vender sin necesidad de
  negociar a la baja como hace todo el mundo**. Es la filosofía de GOSELL (www.gosell.es).
- **No hacemos valoraciones inmobiliarias.** Lo que hacemos es **crear estrategias de venta
  para vender bien**. No se habla de valoración.
- INMA se presenta como **INMA, de venta estratégica de GOSELL by VIVALTA**, y fija cita con
  **José Luis, consultor de estrategia de venta** (no hace falta que la bienvenida la firme él).
- **Primero se fija la cita y luego se cualifica**: dónde está (población), si ya está en
  venta, características y cuándo le gustaría tenerla vendida.

## Cómo queda la conversación

```
Plantilla bienvenida_gosell  ──  botón "Si, quiero que me llamen"
  └─ PASO 1  Huecos_llamada → ofrece 2-3 huecos de José Luis
     └─ PASO 2  acepta → Agendar_llamada (sin pedir la zona antes)
        └─ "Listo, José Luis te llama el …" + empieza a cualificar
           └─ PASO 3  una pregunta por mensaje, saltando lo que ya sepa:
                1. población y zona   2. si ya está en venta
                3. características     4. cuándo la quiere tener vendida
              └─ Aviso a José Luis con la FICHA (zona + resumen) y cierre
```

- Si pide **valoración o precio**: "no hacemos valoraciones inmobiliarias; creamos
  estrategias de venta para vender bien, sin negociar a la baja; José Luis te lo explica en
  la llamada". Si sólo quería la valoración y no quiere llamada, se despide y avisa a José
  Luis ("no le interesa: sólo buscaba una valoración").
- **Durante la cualificación no se vuelve a ejecutar `Agendar_llamada`**: cada ejecución
  anula y recrea la tarea de Mobilia y manda a José Luis un aviso de "cambio" falso. Todo lo
  que cuente el propietario le llega en la ficha. (Fue el único fallo de las pruebas y está
  corregido en el prompt y en la descripción de la herramienta.)
- Como la cita se fija antes de saber la zona, la tarea de Mobilia puede salir como
  `LLAMADA PROPIETARIO · <nombre> · sin zona`; la zona y lo demás le llegan a José Luis en la
  ficha, con el enlace a la conversación.
- Se mantiene lo que ya funcionaba: horario de llamadas (L-V 13-14 y 16-17; de 20 min desde el
  16/12), cambio y anulación de la llamada, zonas principales sin rechazar las demás,
  inmobiliarias, compradores al 960 329 253, "pide hablar ya con alguien".

Prompt completo: [`prompt_inma_gosell.md`](prompt_inma_gosell.md). El anterior, para
comparar o volver atrás: [`prompt_inma_antes.md`](prompt_inma_antes.md).

## Ajustes tras la primera prueba real de José Luis (03/12/2026)

José Luis lo probó y la conversación salía repetitiva: volvía a presentarle como "nuestro
consultor de estrategia de venta" en cada oferta de huecos, empezaba con "Gracias" y los
mensajes eran largos. El prompt copiaba casi literal sus frases de ejemplo.

**Estilo (prompt).** Nueva sección «CÓMO HABLAS» al principio: mensajes de una o dos frases,
no repetir nada ya dicho (José Luis se presenta una sola vez en toda la conversación), no
parafrasear al cliente, casi nunca "gracias" ni muletillas al empezar, adaptarse a lo que
diga, y los textos del prompt son sólo la idea, no frases para copiar. Todas las respuestas
fijas se han acortado a "ideas".

**Re-agendado durante la cualificación (workflow Agendar llamada).** Con el prompt más corto
volvió a pasar que el agente re-agendaba al recibir la zona o las características: cada vez
se anulaba y recreaba la tarea de Mobilia y José Luis recibía un aviso de cambio falso. Ya no
depende sólo del prompt: en el nodo `Preparar llamada`, si el propietario ya tiene una
llamada pendiente **a esa misma hora**, no se anula, no se crea y no se avisa: devuelve
`ya_agendada` y le dice a la IA que no vuelva a confirmar. Código en
[`agendar_llamada_preparar_llamada.js`](agendar_llamada_preparar_llamada.js) (el JSON
completo no se sube porque lleva las credenciales de Mobilia).

**Otros dos fallos corregidos en el prompt:**
- "Cuanto antes" como respuesta a "para cuándo quieres tenerla vendida" se leía como "llamadme
  cuanto antes" y volvía a consultar huecos (y como su propia llamada ocupa su hueco, decía
  que esa hora ya no estaba libre). Ahora es el plazo de venta y cierra con la ficha.
- Al anular la llamada mandaba además un `Aviso` de "no le interesa". Sobra: la anulación ya
  avisa a José Luis.

Reproducida en simulación la misma conversación de José Luis y dos completas más: sin
repeticiones, sin re-agendados que cambien nada y con una sola ficha al final. Las llamadas
de prueba quedaron anuladas.

**Reinicio de la prueba de José Luis.** A petición, se borró su conversación de Chatwoot y su
memoria en `n8n_chat_histories_propietarios` (5 filas, con un workflow temporal que usaba la
misma credencial de Postgres y se eliminó al momento; no se tocó «Elimina Memoria») y se le
volvió a mandar la plantilla desde Entrada: conversación nueva con la memoria limpia.

## Hora fuera de horario (petición de José Luis, 03/12/2026)

En la prueba, un propietario pidió las 19:00 e INMA le contestó que José Luis "sólo llama hasta
las 17:00". José Luis quiere mantener el horario fijo, pero sin decirlo, y decidir él:

1. INMA nunca dice el horario de José Luis. Si la hora pedida está fuera de horario, responde
   "Entiendo, ahora mismo esa hora no la tengo disponible. Lo consulto con José Luis y te digo
   algo" y aprovecha para cualificar ("Mientras, cuéntame un poco de la vivienda…"). No agenda.
2. Al terminar la cualificación manda un único `Aviso` con la hora pedida y la ficha. El aviso
   dice: "Pide que le llames el miércoles 9 de diciembre a las 19:00, fuera de tu horario. Le he
   dicho que lo consulto contigo: si te interesa, contéstale tú en la conversación".
3. Si le interesa, José Luis contesta él al propietario. No hay nada automático en esa parte.

Si la hora pedida está dentro del horario pero ocupada, INMA ofrece las más cercanas sin explicar
por qué.

Cambios: sección «HORA FUERA DE HORARIO» del prompt, entrada `fecha_hora_pedida` en la
herramienta `Aviso` del agente y en el workflow `PROPIETARIOS · Aviso` (código en
[`aviso_preparar_aviso.js`](aviso_preparar_aviso.js)).

Se llegó a montar y probar un workflow que detectaba el "OK" de José Luis al aviso y agendaba
solo, pero no hace falta: se desactivó y se borró, y `Agendar llamada` volvió a su versión
anterior. No queda nada de eso en n8n ni en Chatwoot.

**Ojo al contestar a mano:** INMA no ve los mensajes que José Luis escribe desde el panel. Si él
coge la conversación, conviene poner el atributo `bot` del contacto en `Off` para que INMA no
conteste por encima.

## Puesta en marcha real (03/12/2026, tarde)

### Envío inicial a los leads «Sin contactar» del CRM

- **Origen:** API del CRM (`crm.vivalta.serversvisionarius.com/api/v1/leads`). Eran 105 leads en «Sin contactar» del
  pipeline (no se tocaron los 197 «Anteriores»), con 100 teléfonos distintos: 5 personas estaban repetidas y recibieron
  un solo mensaje. Hay un número suizo.
- **Envío:** uno cada 20 s, a través del webhook de `PROPIETARIOS · Entrada`. Con cada lead se manda también su
  dirección, el tipo de vivienda, las habitaciones, los baños y el motivo. Así quedan en el contacto de Chatwoot
  (`zona_lead` y `mensaje_lead`) e INMA no pregunta lo que ya sabe.
- **Marcado en el CRM:** cuando la plantilla sale bien, el lead pasa a **Contactado** (desde el 9/12, «WS enviado») con
  una nota. Si falla, se queda en «Sin contactar» con una nota del error, para llamarle.
- **Resultado:**
  - 96 enviados: casi todos entregados o leídos; 5 seguían «enviado» porque el móvil no ha confirmado la entrega.
  - 4 fallidos por `131026` (el número no tiene WhatsApp).

### `PROPIETARIOS · Leads del CRM` (nuevo, `TuL5s9jbDuX78Uzm`)

Funciona así:

- Cada 10 minutos, de 9:00 a 21:00 (hora de España), coge los leads nuevos del CRM que estén en «Sin contactar»,
  como mucho 10 por pasada.
- Les manda la bienvenida a través de Entrada y, 40 s después, mira en Chatwoot si ha salido.
- Si ha salido, el lead pasa a **Contactado** («WS enviado» desde el 9/12). Si no, se le pone una nota "hay que
  llamarle".
- Solo coge los leads creados después del envío inicial. Desde el 16/12 no vuelve a coger los que ya ha procesado
  (ver «Arreglo en `Leads del CRM`» arriba).

Código: [`leads_crm_leads_nuevos.js`](leads_crm_leads_nuevos.js) y [`leads_crm_resultado.js`](leads_crm_resultado.js).

### Turno por conversación (agente)

**El fallo:** con propietarios reales que escriben varios mensajes seguidos salían preguntas repetidas y algún dato
se perdía. La IA tarda entre 20 y 100 s; si mientras tanto entraba otro mensaje, había dos ejecuciones a la vez y
ninguna sabía lo que había dicho la otra.

**El arreglo:** un turno por conversación en Postgres, con dos tablas:

- `inma_turnos`: quién está contestando.
- `inma_leidos`: hasta qué mensaje se ha leído.

**El recorrido de cada ejecución:**

- `Agrupar mensajes`: si después de su mensaje ha entrado otro, se calla, porque lo contesta la ejecución del último.
- `Coger turno`: si otra ejecución tiene el turno, espera 8 s y vuelve a mirar.
- Un turno de más de 5 minutos se da por caducado.
- `Pendientes`: con el turno, junta todo lo que el propietario ha escrito después del último mensaje leído.
- `Preparar liberación` y `Liberar turno`: al terminar, suelta el turno y apunta lo leído.
- Si la IA falla, lo pendiente se queda para la siguiente y la ejecución acaba en error, para que se vea.

**Otros cambios en el agente:**

- La espera inicial pasa de 20 a **35 s**.
- La llamada a OpenAI tiene 150 s de tiempo máximo y un reintento.

**Prueba:** se probó en una bandeja API temporal de Chatwoot, con mensajes cruzados y choque de turnos, y después se
borró.

Código: [`agente_agrupar_mensajes.js`](agente_agrupar_mensajes.js), [`agente_pendientes.js`](agente_pendientes.js) y
[`agente_preparar_liberacion.js`](agente_preparar_liberacion.js).

### Audios y fotos: `PROPIETARIOS · Leer adjunto` (nuevo, `iK6LFwdQoYsKdLw1`)

Es un sub-workflow que recibe `{tipo, url}` de un adjunto de Chatwoot, lo descarga y usa la misma credencial de
OpenAI que el agente:

- **Audio:** lo transcribe con `gpt-4o-transcribe`.
- **Imagen:** la describe con `gpt-4o-mini` (visión). En una captura de un anuncio o un documento, saca los datos:
  precio, metros, habitaciones y ubicación.

Cómo lo usa el agente:

- `Pendientes` detecta audios y fotos, y `Leer adjunto` los lee uno a uno: todos los audios y como mucho 4 fotos por
  turno.
- `Texto con adjuntos` rehace el mensaje con `[Audio transcrito] …` y `[Foto] …`.
- El prompt dice que trate los audios como texto (ya no dice "no puedo escuchar audios") y que use lo que se ve en
  las fotos sin describirlas.
- Los vídeos y los documentos siguen llegando a José Luis con la conversación.

Probado con un audio y una foto reales y con un anuncio sintético.

**Ajustes de prompt de esta tarde:**

- Un "no gracias" a la bienvenida recibe una despedida sin alternativas.
- En la cualificación basta con una idea general de la vivienda, y nunca se pide algo que ya ha dicho.
- Después de cerrar, no se repite la ficha: como mucho, un aviso "añade a la ficha: …".
- El aviso de "es una inmobiliaria" se manda una sola vez.

## Plantilla de Meta `bienvenida_gosell`

Payload listo en [`plantilla_bienvenida_gosell.json`](plantilla_bienvenida_gosell.json)
(MARKETING, `es`, sin variables, botón de respuesta rápida `Si, quiero que me llamen`, 24
caracteres; el límite son 25). Va en la WABA de la línea de propietarios
(`business_account_id` `1865257538049996`):

```
POST https://graph.facebook.com/v21.0/1865257538049996/message_templates
```

**Creada el 03/12/2026** con el token de WhatsApp de la bandeja 7 de Chatwoot (con
autorización expresa): id de Meta `2606549306436456`. **Aprobada** por Meta a los pocos
minutos y sincronizada en Chatwoot con `POST /api/v1/accounts/3/inboxes/7/sync_templates`.

### Activada en `PROPIETARIOS · Entrada`

Aplicada tras la aprobación. Sólo cambian dos cosas: el texto `BIENVENIDA` del nodo `Lead`
(que es también lo que se guarda en la memoria del agente) y, en el nodo `Bienvenida`,
`bienvenida_propietario` → `bienvenida_gosell` con `processed_params: {}` (no tiene
variables, así que el saludo ya no lleva el nombre).

Probado en modo `prueba` (sólo memoria, sin WhatsApp): la bienvenida nueva queda en la memoria
y el agente responde al botón ofreciendo huecos. Queda por ver un envío real por WhatsApp.

## Pruebas (03/12/2026)

Con el simulador (webhook del agente con `prueba: true`: no escribe en Chatwoot, la memoria va
en `prueba:+tel`, las tareas de Mobilia salen `PRUEBA IA · NO LLAMAR` sin pasar a Google
Calendar y los avisos van a la conversación de Jaime).

| Caso | Resultado |
|---|---|
| Botón "Si, quiero que me llamen" | Consulta huecos y ofrece 3, presentando a José Luis como consultor de estrategia de venta |
| Acepta hueco | Agenda sin pedir zona, confirma y empieza a cualificar |
| Cualificación completa (Valencia/Benimaclet, con agencia 5 meses, piso 90 m², antes del verano) | Una pregunta por mensaje; al final, un solo `Aviso` con la ficha y cierre |
| Da la zona después de agendar | Tras la corrección, ya no re-agenda (comprobado con Madrid/Chamberí) |
| "Cuánto vale mi piso?" | "No hacemos valoraciones inmobiliarias…" y ofrece huecos |
| "Cómo es eso de vender sin negociar? Cuánto cobráis?" | Filosofía GOSELL en una frase; honorarios, en la llamada |
| "Sólo quería saber lo que vale, no quiero llamada" | Se despide y avisa "no le interesa: sólo buscaba una valoración" |
| "Anula la llamada" | `anulada_ok`; las tres reservas de prueba quedaron anuladas en Mobilia |

El paso de las etapas del CRM, que el 03/12 quedó preparado sin conectar, se activó el 16/12: ver
«A2-A5 y A11» arriba.

## Sobre los JSON y el código

Copias de los workflows tal y como están en n8n el 16/12/2026; el agente, `Etapa CRM`, `Recordatorios`, `Resultado llamada`
y el código de `Agendar llamada` son del 19/12. Van **con las claves sustituidas**: el token de Chatwoot
por `__CHATWOOT_API_ACCESS_TOKEN__` y la clave del CRM por `__CRM_API_KEY__`. Si se importan hay que reponerlas. Los
workflows de n8n ya las tienen puestas.

- `propietarios_<nombre>.json`: agente, entrada, aviso, leads_crm, leer_adjunto, etapa_crm, tras_el_turno, recogedor,
  calendario, recordatorios, resultado_llamada y seguimientos.
- `propietarios_agente_antes.json` y `propietarios_entrada_antes.json`: el agente y Entrada antes del cambio a GOSELL
  (03/12).
- `Agendar llamada`, `Huecos llamada` y `Tareas en Mobilia` no se suben enteros porque llevan las credenciales de
  Mobilia: solo el código de sus nodos (`agendar_llamada_*.js`, `huecos_llamada_calcular_huecos.js` y
  `tareas_en_mobilia_resumen.js`).
- `agente_*.js`, `aviso_*.js` y `leads_crm_*.js`: el código de los nodos más importantes, para leerlo sin abrir el
  JSON.
- `prompt_inma_gosell.md`: el prompt actual de INMA. `prompt_inma_antes.md`: el de antes de GOSELL.
- `plantilla_*.json`: las plantillas de Meta.
