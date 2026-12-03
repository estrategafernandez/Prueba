# Inmobros: asistente IA de WhatsApp (n8n + Chatwoot)

Implementación de la cláusula 1 del *Acuerdo de servicios de IA* con Inmobros,
tomando como modelo el desarrollo de DCano.

- n8n: `https://n8n-inmobros.serversvisionarius.com`
- Chatwoot: `https://panel-inmobros.serversvisionarius.com` (cuenta 1, bandeja de WhatsApp = inbox **1**)

> **Estado a 3-12-2026: todo construido y DESACTIVADO.** Además, los tres
> workflows que envían mensajes tienen `MODO_PRUEBA = true` con la lista de
> teléfonos vacía. Mientras siga así, nadie recibe nada.

Las copias de este directorio llevan los secretos sustituidos por marcadores
(`__CHATWOOT_API_ACCESS_TOKEN__`, `__INMOVILLA_TOKEN__`…). **No se pueden importar tal
cual:** la versión buena es la que está en n8n.

| Carpeta | Contenido |
|---|---|
| `backup_2026-12-03/` | los 26 workflows tal y como estaban **antes** de tocarlos (copiados de DCano) |
| `workflows/` | versión **nueva** de los 8 workflows creados o adaptados |
| `prompts/asistente_whatsapp_v1.md` | prompt del asistente; es el *system message* del nodo «Agente Inmobros» |

---

## 1. Del contrato a los workflows

| Cláusula 1 del contrato | Dónde se resuelve |
|---|---|
| Recoger las solicitudes de Inmovilla y portales e iniciar la conversación | **EnviarPlantillaNuevosLeadsInmovilla** |
| Aviso de que es una IA | Plantilla de bienvenida («soy la IA de Inmobros») y prompt §1 (obligatorio en la primera respuesta si el cliente escribe directamente) |
| Detección de intención | Prompt §4 → herramienta `actualizar_ficha_lead` (etiquetas `int_*` y atributo `intencion`) |
| 4-5 preguntas de cualificación | Prompt §6 (preguntas por defecto, **pendientes de que Inmobros las valide**) |
| Captación de propietarios con argumentos de valor | Prompt §8 → `aviso_equipo` tipo `propietario` |
| Dudas sobre inmuebles con datos de Inmovilla | Herramienta `consultar_inmueble` (caché `cache_inmuebles` + zonas de Inmovilla); la ficha va en el contexto de cada turno |
| Solicitud de visita, sin agendar | Prompt §7 → `aviso_equipo` tipo `visita` con la disponibilidad del cliente |
| Derivación al comercial asignado en Inmovilla | `Aviso_Interno`: el comercial se busca por `keyagente`, se le asigna la conversación en Chatwoot, se deja una nota y se le avisa por WhatsApp |
| Llamadas no comerciales o para una persona concreta | Prompt §9 → `aviso_equipo` tipo `devolver_llamada` |
| Avisos al equipo | Plantilla de WhatsApp `aviso_equipo` al comercial y a quien tenga `recibe_todos` |
| Panel híbrido: etiquetas y asistente on/off | Etiquetas y atributos de Chatwoot; atributo de contacto `bot` = `Off` apaga la IA para ese cliente |
| Seguimiento automático de quien no contesta | **Seguimiento leads sin respuesta** |
| 24/7 | El asistente responde a cualquier hora; captación y seguimiento solo envían dentro de su franja horaria |
| Asistente telefónico | **Pendiente.** Se hará después del WhatsApp; falta elegir la plataforma de voz |

---

## 2. Workflows

| ID | Nombre | Estado | Qué hace |
|---|---|---|---|
| `U5VaJ5KLcyGsj9s2` | EnviarPlantillaNuevosLeadsInmovilla | off | Captación de leads de portales (§3.1) |
| `xgwuZP2wIagQhbgb` | AsistenteWhatsapp | off | El asistente IA (§3.2) |
| `RRoEt9KDqneZJWvY` | Seguimiento leads sin respuesta | off | Recordatorios a quien no contesta (§3.3) |
| `GezG2df74AaclU6o` | InsertarPostgressMensajesHumanos | off | Guarda en la memoria de la IA lo que escribe el equipo desde el panel y lo que escribe el cliente con la IA apagada |
| `MbcCRP41S1pHjApt` | Etiquetar_conversacion | publicado* | Herramienta `actualizar_ficha_lead` |
| `qlVERR7yNPRcBtQ1` | Consultar_Inmueble | publicado* | Herramienta `consultar_inmueble` |
| `U1CmFsOEPppHczD9` | Aviso_Interno | publicado* | Herramienta `aviso_equipo` |
| `hZnTGGeFwol4lyeA` | cambiar_etiquetas | off | Copia de DCano, apuntada ya a panel-inmobros. Ningún flujo nuevo la usa |
| `VUg21VfNlD68RBRO` | ACTUALIZAR_INMUEBLES | on | Ya estaba activo y no se ha tocado. Mantiene `cache_inmuebles` al día desde Inmovilla |

