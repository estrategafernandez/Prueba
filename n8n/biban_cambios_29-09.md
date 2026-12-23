# Biban Gestió — Cambios preparados (29/09/2026)

**Estado:** subidos a n8n el 29/09 (~23:30 UTC) con aprobación del cliente. Los tres workflows siguen activos.

Copias de seguridad creadas en n8n (inactivas):
- `w90KKMR3iCeOHKvr` — BACKUP Agente AT 29-09 (no activar)
- `ZzQsZAhRr0Xl60JO` — BACKUP Aviso 29-09 (no activar)
- `jqoPxiuA5ED7dGLH` — BACKUP Aviso_insta 29-09 (no activar)

Ya hecho: borrada la memoria del agente para +34608563923 (6 registros en `n8n_chat_histories`).

## Agente AT (`9l8UOsqXN3Bn53ao`)

### 1. Referencia común para las tools (arregla el error del llavero)
- Nuevo nodo `Referencia Instagram` (entre `Edit Fields9`/`Edit Fields10` y `Buscar ref. y descripción`).
- `Edit Fields8`, `prompt Instagram`, `prompt solicitudes` y `PROMPT` llevan ahora `referencia` y `embudo`
  (`instagram` / `solicitudes`).
- `Llavero.Referencia`, `Agendar.Ref_Inmueble`, `Disponibilidad.referencía` → `$('PROMPT').first().json.referencia`
  (antes `$('Edit Fields3')`, que no existe en Instagram, o `$json.referencia`, siempre vacío).
- `Aviso_insta.referencia` → `inst_` + `$('PROMPT').first().json.referencia`.
- `Execute Workflow` (Búsqueda descripción) usa `Referencia Instagram` (antes `If2.ref_numero`, nulo en la rama sin ref).

### 2. Enlace del inmueble
- El bloque INMUEBLE del prompt de Instagram incluye la referencia y
  `https://propietats.bibangestio.com/es/ref-<ref>`, y el Bloque 3 obliga a copiar esa URL literal (nunca
  "[enlace]") y a mandarla si piden fotos. Precio en formato español ("1.250 €/mes").

### 3. Referencia activa de la conversación (arregla "piso equivocado")
- `Mensaje NO contiene "ref.xxxx"?` busca la ref en **todo el lote** de mensajes agrupados (antes solo en el último)
  y se queda con la más reciente.
- Nuevo `Etiquetas y atributos actuales` (GET conversación) → `Marcamos etiqueta2` → nuevo `Guardar ref actual`.
- `Marcamos etiqueta2` envía **etiquetas actuales + `inst_<ref>`**. La versión de hoy mandaba solo `inst_<ref>` y,
  como Chatwoot **reemplaza** la lista (comprobado), borraba `compra`, `seguimiento_x`, `4-intevenir`…
- `Guardar ref actual` guarda `ref_actual` en los atributos de la conversación, fusionando con los que ya
  había (el POST de Chatwoot también reemplaza).
- Rama sin ref: `Consultar Etiquetas Contacto` lee la conversación completa; `NO contiene "inst_"` considera
  `ref_actual` o etiquetas `inst_`; `Edit Fields9` usa `ref_actual` y, en conversaciones antiguas sin ese
  atributo, la `inst_` de número más alto.

### 4. Aviso vs Aviso_insta
- Descripciones exclusivas: `Aviso` solo para solicitudes de Mobilia; `Aviso_insta` solo para Instagram.
- Cada prompt dice explícitamente qué tool de aviso usar y prohíbe la otra.
- `Motivo_escalado` (ambas tools) y los prompts piden un **resumen completo** (50-120 palabras, un párrafo,
  todas las respuestas de cualificación) en lugar de "20-30 palabras".

### 5. Respuesta vacía de la IA
- `Agente Bibán` con `onError: continueRegularOutput` (un fallo del agente ya no corta la ejecución).
- `Filter5` → IF `¿Respuesta válida?` (no vacía, sin "Agent stopped" ni "JSON"; antes la condición era OR y
  dejaba pasar casi todo). Si no es válida: `Mensaje espera (sin respuesta IA)` al cliente →
  `Nota interna (sin respuesta IA)` → `Aviso equipo (sin respuesta IA)` (plantilla a la oficina vía Aviso_insta).
- `Filter6` → IF `¿Partes válidas?`: si `Divide Mensajes` devuelve basura, se envía la respuesta completa del agente.
- `Envió Mensaje Total` no era una expresión (habría enviado literalmente `{{ $json.output }}`); corregido.

