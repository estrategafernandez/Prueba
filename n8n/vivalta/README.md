# Vivalta · Asistente de captación (PROPIETARIOS) · concepto GOSELL

Asistente INMA de la línea de propietarios (captación de viviendas para vender).

- **Instancia n8n:** `https://n8n-vivalta.serversvisionarius.com`
- **Chatwoot:** `https://vivalta-panel.serversvisionarius.com`, cuenta **3 (Vendedores)**,
  bandeja **7** (WhatsApp `+34960329221`). Automatización de Chatwoot `INMA propietarios`
  → webhook del agente.
- **Workflows del asistente** (los únicos que se han tocado o se tocarán):

| Workflow | ID | Cambio del 03/12/2026 |
|---|---|---|
| `PROPIETARIOS · Agente` | `7fdXD6AXrgqejJ1p` | **Modificado** (prompt y descripciones de herramientas) |
| `PROPIETARIOS · Entrada` | `M7ieh79SYC9B3HwK` | **Modificado**: manda la plantilla `bienvenida_gosell` |
| `PROPIETARIOS · Agendar llamada` | `GfKquccAaPft05fD` | **Modificado**: guarda `ya_agendada` (ver abajo) |
| `PROPIETARIOS · Huecos llamada` | `8m2sxB0bpH30T6JZ` | Sin cambios |
| `PROPIETARIOS · Aviso` | `97aZLpCbrnTa4MZI` | **Modificado**: entrada `fecha_hora_pedida` (hora fuera de horario) |
| `PROPIETARIOS · Leads del CRM` | `TuL5s9jbDuX78Uzm` | **Nuevo**: bienvenida automática a los leads nuevos del CRM |
| `PROPIETARIOS · Leer adjunto` | `iK6LFwdQoYsKdLw1` | **Nuevo**: transcribe audios y describe fotos para el agente |

El resto de escenarios de la instancia no se han tocado.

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
- Se mantiene lo que ya funcionaba: horario de llamadas (L-V 13-14 y 16-17, 15 min), cambio y
  anulación de la llamada, zonas principales sin rechazar las demás, inmobiliarias, compradores
  al 960 329 253, "pide hablar ya con alguien".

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
- **Marcado en el CRM:** cuando la plantilla sale bien, el lead pasa a **Contactado** con una nota. Si falla, se
  queda en «Sin contactar» con una nota del error, para llamarle.
- **Resultado:**
  - 96 enviados: casi todos entregados o leídos; 5 seguían «enviado» porque el móvil no ha confirmado la entrega.
  - 4 fallidos por `131026` (el número no tiene WhatsApp).

### `PROPIETARIOS · Leads del CRM` (nuevo, `TuL5s9jbDuX78Uzm`)

Funciona así:

- Cada 10 minutos, de 9:00 a 21:00 (hora de España), coge los leads nuevos del CRM que estén en «Sin contactar»,
  como mucho 10 por pasada.
- Les manda la bienvenida a través de Entrada y, 40 s después, mira en Chatwoot si ha salido.
- Si ha salido, el lead pasa a **Contactado**. Si no, se le pone una nota "hay que llamarle".
- Solo coge los leads creados después del envío inicial y que no tengan ya la nota de la bienvenida, así que nunca
  reintenta ni escribe dos veces.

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

### Etapas del CRM según la conversación (preparado, pendiente de activar)

`PROPIETARIOS · Etapa CRM` (`mBvQf7QNwyk8hrfO`, activo, pero todavía no lo llama nadie) recibe
`{telefono, crm_leads, etapa, nota, forzar}`. Busca los leads del propietario por teléfono (además de los ids
guardados en el contacto) y los mueve con una nota «INMA: …».

**Reglas:**

- Ha contestado → **Seguimiento** (solo desde Sin contactar o Contactado).
- Llamada agendada o cambiada, o prefiere hablar por WhatsApp → **Interesante**.
- Anula la llamada → vuelve a **Seguimiento**.
- No le interesa, ya ha vendido o es una inmobiliaria o un agente → **Descartado**.
- Solo hacia delante. Valoración y Captado no se tocan nunca (los lleva José Luis), ni los leads «Anteriores».

En el agente, el nodo `Etapa del lead` ([`agente_etapa_del_lead.js`](agente_etapa_del_lead.js)) leerá las
herramientas que ha usado INMA en el turno y llamará al sub-workflow sin esperar. Se ha probado en seco: encuentra
el lead y decide bien sin escribir nada. Falta la confirmación para escribir en el CRM real y conectarlo al agente.

## Sobre los JSON

Copias de los workflows **con el token de Chatwoot sustituido** por
`__CHATWOOT_API_ACCESS_TOKEN__`. Si se importan hay que reponerlo. Los workflows de n8n ya lo
tienen puesto.

- `propietarios_agente_antes.json`: el agente tal y como estaba antes de este cambio.
- `propietarios_agente.json`: el agente que está ahora en n8n.
- `propietarios_entrada_antes.json`: Entrada antes del cambio (bienvenida `bienvenida_propietario`).
- `propietarios_entrada.json`: Entrada que está ahora en n8n (bienvenida `bienvenida_gosell`).