\* Son subworkflows **sin disparador propio**: solo se ejecutan si otro workflow
los llama. n8n obliga a publicarlos antes de poder publicar los workflows que los usan.

### Copias de DCano que sobran

Ningún flujo nuevo las usa. Se pueden borrar cuando todo esté en marcha (hay copia en `backup_2026-12-03/`):

- BuscarDisponibilidadEInsertarGoogleCalendar: Inmobros no agenda visitas
- DCano Wordpress
- Captacion (Gmail de DCano)
- BuscarInformaciónInmueble, BuscarInmueble, Búsqueda descripción: sustituidos por Consultar_Inmueble
- RecogerCiudadInmueble, RecogerTipoInmueble, RecogerZonaInmueble
- VOLCADO_AGENTES, VOLCADO_TIPOS_INMUEBLES, VolcadoInmueblesInicial, VolcadoZonasInmuebles: volcados iniciales que ya se hicieron
- Pruebas conexiones inmovilla, My workflow, My workflow 2
- Borrar Memoria, Eliminar memoria

---

## 3. Cómo funciona

### 3.1 Captación: EnviarPlantillaNuevosLeadsInmovilla

Se ejecuta cada 10 minutos, solo entre las 9:00 y las 21:00 (hora de Madrid).

1. Pide a Inmovilla los leads de las últimas 36 h (`propiedades/?leads`, paginado)
   y descarta los que ya están en la tabla `LeadsInmobros`.
2. Normaliza el teléfono y quita duplicados. En `MODO_PRUEBA` solo deja pasar los
   teléfonos de la lista. Procesa como máximo 15 leads por pasada.
3. Para cada lead:
   1. ficha del inmueble (caché) y comercial asignado (Inmovilla `usuarios`);
      si el comercial no está en `ComercialesInmobros`, lo da de alta;
   2. busca o crea el contacto en Chatwoot (con `bot = On`) y la conversación en la bandeja de WhatsApp;
   3. pone las etiquetas `nuevo_lead` + `int_compra`/`int_alquiler` (o
      `revisar_telefono` si el teléfono no es válido) y los atributos `ref_inmueble`,
      `portal`, `comercial` e `intencion`;
   4. asigna la conversación al comercial (si tiene usuario de Chatwoot) y deja una nota privada con el mensaje del lead;
   5. envía la bienvenida: mensaje libre si la ventana de 24 h está abierta y, si no, la plantilla `bienvenida_lead`;
   6. a los 45 s comprueba si WhatsApp lo entregó. Si falló, etiqueta
      `revisar_telefono` y deja una nota;
   7. guarda el lead en `LeadsInmobros` y la bienvenida en la memoria de la IA.

Ajustes, en el nodo **Configuracion**: franja horaria, `MODO_PRUEBA`, `TELEFONOS_PRUEBA` y `MAX_LEADS_POR_PASADA`.

### 3.2 Asistente: AsistenteWhatsapp

La regla de Chatwoot «IA · Mensaje entrante → Asistente WhatsApp» manda cada mensaje entrante de la bandeja 1 al webhook
`/webhook/inmobros-asistente-whatsapp-3c9d71e2`.

1. **Filtro de entrada.** Solo pasan los mensajes que cumplen todo esto:
   - son entrantes y no privados, y llegan por la bandeja 1;
   - el contacto no tiene `bot = Off`;
   - el remitente no es un comercial (teléfono en `ComercialesInmobros`);
   - el teléfono está en la lista, si `MODO_PRUEBA` está activo.
2. Si la conversación tenía `nuevo_lead`, la pasa a `conversando`.
3. Las notas de voz se transcriben con OpenAI. Las imágenes llegan como «[imagen]».
4. Junta los mensajes seguidos: espera 20 s (Redis) y solo responde al último.
5. Prepara el contexto del turno: datos del cliente, fecha, fichas de los inmuebles por los que preguntó, comercial y ficha del lead.
6. **Agente Inmobros** responde con estos elementos:
   - modelo OpenAI `gpt-5.1`, temperatura 0;
   - memoria en Postgres `n8n_chat_histories`, clave = teléfono, últimos 30 mensajes;
   - las tres herramientas.