### 6. Prompts (Instagram y solicitudes)
- Dos intentos por pregunta de cualificación: si no responde, se reformula **una vez** con otras palabras;
  al segundo intento sin respuesta, "no respondido" y siguiente.
- Si preguntan "¿para qué tantas preguntas?": son preguntas para ver si podemos ayudarle con esta vivienda y
  comprobar que se cumplen los requisitos que se piden para esta propiedad (p. ej. los del propietario).
- Llavero con error → se trata como "no disponible", sin mencionar errores al cliente.
- Textos completos: `prompts/biban_instagram_v2.md` y `prompts/biban_solicitudes_v2.md`.

## Aviso (`jjJkk3l6Z6fzW64u`) y Aviso_insta (`8zxiYZJE3BIHePAN`)
- `Code in JavaScript`: ya no corta el motivo a 200 caracteres; quita saltos de línea y tabuladores
  (no se admiten en parámetros de plantilla de WhatsApp) y limita a 900 caracteres.

## Sin cambios, por decisión del cliente
- Consulta Llavero: si hay llavero se agenda, aunque la llave esté "En uso".
- Presentación "Bibán Assessors" en Instagram (intencionada).

## Test del embudo Instagram alquiler (conv 215, Jaime)

Mensajes entrantes simulados enviando al webhook `Chatwoot-n8n` el mismo payload que Chatwoot
(cada mensaje simulado queda como nota privada "🧪 TEST" en la conversación).

| # | Cliente | Resultado |
|---|---|---|
| 1 | Mensaje del reel con `ref-1204` | ✅ `inst_1204` añadida, `ref_actual=1204`, apertura + 1ª pregunta |
| 2 | "Tiene ascensor?" | ✅ responde con la ref guardada · ⚠️ repite la pregunta casi literal |
| 3 | "Y cuándo se podría ir a verlo?" | ✅ tras 2 intentos, la da por no respondida y pasa a la 2ª |
| 4 | "¿Para qué tantas preguntas?" | ✅ explicación pedida · ⚠️ repite la pregunta literal |
| 5 | Asalariados, indefinido y temporal | ✅ no repregunta el contrato · ⚠️ "gracias por compartirlo" |
| 6-7 | Ingresos x3 / nacionales | ✅ |
| 7 | — | ✅ enlace real y "1.250 €/mes" · ⚠️ enlace en formato Markdown `[url](url)` |
| 8 | "Me encaja, quiero visitarlo" | ✅ Llavero funciona: NO disponible → pide día |
| 9 | "El jueves por la tarde, desde las 17h" | ✅ `aviso_insta` con resumen completo (361 car.) · ⚠️ no manda el formulario |
| 10 | "Genial, gracias!" | 🔴 segundo `aviso_insta` a la oficina (duplicado) + Llavero otra vez; manda el formulario |
| 11-13 | Cambio a `ref-1203` y vuelta a `ref-1204` | ✅ etiquetas acumuladas, `ref_actual` cambia y la pregunta sin ref usa la 1204 |

Sin probar: rama con llave (Agendar) y fallback de respuesta vacía (no se puede forzar sin tocar el flujo).

## Segunda tanda (30/09, madrugada)

Subida con aprobación del cliente. Copias previas: las de la primera tanda siguen en n8n (inactivas).

**Aviso_insta (`8zxiYZJE3BIHePAN`)** — un solo aviso por conversación y referencia:
`Code` → `Conversación actual` (GET) → `¿Aviso ya enviado?` (compara `aviso_insta_ref` de la conversación con la
referencia; las alertas `error_ia` siempre pasan) → sí: `Aviso duplicado bloqueado` · no: `Telefono Oficina1` →
`Marcar aviso enviado` (guarda `aviso_insta_ref` y `aviso_insta_fecha` fusionando atributos) → `Aviso enviado`.
La plantilla usa ahora el motivo limpio del nodo Code (antes usaba el del disparador, sin limpiar).

**Aviso (`jjJkk3l6Z6fzW64u`)** — los tres nodos de WhatsApp usan el motivo limpio del nodo Code.

**Agente AT**
- `Ficha web` (GET `propietats.bibangestio.com/es/ref-<ref>`) → `Extraer ficha web` (descripción completa y
  características) entre `Referencia Instagram` y `Buscar ref. y descripción`; `Edit Fields8` pasa `ficha_web` al prompt.
