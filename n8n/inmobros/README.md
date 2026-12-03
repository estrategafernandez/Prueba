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
| Aviso de que es una IA | Plantillas de bienvenida («soy la IA de Inmobros», pie «IA de Inmobros.») y prompt §1 (obligatorio en la primera respuesta si el cliente escribe directamente) |
| Detección de intención | Prompt §4 → herramienta `actualizar_ficha_lead` (etiquetas `int_*` y atributo `intencion`) |
| 4-5 preguntas de cualificación | Prompt §6 (preguntas por defecto, **pendientes de que Inmobros las valide**) |
| Captación de propietarios con argumentos de valor | Prompt §8 → `aviso_equipo` tipo `propietario` |
| Dudas sobre inmuebles con datos de Inmovilla | Herramienta `consultar_inmueble` (caché `cache_inmuebles` + zonas de Inmovilla); la ficha va en el contexto de cada turno |
| Solicitud de visita, sin agendar | Prompt §7 → `aviso_equipo` tipo `visita` con la disponibilidad del cliente |
| Derivación al comercial asignado en Inmovilla | `Aviso_Interno`: el comercial se busca por `keyagente`, se le asigna la conversación en Chatwoot, se deja una nota y se le avisa por WhatsApp |
| Llamadas no comerciales o para una persona concreta | Prompt §9 → `aviso_equipo` tipo `devolver_llamada` |
| Avisos al equipo | Plantilla de utilidad `aviso_intervencion` al comercial y a quien tenga `recibe_todos`, con botón que abre la conversación en el panel |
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
   5. envía la bienvenida: mensaje libre si la ventana de 24 h está abierta y, si no, la plantilla
      `bienvenida_lead_alquiler` (inmuebles en alquiler) o `bienvenida_lead_compra` (todo lo demás);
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
| `nuevo_lead` | 24 h | `seguimiento_1` | `z_seguimiento1` |
| `z_seguimiento1` | 48 h | `seguimiento_2_oficial` | `z_seguimiento2` (fin de la secuencia) |

Son dos recordatorios, como en DCano. Los dos llevan botones de respuesta rápida,
y el asistente retoma la conversación cuando el cliente pulsa uno.

La secuencia se para en cualquiera de estos casos:
- el cliente contesta;
- la conversación está resuelta;
- el contacto tiene `bot = Off`;
- la conversación tiene alguna de estas etiquetas: `conversando`, `cualificado`,
  `no_cualifica`, `visita_solicitada`, `propietario`, `devolver_llamada`,
  `intervenir`, `revisar_telefono` o `z_seguimiento2`.

Cada envío deja una nota «SEGUIMIENTO N» en el panel y se guarda en la memoria de la IA.

### 3.4 Herramientas del agente

| Herramienta | Subworkflow | Qué hace |
|---|---|---|
| `consultar_inmueble` | Consultar_Inmueble | Busca por referencia (acepta «320» → `BRO00320`) o ID en `cache_inmuebles` y devuelve una ficha legible: precio, metros, habitaciones, zona, extras, certificado, disponibilidad, descripción |
| `actualizar_ficha_lead` | Etiquetar_conversacion | Guarda la intención (etiqueta `int_*` y atributo), el estado (`conversando`/`no_cualifica`) y el resumen de `cualificacion`. Quita `nuevo_lead` |
| `aviso_equipo` | Aviso_Interno | Tipos `cualificado`, `visita`, `propietario`, `devolver_llamada` e `intervenir`. Pone la etiqueta del tipo, guarda `comercial` y `disponibilidad_visita`, asigna la conversación al comercial, deja una nota con mención y envía la plantilla `aviso_intervencion` al comercial y a quien tenga `recibe_todos` |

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

## 6. Plantillas de WhatsApp (Meta)

Son las mismas plantillas que tiene DCano: mismo nombre, mismo texto, mismos
botones y misma categoría. Solo cambian el **pie** y la marca:
- pie «DCANO Real Estate» → «Inmobros»;
- pie «IA de DCano Real Estate.» → «IA de Inmobros.»;
- en las bienvenidas, «soy Sofía de DCANO» → «soy la IA de Inmobros».

Se dieron de alta el **3-12-2026** en la cuenta de WhatsApp Business de Inmobros
(`1404955628118780`), todas en idioma `es` y categoría Marketing. Quedaron
**pendientes de revisión por Meta**. La definición exacta está en
[`meta/plantillas_inmobros.json`](meta/plantillas_inmobros.json); captación y
seguimiento leen de ahí los textos al construirse.