7. Parte la respuesta en un máximo de 4 mensajes y los envía con 1,8 s de separación.
8. Si la IA falla, manda un mensaje de respaldo y etiqueta `intervenir` para que entre una persona.

`InsertarPostgressMensajesHumanos` (regla «IA · Mensajes de la bandeja → Memoria del asistente») mantiene la memoria al día. Así, cuando un comercial
escribe desde el panel o se vuelve a encender la IA, esta sabe lo que se ha hablado.

### 3.3 Seguimiento: Seguimiento leads sin respuesta

Se ejecuta en el minuto 17 de cada hora y solo envía entre las 10:00 y las 20:00.
Busca conversaciones de la bandeja 1 por etiqueta y, si el cliente no ha contestado desde nuestro último mensaje:

| Etiqueta actual | Espera | Envía | Etiqueta nueva |
|---|---|---|---|
| `nuevo_lead` | 24 h | `seguimiento_lead_1` | `z_seguimiento1` |
| `z_seguimiento1` | 48 h | `seguimiento_lead_2` | `z_seguimiento2` |
| `z_seguimiento2` | 96 h | `seguimiento_lead_3` (despedida) | `z_seguimiento3` |

La secuencia se para en cualquiera de estos casos:
- el cliente contesta;
- la conversación está resuelta;
- el contacto tiene `bot = Off`;
- la conversación tiene alguna de estas etiquetas: `conversando`, `cualificado`,
  `no_cualifica`, `visita_solicitada`, `propietario`, `devolver_llamada`,
  `intervenir`, `revisar_telefono` o `z_seguimiento3`.

Cada envío deja una nota «SEGUIMIENTO N» en el panel y se guarda en la memoria de la IA.

### 3.4 Herramientas del agente

| Herramienta | Subworkflow | Qué hace |
|---|---|---|
| `consultar_inmueble` | Consultar_Inmueble | Busca por referencia (acepta «320» → `BRO00320`) o ID en `cache_inmuebles` y devuelve una ficha legible: precio, metros, habitaciones, zona, extras, certificado, disponibilidad, descripción |
| `actualizar_ficha_lead` | Etiquetar_conversacion | Guarda la intención (etiqueta `int_*` y atributo), el estado (`conversando`/`no_cualifica`) y el resumen de `cualificacion`. Quita `nuevo_lead` |
| `aviso_equipo` | Aviso_Interno | Tipos `cualificado`, `visita`, `propietario`, `devolver_llamada` e `intervenir`. Pone la etiqueta del tipo, guarda `comercial` y `disponibilidad_visita`, asigna la conversación al comercial, deja una nota con mención y envía la plantilla `aviso_equipo` al comercial y a quien tenga `recibe_todos` |

El token de WhatsApp (Meta) para los avisos no está en n8n: se lee en el momento
de la configuración de la bandeja de Chatwoot.

---

## 4. Configuración de Chatwoot (ya creada)

**Etiquetas**

| Grupo | Etiquetas |
|---|---|
| Estado | `nuevo_lead`, `conversando`, `cualificado`, `no_cualifica`, `visita_solicitada`, `propietario`, `devolver_llamada`, `intervenir`, `revisar_telefono` |
| Intención | `int_compra`, `int_alquiler`, `int_local`, `int_terreno`, `int_propietario` |
| Seguimiento | `z_seguimiento1`, `z_seguimiento2`, `z_seguimiento3` |

**Atributos personalizados**

| Ámbito | Atributos |
|---|---|
| Contacto | `bot` (lista On/Off). Con `Off`, la IA no contesta y el seguimiento no escribe |
| Conversación | `intencion` (lista), `ref_inmueble`, `portal`, `comercial`, `cualificacion`, `disponibilidad_visita` |

**Reglas de automatización (activas)**

| Regla | Qué hace |
|---|---|
| 1 «IA · Mensaje entrante → Asistente WhatsApp» | Mensaje entrante en la bandeja 1 → webhook del asistente |
| 2 «IA · Mensajes de la bandeja → Memoria del asistente» | Cualquier mensaje en la bandeja 1 → `/webhook/inmobros-mensajes-equipo-5b8e2c41` |

Mientras los workflows estén desactivados, n8n contesta 404 a estas llamadas y no pasa nada.

## 5. Tablas de datos de n8n

| Tabla | ID | Columnas |
|---|---|---|
| `LeadsInmobros` | `9zZbESiywwwxNh5Q` | Telefono, IdInmueble, ReferenciaInmueble, Operacion, NombreCompleto, TituloInmueble, Portal, AgenteID, AgenteNombre, ConversacionId, FechaLead, EstadoEnvio, MensajeLead |
| `ComercialesInmobros` | `SxIheO5wc83xEfE4` | keyagente (ID de usuario en Inmovilla), nombre, email, telefono_whatsapp, chatwoot_agent_id, recibe_avisos, recibe_todos |