- Prompt Instagram: bloque "Ficha publicada en la web" (manda sobre el resumen interno); cada pregunta tiene frase de
  1ª vez y de 2º intento; el precio y el enlace solo se envían al terminar las preguntas y siempre antes de hablar de
  visita; el formulario va en el mismo turno que el aviso; gestión cerrada tras avisar; sin nueva presentación
  si cambia de referencia; resumen del aviso en una línea por campos, solo con datos de cualificación y cifras reales.
- Tool `Aviso_insta`: máximo una llamada por referencia; formato del resumen en la descripción del parámetro.
- Los enlaces Markdown no se tocan: Chatwoot ya los convierte para WhatsApp (comprobado por el cliente).

### Test final (conv 215, memoria y atributos reiniciados)

| # | Cliente | Resultado |
|---|---|---|
| 1 | Mensaje del reel `ref-1204` | ✅ etiqueta + `ref_actual`, apertura |
| 2 | ¿Ascensor? ¿Mascotas? | ✅ responde y retoma la 1ª pregunta **reformulada** |
| 3 | ¿Cuándo se puede ver? | ✅ no adelanta precio; 1ª sin respuesta → 2ª |
| 4 | ¿Para qué tantas preguntas? | ✅ explicación pedida + 2ª con otra frase |
| 5 | Asalariados, indefinido y temporal | ✅ pasa a la 3ª · ⚠️ "gracias por la información" |
| 6 | ¿Incluye gastos? | ✅ responde con la ficha web · ⚠️ repite la 3ª literal |
| 7-8 | 4.500 €/mes · nacionales | ✅ características + precio + enlace al terminar |
| 9 | Me encaja, quiero verlo | ✅ Llavero: no disponible → pide día |
| 10 | Jueves tarde desde las 17h | ✅ **1 aviso** con resumen completo + formulario en el mismo turno |
| 11 | Genial, gracias! | ✅ intento de 2º aviso **bloqueado**; nada raro al cliente |
| 12 | ¿Amueblado? ¿Trastero? | ✅ responde con la ficha web (amueblado, 2 trasteros) |

Resumen recibido por la oficina:
`Ref 1204 alquiler 1.250 €/mes | Personas: mi pareja y yo | Buscando desde: no respondió | Situación laboral:
asalariado (indefinido), asalariado (temporal) | Ingresos x3 renta: sí, unos 4.500 €/mes entre los dos |
Ingresos: nacionales | Disponibilidad: jueves por la tarde, a partir de las 17h | Observaciones: -`

## Intento de cambio a gpt-5.6-luna (30/09, 09:15-09:21 UTC) — revertido

- Con Chat Completions: OpenAI rechaza herramientas + razonamiento en `gpt-5.6-luna`
  ("use /v1/responses or set reasoning_effort to 'none'").
- Con `responsesApiEnabled: true`: el nodo `Agente Bibán` (typeVersion 2) no admite el modelo
  ("upgrade the Agent node to the latest version").
- Vuelto a `gpt-4o` a las 09:21. Solo se vieron afectadas dos ejecuciones de prueba (conv 215).
- Arreglado de paso: `Aviso equipo (sin respuesta IA)` fallaba por tipos (`id_conver` numérico); ahora convierte a texto.
  Probado en real: la oficina recibió una alerta `error_ia` de la prueba (ejecución 3531 de Aviso_insta).

## gpt-5.6-luna en producción (30/09, ~09:35 UTC) — opción A

- Probado antes en un workflow temporal aislado (webhook de prueba, sin clientes ni oficina): agente v3 y v3.1 +
  `gpt-5.6-luna` por Responses API + memoria Postgres + tool Llavero → OK. La 3.1 es la última versión del nodo
  en esta instancia (3.2 no existe).
- Producción: `Agente Bibán` typeVersion 2 → **3.1**; `OpenAI Chat Model` → `gpt-5.6-luna`, `responsesApiEnabled: true`,
  `reasoningEffort: low`. Para volver atrás: agente v2 + `gpt-4o` con Chat Completions.
- Borrada la memoria de +34625682589 (Isac, 20 registros) para que pueda probar.

Test con Luna (mensajes 1-5): apertura y reformulación correctas, pero **no respeta el límite de 2 intentos**:
repite la 1ª pregunta hasta 4 veces e insiste en la parte no respondida. Ajuste de prompt preparado
(límite estricto, respuestas parciales y respuestas múltiples), pendiente de aprobación para subirlo.

### Test completo con gpt-5.6-luna + límite estricto de 2 intentos (30/09, ~10:25 UTC)