| Plantilla | Texto | Pie | Botones | Uso en Inmobros |
|---|---|---|---|---|
| `bienvenida_lead_compra` | Hola \*{{1}}\*, soy la IA de Inmobros. Hemos recibido tu interés en la propiedad a la venta: {{2}} \*¿Quieres que organicemos una visita?\* | IA de Inmobros. | | Captación (venta y resto) |
| `bienvenida_lead_alquiler` | Igual que la de compra, pero «en alquiler» | IA de Inmobros. | | Captación (alquiler) |
| `seguimiento_1` | Hola \*{{1}}\*, ¿Te sigue interesando visitar el inmueble o necesitas más información? | | Me sigue interesando / Necesito más información | Seguimiento, 1.º |
| `seguimiento_2_oficial` | Hola de nuevo \*{{1}}\*, Hace unos días estamos intentando contactar contigo porque mostraste interés por el inmueble de arriba. \*¿Sigues interesado en este inmueble o quieres que te enseñemos otras alternativas?\* | | Me sigue interesando / Quiero ver otros inmuebles | Seguimiento, 2.º |
| `plantilla_abierta` | Hola \*{{1}}\*, {{2}} Un saludo, que tengas buen día. | Inmobros | | Libre. Sirve de alternativa para los avisos si Meta no aprueba `aviso_intervencion` |
| `confirmacion_visita` | Hola \*{{1}}\*, Tu visita es hoy a las \*{{2}}\* ¿Nos confirmas tu asistencia? | Inmobros | ¡Sí, confirmo! | Ninguno: Inmobros no agenda visitas |
| `seguimiento_visita` | Hola \*{{1}}\*, Hace unas horas tuvimos una visita. Coméntame, \*¿qué te ha parecido la propiedad?\* | Inmobros | | Ninguno por ahora |

### Plantilla propia de Inmobros: `aviso_intervencion` (Utilidad)

Es para los avisos internos al equipo. No existe en DCano. Se creó el 3-12-2026 en
categoría **Utilidad**, que es más barata que Marketing y la adecuada para avisos
internos; está pendiente de revisión.

```
[Cabecera] Aviso interno
Hola {{1}}, una conversación de WhatsApp necesita tu intervención.

*Motivo:* {{2}}
*Cliente:* {{3}}
*Teléfono:* {{4}}
*Detalle:* {{5}}

Puedes atenderla desde el panel de Inmobros.
[Pie] Inmobros
[Botón URL] Abrir conversación → https://panel-inmobros.serversvisionarius.com/app/accounts/1/conversations/{{1}}
```

La envía `Aviso_Interno` con estas variables:

| Variable | Contenido |
|---|---|
| `{{1}}` | nombre del comercial |
| `{{2}}` | motivo según el tipo de aviso: «Lead cualificado: contactar con el cliente», «Visita solicitada: confirmar día y hora», «Propietario que quiere vender o alquilar: llamar para valorar», «Devolver la llamada» o «Entrar en la conversación» |
| `{{3}}` | cliente |
| `{{4}}` | teléfono del cliente |
| `{{5}}` | resumen de la IA + disponibilidad + inmueble + comercial |
| botón | ID de la conversación en Chatwoot |

Si Meta la rechaza o la pasa a Marketing, hay que cambiar el nombre en el nodo
«Enviar aviso por WhatsApp» de Aviso_Interno. Se puede volver a `plantilla_abierta`,
que solo tiene 2 variables (nombre y texto).

Variables de las plantillas copiadas de DCano:
- `{{1}}` es siempre el nombre de pila del cliente o del comercial.
- En las bienvenidas, `{{2}}` es el título del inmueble con la referencia, por
  ejemplo «Piso en Los Valles (ref. BRO00320)».
- En `plantilla_abierta`, `{{2}}` es un texto libre en una sola línea.

`bienvenida_lead_alquiler` no se pudo copiar de DCano: no quedaba su texto en el
historial de su n8n. Se ha creado igual que la de compra, cambiando «a la venta»
por «en alquiler».

Para ver el estado de revisión: Meta Business Suite → WhatsApp Manager →
Plantillas de mensajes, o la bandeja de WhatsApp en Chatwoot cuando las sincronice.

---

## 7. Puesta en marcha (en este orden)

1. **Credencial de OpenAI** en n8n. Asignarla a los nodos «Modelo OpenAI» y
   «Transcribir audio» de AsistenteWhatsapp.
2. **Plantillas de Meta** (§6) aprobadas: las 7 de DCano y `aviso_intervencion`. Ya están creadas y pendientes de revisión.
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
| Inmobros | Preguntas y criterios de cualificación (§6 del prompt); teléfonos de WhatsApp de los comerciales y quién recibe todos los avisos |
| Visionarius | Credencial de OpenAI; vigilar la aprobación de las plantillas en Meta; usuarios de Chatwoot para los comerciales |
| Más adelante | Asistente telefónico (falta elegir la plataforma); avisos por email (no hay credencial SMTP/Gmail en n8n; hoy los avisos van por WhatsApp y nota en el panel) |