---

## 6. Plantillas de WhatsApp que hay que crear en Meta

Las cinco plantillas van en idioma **es (Español)** y tienen 2 variables de cuerpo.

| Nombre | Categoría | Texto |
|---|---|---|
| `bienvenida_lead` | Utilidad | Hola {{1}}, soy la IA de Inmobros. Hemos recibido tu solicitud sobre {{2}}. ¿Te ayudo con alguna duda o prefieres que te cuente más? Si en algún momento quieres hablar con una persona del equipo, dímelo y te pongo en contacto. |
| `seguimiento_lead_1` | Marketing* | Hola {{1}}, te escribo de nuevo desde Inmobros por {{2}}. ¿Te sigue interesando? Si quieres, te resuelvo cualquier duda o te ayudo a organizar una visita. |
| `seguimiento_lead_2` | Marketing* | Hola {{1}}, sigo por aquí para ayudarte con {{2}} o con cualquier otro inmueble que estés buscando. ¿Te cuento algo? |
| `seguimiento_lead_3` | Marketing* | Hola {{1}}, para no molestarte más, doy por cerrada tu solicitud sobre {{2}}. Si más adelante te interesa este u otro inmueble, escríbenos por aquí y te atendemos encantados. Un saludo del equipo de Inmobros. |
| `aviso_equipo` | Utilidad | Hola {{1}}, tienes un aviso de la IA de Inmobros: {{2}} Revisa la conversación en el panel. |

Las variables:
- `{{1}}` es siempre el nombre de pila (del cliente o del comercial).
- En la bienvenida y los seguimientos, `{{2}}` describe el inmueble, por ejemplo
  «el piso de 3 habitaciones en Los Valles (ref. BRO00320)».
- En `aviso_equipo`, `{{2}}` es el resumen en una sola línea, por ejemplo:
  `[VISITA SOLICITADA - CONFIRMAR] … // Disponibilidad: … // Ref: … // Cliente: … // Tel: … // Comercial: …`.

\* Meta suele clasificar los recordatorios como Marketing. Si las aprueba como Utilidad, mejor (son más baratas).

Si se cambia el texto o el nombre de una plantilla, hay que actualizarlo también en n8n:
- `bienvenida_lead`: en captación, nodo «Preparar lead» (texto del mensaje libre);
- seguimientos: en Seguimiento, nodo «Configuracion» (`PLANTILLAS`).

---

## 7. Puesta en marcha (en este orden)

1. **Credencial de OpenAI** en n8n. Asignarla a los nodos «Modelo OpenAI» y
   «Transcribir audio» de AsistenteWhatsapp.
2. **Plantillas de Meta** (§6) creadas y aprobadas.
3. **Comerciales** en la tabla `ComercialesInmobros`:
   - `keyagente`: la captación da de alta sola a los agentes que encuentra en los
     leads, o se puede rellenar a mano;
   - `telefono_whatsapp`;
   - `chatwoot_agent_id`, para asignarles las conversaciones;
   - `recibe_todos = true` para dirección.
4. **Preguntas y criterios de cualificación** validados por Inmobros. Se cambian en el prompt §6 y se copian
   al *system message* del nodo «Agente Inmobros».
5. **Prueba con teléfonos propios**:
   1. poner los teléfonos (formato `34600111222`) en `TELEFONOS_PRUEBA` de los
      tres workflows: captación (nodo Configuracion), asistente (nodo Filtro de entrada) y seguimiento (nodo
      Configuracion);
   2. publicar InsertarPostgressMensajesHumanos, AsistenteWhatsapp y EnviarPlantillaNuevosLeadsInmovilla;
   3. hacer una solicitud de prueba desde un portal, contestar, pedir visita, pedir hablar con alguien…
6. **Producción**: `MODO_PRUEBA = false` en los tres workflows y publicar también el Seguimiento.

## 8. Pendiente

| Quién | Qué |
|---|---|
| Inmobros | Preguntas y criterios de cualificación (§6 del prompt); teléfonos de WhatsApp de los comerciales y quién recibe todos los avisos; validar los textos de las plantillas |
| Visionarius | Credencial de OpenAI; dar de alta y aprobar las plantillas en Meta; usuarios de Chatwoot para los comerciales |
| Más adelante | Asistente telefónico (falta elegir la plataforma); avisos por email (no hay credencial SMTP/Gmail en n8n; hoy los avisos van por WhatsApp y nota en el panel) |