| # | Cliente | Resultado |
|---|---|---|
| 1 | Mensaje del reel `ref-1204` | ✅ apertura |
| 2 | ¿Ascensor? ¿Mascotas? | ✅ responde + 1ª pregunta reformulada |
| 3 | ¿Cuándo se puede ver? | ✅ no adelanta precio · ⚠️ hace la 1ª pregunta una 3ª vez |
| 4 | ¿Para qué tantas preguntas? | ✅ explicación + pasa a la 2ª |
| 5 | Pareja, asalariados, indefinido y temporal | ✅ da por respondidas varias y salta a la 3ª (calcula 3.750 €) |
| 6 | ¿Incluye gastos? | ✅ ficha web + 3ª **reformulada** (gpt-4o no lo lograba) |
| 7-8 | 4.500 €/mes · nacionales | ✅ características + precio + enlace |
| 9 | Me encaja | ✅ Llavero no disponible → pide día |
| 10 | Jueves tarde desde las 17h | ✅ 1 aviso + formulario en el mismo turno (URL en texto plano) |
| 11 | Genial, gracias! | ✅ ni siquiera intenta un 2º aviso |
| 12 | ¿Amueblado? ¿Trastero? | ✅ ficha web · ⚠️ respuesta partida en 4 trozos |

Aviso recibido (1 solo WhatsApp, ejecución 3556 de Aviso_insta): completo, pero "Observaciones" incluye datos del
piso (gastos incluidos) y un dato inventado ("no tienen mascotas": el cliente no lo dijo).

## Preparación para la oleada de la ref 1204 (01/10)

Revisión del tráfico real de la mañana: el embudo de Mobilia (solicitudes 1204) cualifica, consulta Llavero y manda
**un** aviso con resumen completo (conv 221, 226); conv 220 y 222 en curso. Primer lead real de Instagram (Iván, conv 141).

Cambios subidos:
- **Chatwoot**: contacto de la oficina (+34977873404, id 230) con `bot = Off`. Sus respuestas automáticas a los avisos
  ("En este momento no estamos disponibles…") estaban activando el bot (conv 227).
- **Prompts Instagram y solicitudes**: sección "Conversación natural": responder de verdad a lo que pregunte, leer la
  intención y adaptarse. Si busca la operación contraria: sin cualificación ni aviso; web de venta/alquiler + formulario.
- **Instagram**: no hacer la pregunta pendiente una 3ª vez cuando el cliente pide visitar o intercala una duda.
- **Resumen del aviso** (ambos embudos y descripción de las tools): Observaciones solo con lo que el cliente dijo expresamente.
- **Despedida en alquiler tras el aviso** (ambos embudos): "Vamos a valorar tu situación con el propietario para ver si
  se cumplen los requisitos y te respondemos lo antes posible para que puedas pasar a visitar el piso" (+ formulario en Instagram).
- **Ficha web también en el embudo de solicitudes**: `Ficha web (solicitudes)` → `Extraer ficha web (solicitudes)`
  entre `Edit Fields3` y `prompt solicitudes`.
- **Divide Mensajes**: no partir frases ni enumeraciones, URL con su frase, sin cambiar palabras.
- **Aviso (Mobilia)**: un solo aviso por conversación y tipo (`Conversación actual` → `¿Aviso ya enviado?` → …
  → `Marcar aviso enviado` con `aviso_mobilia_<tipo>`). `Select rows` lee el teléfono del nodo Code.

Test del caso Iván (conv 215): ✅ deja de cualificar, ofrece la web de venta y, cuando dice lo que busca, el formulario.

Respuesta enviada a Iván (conv 141) a petición del cliente: web de venta + formulario.

## Etiqueta de intervención al avisar (01/10, ~13:05 UTC)

- **Aviso** y **Aviso_insta**: tras `Marcar aviso enviado` → `Etiquetas actuales` (GET) → `¿Etiquetas leídas?` →
  `Etiqueta intervenir` (POST etiquetas actuales + `4-intevenir`) → `Aviso enviado`. Si no se pueden leer las
  etiquetas, no se escribe nada (Chatwoot reemplaza la lista y se perderían las demás). También se aplica a las
  alertas `error_ia` (la IA no respondió).
- Etiquetadas a mano (conservando sus etiquetas) las conversaciones reales con aviso enviado y sin la etiqueta:
  211, 217, 220, 221, 226, 228, 230, 231, 232, 233. La 204 ya la tenía. No se tocan las de prueba (8, 215).

## Correcciones del 06/10 (tras el informe de alquiler)

Copias previas en `scratchpad/backup/*_antes_v12.json` (Agente AT y Captación).

**Agente AT (`9l8UOsqXN3Bn53ao`)**
- Prompts Instagram y solicitudes: regla de **mascotas** (solo lo que conste; si no consta, nunca decir que se admiten:
  consultarlo con un compañero) y regla de **no prometer llamadas** sin haber lanzado antes el aviso (si preguntan si
  sigue disponible: por lo que consta, sí).
- Prompt solicitudes (Llavero no disponible): **el aviso sale en cuanto termina la cualificación** (franja horaria) y
  el nombre y el email se piden después, junto con la despedida. Antes, si el cliente no confirmaba sus datos, el
  aviso no salía (caso Tanya).
- **Bloqueo por cliente** (Redis `lock:<teléfono>`): tras la espera de 30 s, `Bloqueo: tomar` (INCR, TTL 150 s) →
  `¿Bloqueo libre?` (valor 1, o 30 vueltas) → si no, `Espera bloqueo` (4 s) y reintenta. Se suelta al terminar el
  agente (`Bloqueo: soltar`) o si la ejecución no es la del último mensaje (`Bloqueo: soltar (no es el último)`).
  Evita que dos mensajes seguidos del mismo cliente se procesen a la vez (pregunta repetida, caso Jaime de Monteys).

**Captación Leads Mobilia (`bbX5mwUMYPdcp2kh`)**
- Antes de la bienvenida: `Mensajes previos` (GET mensajes de la conversación) → `¿Bienvenida ya enviada?` (ya hay una
  bienvenida con `ref-<ref>`) → sí: `Nota solicitud repetida` (nota privada, sin reenviar) · no: `Switch3` como antes.
  `Switch3` lee el inmueble de `Saca Descripción` directamente.
- Saludo sin nombre: si Mobilia manda el nombre vacío o "No facilitado", la bienvenida dice "Hola 👋" en vez de "Hola **".

**Pendiente de probar**: mi conversación de pruebas (conv 215, contacto 218) ya no existe en Chatwoot.
**Detectado, sin tocar**: solicitudes de Mobilia sin nombre fallan en `Crear cliente1` / `Enlaza_Solicitud1` y no
reciben bienvenida (05/10: +34622052160 ref 1202 y 626287561 ref 1203, ambas de venta).

## 14/10 — Orden de las preguntas de venta (Instagram)

Prompt de Instagram: en venta, primero "¿es para vivir o como inversión?" (va en el mensaje de apertura) y después
"¿necesitáis vender alguna propiedad para poder comprar?" (si dice que sí, `Etiquetar`). Ajustados también la regla
especial de Rama B y el orden de los campos del resumen del aviso. Solicitudes de Mobilia sin cambios.

## 14/10 — Zona de la vivienda que vende (Instagram, venta)

Si responde que necesita vender (o lo menciona por su cuenta): tras `Etiquetar`, una sola pregunta sutil sobre en qué
zona (o dirección) tiene esa vivienda; sin insistir ni reformular. Responda o no, sigue con el flujo normal. La zona
pasa al resumen del aviso ("Necesita vender: sí (zona …)").

## 17/11 — Identidad de María y petición de llamada (subido 17/11 11:12)

Prompts de Instagram y de solicitudes:
- **¿Quién eres? / ¿eres humana? / ¿eres un bot?** → "Soy María, IA de Biban Inmobiliaria" y retoma la conversación.
  La presentación del primer mensaje (Instagram) sigue igual.
- **Nueva sección "SI EL CLIENTE PIDE HABLAR POR TELÉFONO"**: si pide que le llamen (o pregunta si puede llamar), primero
  aviso con `tipo_aviso` = `"llamada"` (`aviso_insta` en Instagram, `Aviso` en Mobilia), con un motivo que empieza por
  `QUIERE QUE LE LLAMEN` y lleva el resumen recogido hasta ese momento. Después le dice que avisa al equipo para
  coordinar una llamada (y, si no la dio, le pregunta qué franja le va mejor). Es una excepción a "un solo aviso" y a
  "gestión cerrada", y se lanza una sola vez por conversación.

Subido a n8n el 17/11 a las 11:12 (n8n estuvo caído, con error 503, del 16/11 ~23:00 al 17/11 ~11:00):
- **Agente AT** (`9l8UOsqXN3Bn53ao`): los dos prompts. `prompt solicitudes` se ha montado sobre la versión que había en n8n,
  que ya tenía los arreglos de octubre que faltaban en el repo; el fichero del repo queda sincronizado.
  Tools `Aviso_insta` y `Aviso`: la descripción y el `tipo_aviso` admiten `"llamada"`.
- **Aviso_insta** (`8zxiYZJE3BIHePAN`): `¿Aviso ya enviado?` deduplica por tipo. Un aviso `llamada` mira
  `aviso_insta_llamada_ref` y el resto, `aviso_insta_ref`, así que un aviso de llamada no queda bloqueado por el de
  cualificación ni se repite. `Marcar aviso enviado` guarda `aviso_insta_llamada_ref`/`_fecha` en los de llamada.
- **Aviso** (`jjJkk3l6Z6fzW64u`): `Filter` deja pasar `tipo_aviso` = `llamada` aunque el contacto tenga `aviso` = `si`.
  La deduplicación por tipo (`aviso_mobilia_llamada`) ya existía.

## 03/12 — Campaña de vendedores (plantilla `mensaje_etiqueta_vendedores`)

Plantilla de Meta `mensaje_etiqueta_vendedores` (es, MARKETING): cabecera con la foto de Begoña, {{1}} = nombre de pila y
botones «Valorar mi casa GRATIS» (URL), «Quiero hablar con vosotros» y «Ahora mismo no, Gracias».

**Flujos nuevos**
| Id | Flujo | Estado |
|---|---|---|
| `KSIB5bddcKMx59YW` | BIBAN · Imagen de la campaña vendedores | activo: sirve la foto en `/webhook/biban-campana-vendedores-imagen` (Meta la descarga al mandar) |
| `GXBCu3EjYXMK0pLl` | BIBAN · Campaña vendedores · un contacto | **inactivo** tras el envío. POST `{conversacion_id}` con la credencial «Campaña vendedores · webhook interno» |
| `4ibxlSwN2BXZqs77` | BIBAN · Campaña vendedores · deshacer | activo: quita atributos, etiqueta y la plantilla de la memoria si Meta la rechaza |
| `e3TH46Jo4tlhntXG` | Aviso_vendedores | tool: `plantilla_aviso_interno` a la oficina (+34 977 873 404), tipos `llamada` y `compra`, una vez por tipo (`aviso_vend_<tipo>`), etiqueta 4-intevenir |
| `dyxqYGiMyFFtfZJb` | Cartera venta | tool: viviendas en venta publicadas en propietats.bibangestio.com/es/venta |

**Envío por contacto**: guardia (buzón 2, baja de envíos masivos / `ya_no_busca`, bot Off, atributo `campana_vendedores`,
plantilla ya en los últimos mensajes, candado Redis 48 h). Manda por Chatwoot con
`processed_params: {header: {media_url, media_type: 'image'}, body: {'1': nombre}}`, comprueba el estado a los 6 s y deja
`campana_vendedores` (fecha), `campana_vendedores_msg`, la etiqueta `campana_vendedores` y el texto de la plantilla en
`n8n_chat_histories` (mensaje `ai`, session_id = teléfono) para que María sepa que se mandó.

**Agente AT** (copia previa: `ZJXsOa8a0M9VOeJk` «BACKUP Agente AT 03-12 (no activar)»): tools `Aviso_vendedores` y
`Cartera`, y bloque «CAMPAÑA DE VENDEDORES» que el nodo PROMPT añade al final si la conversación tiene
`campana_vendedores` de los últimos 30 días:
- «Quiero hablar con vosotros» → pregunta cuándo le viene bien que le llame el equipo de Biban Asesores → aviso `llamada` → confirma.
- «Ahora mismo no, Gracias» → pregunta si ya vendió y si necesita comprar → «perfecto, el equipo lo tiene en cuenta»;
  si quiere comprar, aviso `compra` y le ofrece viviendas de la cartera (solo las que devuelve `Cartera`).
Los botones del envío masivo de pisos (`Me interesa` / `Ya no busco vivienda`) siguen igual: estos textos no los activan.

**Envío del 03/12**: 70 conversaciones con la etiqueta `vendedores`; 17 apartadas porque dijeron que no venden, ya
vendieron, son de alquiler o lo tienen en exclusiva con otra agencia. 53 enviadas: ninguna rechazada por Meta
(a los 2 min: 38 entregadas, 12 leídas, 3 enviadas). La prueba al teléfono de Jaime la frenó Meta con 131049
(límite de marketing por usuario); la lógica de María se probó simulando el webhook de Chatwoot.
- 03/12 (después): a petición de Jaime se mandó también a las 17 apartadas. Total 70 enviadas, ninguna rechazada por Meta.
  El flujo de envío vuelve a estar inactivo.

## 10/12 — Leads de propietarios (formulario de Meta)

Entran por un anuncio de Meta con formulario que abre WhatsApp con un texto automático («He completado el formulario…»,
a veces en otro idioma) y los campos `Full name`, `¿ Cuál es tu objetivo?` («Vender una propiedad» / «Poner en
Alquiler»), `¿En qué zona o población ?`, `Phone number` y `Email`. Hasta hoy caían en el embudo de solicitudes sin
inmueble y María solo contestaba «un compañero revisará tu consulta», sin aviso.

**Agente AT** (copia previa: `qVSANqA05dmtOXHd` «BACKUP Agente AT 10-12 (no activar)»):
- `¿Lead propietario?` (Code, entre `prompt solicitudes` / `prompt Instagram` y `PROMPT`): si el lote trae el formulario,
  o la conversación tiene `lead_propietario` de los últimos 60 días, cambia el prompt por el guion de propietarios
  (`n8n/prompts/biban_propietarios_v1.md`) con la ficha del formulario. Si no, pasa el item tal cual.
- Rama en paralelo desde `Consultar Etiquetas Contacto`: `Formulario propietario` → `¿Guardar propietario?` →
  `Guardar lead propietario` (atributos `lead_propietario`, `lead_zona`, `lead_nombre`, `lead_email`, `lead_telefono`,
  `lead_propietario_fecha`) → `Etiqueta propietario` (etiqueta `propietario`).
- Guion: preséntate; tres preguntas de una en una (dónde está exactamente la vivienda y qué tipo es, cuándo quiere
  vender o alquilar, si es prioritario y por qué); aviso a la oficina con `Aviso_vendedores` tipo `propietario`
  (`VENDER | Ubicación | Tipo | Cuándo | Prioridad | Email | Observaciones`); despedida con la valoración online.
  Sin aviso si fue un error o ya no quiere vender; si en realidad busca comprar o alquilar, webs de venta/alquiler y
  formulario de preferencias.

**Aviso_vendedores** (`e3TH46Jo4tlhntXG`): nuevo tipo `propietario` («Lead propietario (formulario Meta): QUIERE
VENDER / ALQUILAR SU VIVIENDA»). El destino es la oficina, salvo el teléfono de pruebas de Jaime (+34608563923), cuyos
avisos le llegan a él.

Probado con la conversación de pruebas de Jaime simulando el webhook de Chatwoot: presentación, las tres preguntas,
aviso con todos los datos y despedida.

## 11/12 — Leads de propietarios de la hoja de Meta (plantilla_abierta) y etiqueta leads_propietarios

- Etiqueta nueva de Chatwoot `leads_propietarios` en las 13 conversaciones que entraron con el formulario. Agente AT
  (`Etiqueta propietario`) la pone ahora en vez de `propietario`.
- **n8n se cayó la noche del 10 al 11/12** (sin ejecuciones de ~21:20 a ~13:00): se perdieron los mensajes de dos leads
  (973 y 974). Se repitieron a mano por el webhook y María les contestó con el guion de propietarios.
- Guion de propietarios: María no dice que pasa nada al equipo hasta la despedida, después del aviso.

**Flujos nuevos**
| Id | Flujo |
|---|---|
| `tEUocCxs2qgdRAEW` | BIBAN · Leads propietarios (hoja → WhatsApp): cada 15 min lee la hoja de leads del formulario (export CSV; la hoja tiene que seguir compartida con el enlace) y pasa al subflujo los leads de más de 15 min y menos de 14 días. Fuera: «No Whatts», «Fue un Error», fijos y teléfonos del equipo. `POST /webhook/biban-leads-propietarios` lo lanza a mano (`{leads:[…]}` para pruebas). |
| `PEpDl0O1zMhHUsBq` | BIBAN · Leads propietarios · un lead: salta si ya se procesó (Redis `lead_prop_hoja_<id>`, 90 días), si ya escribió por WhatsApp (su email en un mensaje entrante, o un mensaje suyo de los últimos 30 días) o si ya es lead de propietario. Si no, crea contacto y conversación si hace falta y manda `plantilla_abierta` ({{1}} nombre de pila, {{2}} bienvenida de propietario con la primera pregunta), con atributos `lead_*`, etiqueta `leads_propietarios` y la bienvenida en la memoria de María. |

Primera pasada (11/12): 18 leads en la hoja; 4 sin WhatsApp con nosotros → bienvenida (3 entregadas, 1 sin WhatsApp:
131026, nota privada para llamarle); 10 ya habían escrito; 4 fuera (No Whatts ×2, Fue un Error, Isac).

## 14/12 — Título propio para los avisos de captación de Meta

La oficina pidió diferenciar en WhatsApp los avisos de leads de propietarios («¡LEAD QUIERE AGENDAR!» es la cabecera
fija de `plantilla_aviso_interno`). Plantilla nueva en Meta `aviso_captacion_meta` (es, UTILITY, id 1404536838247151):
cabecera «LEAD CAPTACIÓN META», cuerpo Nombre / Teléfono / Objetivo / resumen en negrita, pie «La IA de Biban.».
Aprobada por Meta el 14/12 (la recategorizó como MARKETING).

**Aviso_vendedores**: `¿Ya avisado?` → `¿Captación Meta?` (tipo `propietario`) → `Teléfono oficina (captación Meta)`
con la plantilla nueva (Objetivo = «Quiere vender su vivienda» / «Quiere poner su vivienda en alquiler»). Si Meta la
rechaza o aún no está aprobada, su salida de error manda el aviso con `plantilla_aviso_interno` como antes. Los avisos
de la campaña de vendedores (`llamada`, `compra`) no cambian.

## 22/12 — Caída de n8n y etiqueta `leads_propietarios` también en el contacto

- **n8n caído del 21/12 19:30 al 22/12 ~10:30** (los nodos Code daban «Task request timed out… task runner is
  currently down»). Se perdió un solo mensaje: un lead de propietario con el formulario (conv. 1113), repetido a mano
  por el webhook; María le contestó con el guion. Seguimientos y la hoja de leads no hay que repetirlos: ambos
  funcionan por «X horas o más» / ventana de 14 días con marca de ya hecho, y la primera pasada buena los recuperó.
- La etiqueta `leads_propietarios` sólo estaba en la **conversación**; la vista de Contactos de Chatwoot no la
  mostraba. Se puso a mano en los 32 contactos y ahora se pone sola:
  - **Agente AT**: `Etiqueta propietario` → `Etiquetas del contacto (propietario)` (GET `/contacts/{id}/labels`) →
    `Etiqueta contacto propietario` (POST con las de antes + `leads_propietarios`).
  - **Leads propietarios · un lead**: rama paralela desde `Etiqueta` con los mismos dos nodos (colocados arriba
    para que el subflujo siga devolviendo `Salida`).

## 23/12 — Propietarios: María se presenta sin «IA» y sin signos de apertura

Petición de Jaime: en el primer mensaje María se presenta solo como «María, de Biban Inmobiliaria» (sin «IA»); sin
`¡` ni `¿` (solo el signo de cierre) y sin punto al final de los mensajes. Solo en el embudo de propietarios.
- `biban_propietarios_v1.md` (en vivo dentro de `¿Lead propietario?`): identidad, regla de puntuación y ejemplos.
  Si le preguntan si es una persona o una IA, dice la verdad (asistente virtual de Biban); nunca que es una persona.
- **Agente AT**, `Envio 1º…5º Mensaje` y `Envió Mensaje Total`: si `PROMPT.embudo` = `propietario`, quitan `¡¿` y el
  punto final de cada burbuja (no toca `...` ni `…`). El resto de embudos, igual que antes.
- **Leads propietarios (hoja)**, `Leads candidatos`: la bienvenida de `plantilla_abierta` ya no dice «IA» ni usa `¿`.

## 23/12 (2) — Puntuación en todas las conversaciones y sin doble presentación a los leads de la hoja

- **Todas las conversaciones de María** (Instagram, solicitudes, propietarios): sin `¡`/`¿` y sin punto final. Regla
  en `prompt Instagram` y `prompt solicitudes`, y los nodos de envío (`Envio 1º…5º Mensaje`, `Envió Mensaje Total`)
  ya limpian todas las burbujas, no solo las de propietarios.
- «Quién eres»: «Soy María, de Biban Inmobiliaria 😊»; si pregunta directamente si es persona/bot/IA, dice la verdad
  (asistente virtual de Biban). Bloque de la campaña de vendedores: «Tú eres María, de Biban».
- **Doble presentación** (conv. 1194): a un lead de la hoja le llegó la bienvenida (`plantilla_abierta`) y, al
  escribir después con el formulario, María se presentó otra vez y repitió la pregunta. `¿Lead propietario?` ya no
  lo trata como primer mensaje si la conversación tiene `lead_origen` o `lead_propietario` de antes: no se presenta
  ni repite la bienvenida, y retoma la pregunta pendiente en una frase.
- `biban_instagram_v2.md` y `biban_solicitudes_v2.md` vuelven a ser copia exacta de lo que hay en vivo.
