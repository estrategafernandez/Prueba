# Inmobros: asistentes IA de WhatsApp y teléfono (n8n + Chatwoot + Retell)

Implementación de la cláusula 1 del *Acuerdo de servicios de IA* con Inmobros,
tomando como modelo el desarrollo de DCano.

- n8n: `https://n8n-inmobros.serversvisionarius.com`
- Chatwoot: `https://panel-inmobros.serversvisionarius.com` (cuenta 1, bandeja de WhatsApp = inbox **1**)

> **Estado a 8-12-2026: PUBLICADO EN MODO PRUEBA.** Captación, asistente,
> seguimiento y memoria están publicados, pero con `MODO_PRUEBA = true`: solo
> escriben y responden al teléfono de pruebas **34608563923**. Captación y asistente
> también atienden a David (**34623533072**) y a Mayte (**34604806226**), de Inmobros, que
> prueban como si fueran leads (§7). Los clientes reales no reciben nada. Para pasar a producción, ver §7.
>
> **Las dos asistentes se llaman Lucía** (9-12-2026). En el teléfono dice «soy Lucía, ía de
> Inmobros», con la misma voz y los mismos ajustes que Blue (§8). En WhatsApp se presenta
> como «Lucía, la IA de Inmobros». Las bienvenidas nuevas al estilo de Blue
> (`bienvenida_lucia_compra` y `bienvenida_lucia_alquiler`, §6) las **aprobó Meta el
> 10-12-2026** en categoría Utilidad, y captación las usa desde ese día.
>
> **El asistente telefónico (§8) sí está activo** en el +34 949 174 032 desde el 9-12-2026:
> quien llame a ese número habla con la IA. Sus avisos van a quien esté en
> `ComercialesInmobros`; hoy eso es solo el teléfono de pruebas.
>
> **⚠️ La cuenta de Retell se quedó sin saldo el 9-12-2026** (error 402 «Credit balance
> exhausted» durante las pruebas). Mientras no se recargue en Retell → Billing, el
> asistente telefónico **no puede atender llamadas**.

Las copias de este directorio llevan los secretos sustituidos por marcadores
(`__CHATWOOT_API_ACCESS_TOKEN__`, `__INMOVILLA_TOKEN__`…). **No se pueden importar tal
cual:** la versión buena es la que está en n8n.

| Carpeta | Contenido |
|---|---|
| `backup_2026-12-03/` | los 26 workflows tal y como estaban **antes** de tocarlos (copiados de DCano) |
| `workflows/` | versión **nueva** de los workflows creados o adaptados (WhatsApp, herramientas y teléfono) |
| `prompts/asistente_whatsapp_v1.md` | prompt del asistente; es el *system message* del nodo «Agente Inmobros» |
| `prompts/asistente_telefono_v2_flujo.md` | prompts del asistente telefónico: el global y el de cada nodo del flujo, con sus transiciones |
| `retell/` | agente y flujo conversacional de Retell, exportados de la API (sin claves) |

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
| `U5VaJ5KLcyGsj9s2` | EnviarPlantillaNuevosLeadsInmovilla | **en producción** (23-12) | Captación de leads de portales (§3.1) |
| `xgwuZP2wIagQhbgb` | AsistenteWhatsapp | **en producción** (23-12) | El asistente IA (§3.2) |
| `RRoEt9KDqneZJWvY` | Seguimiento leads sin respuesta | **en producción** (23-12) | Recordatorios a quien no contesta (§3.3) |
| `GezG2df74AaclU6o` | InsertarPostgressMensajesHumanos | publicado | Guarda en la memoria de la IA lo que escribe el equipo desde el panel y lo que escribe el cliente con la IA apagada |
| `MbcCRP41S1pHjApt` | Etiquetar_conversacion | publicado* | Herramienta `actualizar_ficha_lead` |
| `qlVERR7yNPRcBtQ1` | Consultar_Inmueble | publicado* | Herramienta `consultar_inmueble` |
| `U1CmFsOEPppHczD9` | Aviso_Interno | publicado* | Herramienta `aviso_equipo` |
| `eMTEuwpj5FvEyrWC` | Buscar_Inmuebles | publicado* | Herramienta `buscar_inmuebles` (la misma búsqueda que usa el teléfono) |
| `6e87ZmLuUxXlJD9R` | Recordatorio visita 3h antes | **off** (falta Google Calendar) | Recordatorio por WhatsApp 3 h antes de la visita (§3.9) |
| `q65mLlZEnzYBty00` | Seguimiento post-visita 24h después | **off** (falta Google Calendar) | Mensaje 24 h después de la visita (§3.9) |
| `Bgvc3QzBVZO5BLcl` | EnviarPlantillaVisita | publicado* (prueba) | Envía la plantilla de la visita por Chatwoot, deja la nota y la guarda en la memoria de la IA (§3.9) |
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

1. Junta los leads de dos fuentes y descarta los que ya están en la tabla `LeadsInmobros`:
   - `propiedades/?leads` de las últimas 36 h (paginado). **Hoy no devuelve nada.**
   - **Demandas de portal** (desde el 23-12-2026, ver abajo): es por donde entran de verdad
     los leads de Idealista, Fotocasa…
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
      `bienvenida_lucia_alquiler` (inmuebles en alquiler) o `bienvenida_lucia_compra` (todo lo demás).
      En `{{2}}` va el **enlace a la ficha del inmueble en la web de Inmobros**
      (inmobros.com, §3.6), nunca el de Idealista ni otro portal. Solo si el inmueble no
      está publicado en la web va el texto «título (ref. …)». El enlace también sale en la
      nota del lead («Ficha en la web»).
      Al publicar la captación, el script mira en Meta si las de Lucía (§6) están aprobadas:
      si lo están, usa esas; si no, vuelve a las antiguas (`bienvenida_lead_*`). Chatwoot guarda
      su propia copia del estado de las plantillas: tras una aprobación hay que sincronizarla
      (`POST /api/v1/accounts/1/inboxes/1/sync_templates`) o Chatwoot las sigue viendo
      pendientes. El mensaje libre lleva el mismo texto que la plantilla y acaba en
      «_IA de Inmobros_»;
   6. a los 45 s comprueba si WhatsApp lo entregó. Si falló, etiqueta
      `revisar_telefono` y deja una nota;
   7. guarda el lead en `LeadsInmobros` y la bienvenida en la memoria de la IA.

Ajustes, en el nodo **Configuracion**: franja horaria, `MODO_PRUEBA`, `TELEFONOS_PRUEBA` y `MAX_LEADS_POR_PASADA`.
En modo prueba no se aplica la franja horaria, porque solo se escribe a los teléfonos de
prueba. Al poner `MODO_PRUEBA = false` vuelve a aplicarse.

**Leads de portales que entran como demandas** (23-12-2026). La API de leads de Inmovilla
no devuelve nada: las peticiones de los portales entran como **demandas con medio 21**
(situación 26, «llamar»), creadas solas a cualquier hora. Cada pasada:
1. `demandas/?listado` (las 200 últimas) y se quedan las actualizadas en las últimas 36 h y
   no miradas aún (registro en los datos estáticos del workflow, 30 días). Como mucho 8 por
   pasada.
2. De cada una, `demandas/?cod_dem=` y el cliente (`clientes/?cod_cli=`). Solo valen las de
   **medio 21** creadas desde `DEMANDAS_DESDE` (`2026-12-23 00:00:00`): no se escribe a
   leads anteriores a la puesta en marcha.
3. **Teléfono**: el móvil del cliente (6/7, o con prefijo extranjero). Algunos portales solo
   dan el email: esos no se pueden contactar por WhatsApp y se saltan.
4. **Inmueble**: la demanda no trae la referencia, pero Inmovilla la crea con un rango de
   precio sacado del precio del inmueble (**desde = 70 %, hasta = 120 %**; en un alquiler,
   135 %). Se busca en la cartera captada el inmueble de ese precio, del mismo comercial y
   de uno de los tipos de la demanda. Comprobado con las 11 demandas de portal del 6 al 23-12:
   las 9 de compra con un precio único salen con un solo inmueble (p. ej. 150.000-258.000 € →
   BRO00381, 215.000 €); una sale con dos del mismo precio (BRO00265 y DAV00024, 430.000 €):
   se elige el disponible, publicado y más reciente, y la nota lo avisa («coinciden …; revisa
   cuál es»); el único alquiler (420-810 €) encaja con un inmueble de 600 €/mes ya no
   disponible (BRO00276), con «hasta» = 135 %. Con pocos alquileres de ejemplo, esa regla
   está menos comprobada. Si no se encuentra, la
   bienvenida dice «por este inmueble: el que viste en el portal» y la nota pide mirarlo en
   Inmovilla.
5. Sigue el circuito normal (contacto, nota, asignación al comercial, bienvenida con el enlace
   de la web, `LeadsInmobros` y memoria). La nota del lead añade «**Origen:** demanda nº … de
   Inmovilla (portal)…».

Ajustes en **Configuracion**: `DEMANDAS_ACTIVAS`, `MEDIOS_PORTAL` (`[21]`), `DEMANDAS_DESDE` y
`DEMANDAS_EXTRA` (números `cod_dem` anteriores que se quieren contactar igualmente, una vez).
Probado el 23-12: contra Inmovilla (solo lectura) salen bien las demandas de ayer y de hoy;
y el circuito completo con un lead tipo demanda al teléfono de Visionarius (BRO00360:
plantilla con el enlace de la web, nota con el origen, asignado a Mayte).
**Primer lead real** (23-12, 12:40): la demanda nº 6020, de las 11:16, salió como BRO00360
(Mayte) y se le envió la `bienvenida_lucia_compra` con el enlace de la web, sin fallo. La de
ayer (nº 6019, BRO00381) se añadió después en `DEMANDAS_EXTRA`, a petición de Visionarius.

### 3.2 Asistente: AsistenteWhatsapp

La regla de Chatwoot «IA · Mensaje entrante → Asistente WhatsApp» manda cada mensaje entrante de la bandeja 1 al webhook
`/webhook/inmobros-asistente-whatsapp-3c9d71e2`.

1. **Filtro de entrada.** Solo pasan los mensajes que cumplen todo esto:
   - son entrantes y no privados, y llegan por la bandeja 1;
   - el contacto no tiene `bot = Off`;
   - el remitente no es un comercial (teléfono en `ComercialesInmobros`);
   - el teléfono está en la lista, si `MODO_PRUEBA` está activo.
2. Si la conversación tenía `nuevo_lead`, la pasa a `conversando`. Si lo que llega es la
   respuesta automática del WhatsApp Business del cliente, la deja en `nuevo_lead` (paso 7).
3. Las notas de voz se transcriben con OpenAI. Las imágenes llegan como «[imagen]».
4. Junta los mensajes seguidos: espera 20 s (Redis) y solo responde al último.
5. Prepara el contexto del turno: datos del cliente, fecha, comercial, ficha del lead y
   avisos ya enviados al equipo (atributo `avisos_ia`). De cada inmueble por el que
   preguntó va la **ficha completa** de la caché de Inmovilla (§3.5) y la descripción
   entera del anuncio. Así contesta casi todo sin herramientas.
6. **Agente Inmobros** responde con estos elementos:
   - modelo OpenAI `gpt-5.1`, temperatura 0;
   - memoria en Postgres `n8n_chat_histories`, clave = teléfono, últimos 30 mensajes;
   - las cuatro herramientas.
7. Parte la respuesta en un máximo de 4 mensajes y los envía con 1,8 s de separación.
   Si el cliente tiene WhatsApp Business, su móvil suele contestar solo a la bienvenida
   («Gracias por contactar con…», el horario de su empresa…). En ese caso la IA no
   contesta: responde `[SIN_RESPUESTA]`, no se envía nada y la conversación vuelve a
   `nuevo_lead`, para que el seguimiento siga si la persona no escribe (prompt §11).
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
| `consultar_inmueble` | Consultar_Inmueble | Busca por referencia (acepta «320» → `BRO00320`) o ID en `cache_inmuebles` y devuelve la ficha completa (§3.5), con precio, zona y disponibilidad, el anuncio entero y el enlace a la web de Inmobros (§3.6) |
| `actualizar_ficha_lead` | Etiquetar_conversacion | Guarda la intención (etiqueta `int_*` y atributo), el estado (`conversando`/`no_cualifica`) y el resumen de `cualificacion`. Quita `nuevo_lead` |
| `aviso_equipo` | Aviso_Interno | Tipos `cualificado`, `visita`, `propietario`, `devolver_llamada` e `intervenir`. Pone la etiqueta del tipo, guarda `comercial` y `disponibilidad_visita`, asigna la conversación al comercial, deja una nota con mención y envía la plantilla `aviso_intervencion` al comercial y a quien tenga `recibe_todos` |
| `buscar_inmuebles` | Buscar_Inmuebles | Busca en la cartera disponible por operación, tipo, zona o calle, precio, dormitorios, baños y extras. Si no hay nada exacto, relaja filtros y lo dice. Para quien busca otra cosa, o cuando su inmueble ya no está disponible |

### 3.5 Ficha completa del inmueble (9-12-2026)

Los dos asistentes usan la misma ficha:
- WhatsApp, en el contexto de cada turno y en `consultar_inmueble`;
- el teléfono, en `Busqueda_referencia`.

Sale de todos los campos que trae Inmovilla. Los códigos se traducen a texto con las
tablas de Inmovilla (calefacción, orientación, vistas, suelos, carpintería, agua
caliente, estado…). Incluye:

| Apartado | Qué trae |
|---|---|
| Superficies | construidos, útiles, parcela, terraza, salón, cocina, patio, sótano, fachada |
| Distribución | habitaciones, baños, aseos, baño en suite, tipo de cocina y si tiene electrodomésticos, despensa, lavadero, plantas |
| Edificio y situación | planta, ascensor, exterior o interior, luminoso, orientación, vistas, accesible para movilidad reducida, céntrico, urbanización |
| Estado y certificado | año, estado de conservación, certificado energético y emisiones (con valores) |
| Calefacción y suministros | tipo de calefacción, agua caliente, aire acondicionado, gas natural, instalación eléctrica |
| Calidades | suelos, carpintería interior, ventanas, fachada, techos, armarios, puerta blindada, alarma… |
| Exterior y extras | garaje (incluido en el precio u opcional, y cuántas plazas), terraza, piscina, jardín, trastero… |
| Gastos | comunidad con su periodo (al mes, al trimestre, al año) y opción a compra |
| Cerca | colegios, supermercados, autobuses, tren, centro de salud, hospitales, parques, universidad… |
| Descripción | el anuncio entero, sin la calle ni el número |

**Lo que no se da nunca:**
- la dirección exacta, el catastro ni las coordenadas;
- la comisión, el precio neto para el propietario ni el número de llave;
- las fechas de exclusiva ni quién lo captó.

**Errores que corrige.** Antes se leían mal varios códigos de Inmovilla:
- **garaje y parking:** el 2 significa «incluido en el precio» y el 1 «opcional». Antes solo
  se reconocía el 1, así que casi todos los garajes incluidos no salían. El teléfono
  además decía «2 plazas de garaje» cuando era «incluida»;
- **exterior/interior:** 1 es todo exterior, 2 exterior y 3 interior;
- **cocina y electrodomésticos:** pueden ser independiente, americana, con isla…, y equipada,
  vacía o solo con muebles;
- **comunidad:** se decía siempre «al mes», aunque en Inmovilla fuera trimestral o anual.

Probado con el BRO00381 (el piso de la prueba de David), en WhatsApp y por teléfono.
Contesta bien sobre:
- calefacción, orientación y cocina (sin electrodomésticos);
- despensa-lavadero, accesibilidad (salvaescaleras), comunidad, año y certificado;
- si se puede volver a hacer de cuatro habitaciones.

No da la calle, no dice «según la ficha» y no añade nada que no esté en Inmovilla.

**Protecciones de `aviso_equipo`.** No dependen del prompt: están en n8n.
- **Sin avisos repetidos.** Si llega el mismo tipo de aviso para la misma conversación
  en menos de 3 h (30 min para `intervenir`), no se manda otro WhatsApp al comercial.
  Se deja una nota «ACTUALIZACIÓN… (ya avisado hace N min)» y se le dice a la IA que no
  insista. Una visita con días nuevos sí se avisa. El último aviso se guarda en el
  atributo `ultimo_aviso` y el historial en `avisos_ia`.
- **Visitas sin días, no se envían.** Si una visita llega sin días ni franjas («falta
  concretar», «en un par de meses»…), la herramienta contesta «NO ENVIADO» y la IA tiene
  que preguntárselos al cliente. Los avisos del teléfono pasan siempre.

El token de WhatsApp (Meta) para los avisos no está en n8n: se lee en el momento
de la configuración de la bandeja de Chatwoot.

---


### 3.6 Enlace a la web de Inmobros (14-12-2026)

La bienvenida, la ficha que recibe la IA en cada turno y `consultar_inmueble` llevan el
enlace a la ficha del inmueble en **inmobros.com**. La web es de Inmovilla y sus fichas
siguen este formato:

`https://www.inmobros.com/ficha/{tipo}/{ciudad}/{zona}/9394/{cod_ofer}/es/`

- `tipo`, `ciudad` y `zona` son los nombres de Inmovilla en minúsculas, sin tildes y con
  guiones: «Urbanización Sotolargo» → `urbanizacion-sotolargo`. La ciudad sale del mapa de
  municipios de Inmovilla (`cache_ciudades` no la tiene). Sin zona se repite la ciudad.
- `9394` es el número de agencia de Inmobros en Inmovilla; `cod_ofer`, el ID del inmueble.
- Solo hay enlace si el inmueble está disponible y publicado en la web (`eninternet` 1 =
  web y portales, 2 = solo web). Si no, la bienvenida lleva el título y la referencia, y la
  IA dice que no hay enlace.
- La regla se comprobó con las fichas de la web que tiene indexadas el buscador: salen
  idénticas, por ejemplo
  `…/ficha/chalet/valdeaveruelo/urbanizacion-sotolargo/9394/16055023/es/`. La del BRO00381
  es `https://www.inmobros.com/ficha/piso/guadalajara/centro/9394/30936199/es/`.
- El código está en `ficha_inmueble.py` (`WEB_JS`, función `urlWeb`), compartido por
  captación, asistente y Consultar_Inmueble.

**Lo que sabe la IA de la web.** La web enseña los datos de Inmovilla: características,
descripción y fotos. La IA ya recibe todo eso directamente de Inmovilla en la ficha
completa (§3.5), salvo las fotos. Para las fotos, o si el cliente pide el anuncio o no
sabe de qué piso se trata, le da el enlace de la web (prompt §5). Nunca da enlaces de
portales.

La web está detrás de Cloudflare, que bloquea las conexiones desde servidores en la
nube. Por eso no se descarga la página: el enlace se construye con los datos de
Inmovilla. Si cambiara el formato de las fichas de la web, hay que ajustar `urlWeb`.

Probado en el simulador: pidiendo fotos o «el anuncio» del BRO00381, la IA da el enlace
de la web. Con otra referencia (BRO00360), lo saca con `consultar_inmueble`.

### 3.7 Sin prospectos de Inmovilla (18-12-2026)

`ACTUALIZAR_INMUEBLES` (de Inmobros, sin tocar) copia en `cache_inmuebles` **todas** las
fichas de Inmovilla, también los **prospectos**: inmuebles que todavía no están captados
(`soyprospecto = 1`, referencias `PR000xx`). El 18-12 eran 74 de 428, y **37 de los 66
que figuraban como disponibles**. La IA los estaba ofreciendo: en la llamada del 17-12
ofreció la PR00221 (casa en Torrejón del Rey, sin precio), y en la de David del 16-12, la
PR00283.

Ahora ningún asistente usa un prospecto. La condición está en un solo sitio,
`CAPTADO_SQL` de `ficha_inmueble.py`: `coalesce(ci.datos->>'soyprospecto','0') <> '1'`.
Se aplica en:

| Dónde | Efecto |
|---|---|
| `consultar_inmueble` (WhatsApp) | Una referencia de prospecto da «No encuentro ese inmueble en la cartera» |
| `buscar_inmuebles` (WhatsApp) y `Busqueda_caracteristicas` (teléfono) | Solo buscan entre los captados: hoy 29 disponibles (27 BRO y 2 DAV) |
| `Busqueda_referencia` (teléfono) | Un prospecto da «no localizado» |
| Fichas del contexto de AsistenteWhatsapp | No carga la ficha de un prospecto |
| Captación (`Inmueble`) | Si un lead llegara por un prospecto, la bienvenida sale sin sus datos: solo la referencia |

`Aviso_Interno` sigue leyendo el comercial (`keyagente`) de cualquier ficha: es para
avisar al equipo, no información para el cliente.

Probado: PR00221, PR00283 y el ID 23185788 ya no se encuentran. BRO00381 sigue
saliendo con su ficha y el enlace a la web. La búsqueda «compra, casa, Torrejón del Rey,
hasta 34.000 €» ya no ofrece nada.

### 3.8 Acuerdos de la reunión con Inmobros (18-12-2026)

Reunión de formación con el equipo de Inmobros (grabación de Fathom). Lo acordado y cómo
ha quedado:

| Tema | Acuerdo | Dónde |
|---|---|---|
| Nombre | Se queda **Lucía**, «IA de Inmobros» | Sin cambios |
| Nota de la llamada | **Se mantiene la transcripción**: el equipo busca en Chatwoot por palabras («honorarios», una referencia…). Va debajo del resumen y de los datos | `AsistenteTelefonico_FinLlamada` |
| Visitas | La IA **no agenda** (ni compra ni alquiler): recoge días **de lunes a viernes** y mañana o tarde. Nunca ofrece sábados ni domingos; si el cliente pide uno, se apunta y decide el comercial | Prompt WhatsApp §7, guion de voz |
| Alquiler | Antes de ofrecer la visita, las preguntas del **seguro de impago**: cuántos viven, contrato y antigüedad, ingresos netos con nómina. **CUMPLE** (ingresos ≥ 2 × renta y contrato fijo de más de un año) → visita. **NO CUMPLE** → no se ofrece visita. **A VALORAR** (autónomos, funcionarios, avalista…) → aviso al comercial. Si la descripción del anuncio trae sus propios requisitos (el BRO00341: 6 meses de contrato fijo y 1.700 € netos), valen ésos. La IA no le dice al cliente que «cumple»: lo confirma el comercial | Prompt WhatsApp §6, guion de voz |
| Compra | Nada de dinero antes de la visita (resulta intrusivo). **Después** de los días: «¿necesitas vender alguna vivienda para comprar?» y «¿cómo tienes pensado financiar la compra: hipoteca, recursos propios o hipoteca preconcedida?» | Prompt WhatsApp §6 y §7, guion de voz |
| Plazos | Si pregunta si puede comprar mañana o cuánto se tarda: lleva sus pasos (reserva y arras, hipoteca, notaría) y el comercial le explica el proceso | Prompt WhatsApp §11, guion de voz |
| Preguntas | Puede nombrar al comercial: «para que David pueda valorar tu caso» | Prompt WhatsApp §6 |
| Pide a una persona | Si piden a David, Mayte o Silvia: «Ahora mismo está ocupada, pero le aviso y le dejo una nota para que te llame en cuanto pueda. Cuéntame qué necesitas». Con su respuesta, un solo aviso, que **le llega a esa persona** por WhatsApp (además del comercial del inmueble) | Prompt §9, guion de voz, `Aviso_Interno` |
| Asignación | Automática al **agente del inmueble en Inmovilla**; el equipo la cambia a mano si quiere. Se ha **quitado el reparto automático (round robin)** de la bandeja de WhatsApp de Chatwoot | `ComercialesInmobros`, Chatwoot |
| Etiquetas por fases | Propuesta de Jaime (0 llamada, 1 bienvenida, 2 en proceso… 6 descartados, 7 vendedores, y por referencia). **Inmobros todavía no lo ha decidido**: no se cambia nada | Pendiente (§9) |
| Sin cambios | Nota privada de la captación, plantilla abierta, interruptor `bot` On/Off | — |

**Equipo en `ComercialesInmobros`** (los avisos van a su WhatsApp personal):

| keyagente (Inmovilla) | Nombre | WhatsApp | Agente de Chatwoot | recibe_todos |
|---|---|---|---|---|
| 136409 | David Sánchez | 34623533072 | 2 | sí (desde el 23-12) |
| 144462 | Mayte Barrios | 34604806226 | 3 | sí (desde el 23-12) |
| 156442 | Silvia Rubio | 34676735023 | 4 | sí (desde el 23-12) |

La fila «Pruebas Visionarius» (34608563923) se borró el 23-12 al pasar a producción. Desde
ese día **todo el equipo recibe todos los avisos** por WhatsApp; la conversación se sigue
asignando al comercial del inmueble (o a quien pida el cliente).

**Otros cambios de esta ronda**
- `aviso_equipo`, `actualizar_ficha_lead`, `consultar_inmueble` y `buscar_inmuebles`: los
  campos que pueden ir vacíos tienen ahora valor por defecto. Si el modelo omitía uno (por
  ejemplo `Disponibilidad` en un aviso de «quiere hablar con Silvia»), la herramienta fallaba
  con «Received tool input did not match expected schema» y el cliente se quedaba sin
  respuesta.
- `Aviso_Interno` reconoce en el resumen «hablar con X», «pidió hablar con: X», «pregunta
  por X» o «que le llame X» (Maite = Mayte) y avisa a esa persona y le asigna la
  conversación.

**Probado** (simulador de WhatsApp y playground de Retell, sin escribir a nadie): compra del
BRO00381 (días → vender → financiación → aviso), alquiler del BRO00341 que cumple (visita) y
que no cumple (sin visita), «¿lo podría comprar mañana?», «¿está Silvia?» (un aviso, a Silvia).

**Prueba real (18-12, 13:00).** Borradas la memoria de la IA de David, Mayte y Silvia y sus
filas de `LeadsInmobros` (Chatwoot ya estaba limpio). La captación envió a los tres la
`bienvenida_lucia_alquiler` del BRO00341 (sin enlace: no está en inmobros.com), las tres
**entregadas**, en las conversaciones 9, 10 y 11, asignadas a David (agente del inmueble en
Inmovilla). Silvia pulsó «¡Me gustaría visitar el inmueble!» y Lucía le contestó con la
primera pregunta del seguro de alquiler. Silvia se ha añadido a `TELEFONOS_PRUEBA` de la
captación y del asistente (en el seguimiento sigue solo Visionarius).

**Origen de los leads de portales.** La API de Inmovilla (`propiedades/?leads`) sigue sin
devolver nada. Las peticiones de los portales entran como **demandas** (medio 21). Desde el
23-12 la captación las coge de ahí y deduce el inmueble por el precio (§3.1).

### 3.9 Recordatorios de visita desde Google Calendar (18-12-2026)

Igual que los **Escenarios 1 y 2 de DCano**: dos workflows que miran cada 15 minutos el
Google Calendar de cada comercial y escriben al cliente por WhatsApp.

| Workflow | Cuándo | Plantilla |
|---|---|---|
| Recordatorio visita 3h antes | 3 h antes del **inicio** de la visita | `recordatorio_visita_lucia` (Utilidad, botones «¡Sí, confirmo!» y «Necesito cambiarla») |
| Seguimiento post-visita 24h después | 24 h después del **final** de la visita (lo pidieron en la reunión; en DCano son 3 h) | `seguimiento_visita_lucia` (Utilidad, nombra el inmueble y al comercial) |

Las dos de Lucía (`meta/plantillas_visitas_lucia.json`) las **aprobó Meta el 19-12** en
Utilidad, están sincronizadas en Chatwoot y los dos workflows ya están construidos con ellas.
Ejemplo: «Hola *Laura*, soy Lucía, la IA de Inmobros. Te recuerdo que hoy a las *17:30*
tienes la visita del inmueble BRO00381 (Centro). ¿Nos confirmas tu asistencia?». Si
alguna vez no estuvieran aprobadas, el constructor usa las de DCano (`confirmacion_visita`
y `seguimiento_visita`, de Marketing).

**Cómo funciona** (`Programador → Configuración → Agenda David / Mayte / Silvia → Unificar
agendas → SeleccionarVisitas → Fichas → Preparar envío → EnviarPlantillaVisita`):
- **Qué cuenta como visita**: los eventos que Inmovilla crea en el calendario del
  comercial: título «Visita … Ref: BRO…» y en la descripción un bloque «Demanda:» con el
  nombre y los teléfonos del cliente. Del bloque del propietario no se coge nada. Se ignoran
  eventos cancelados, de todo el día, visitas técnicas, reuniones y los que solo tienen fijo
  (se elige el **móvil** español, 6xx/7xx).
- **Ventana**: la visita tiene que caer en el tramo de 15 minutos que toca (3 h por delante o
  24 h por detrás). Con un registro interno (static data, como DCano) **nunca se manda dos
  veces** el mismo mensaje.
- **Horario**: solo se envía de **9:00 a 21:00** (hora de Madrid). Un recordatorio que
  tocaría de noche (visita a las 9 o 10 de la mañana) **se aparca** y sale a las 9:00 si la
  visita aún no ha empezado. El post-visita aparcado sale a las 9:00 del día siguiente.
- **Fichas**: con la referencia se busca en `cache_inmuebles` (solo captados) el tipo y la
  zona, para la plantilla: «BRO00381 (piso en Centro, Guadalajara)».
- **EnviarPlantillaVisita** (subworkflow): busca o crea el contacto y la conversación en
  Chatwoot, envía la plantilla, deja una **nota privada** («📅 Recordatorio de visita
  enviado (3 h antes)…» / «📝 Seguimiento post-visita enviado…»), asigna la conversación al
  comercial de la visita si no tiene a nadie, comprueba a los 30 s que se ha entregado (si
  falla, nota «⚠️ No se ha podido entregar…» para que llamen) y guarda el mensaje en la
  **memoria de Lucía** con una nota interna (hora, inmueble y comercial), para que entienda
  la respuesta. Tiene su propio `MODO_PRUEBA` (hoy **activado**: solo escribe a los
  teléfonos de prueba).

**Respuestas del cliente** (prompt de WhatsApp §11 BIS):
- Recordatorio: confirma → «Genial… (comercial) estará allí», sin avisos. Anula o quiere
  cambiar → aviso **intervenir** al comercial en el momento («ANULA / QUIERE CAMBIAR la visita
  de hoy») y le pregunta días de lunes a viernes y franja para la nueva (aviso de visita).
  Pregunta la dirección → no se da; aviso para que le llamen.
- Seguimiento: le ha gustado → aviso **cualificado** con sus palabras (si hace una oferta,
  «la valora el comercial con la propiedad», sin negociar). No le encaja → una pregunta
  (qué ha fallado), aviso cualificado con el motivo y búsqueda de alternativas (nunca el
  mismo inmueble). No pudo ir → días y franja → aviso de visita.

**Diagnóstico.** Cada escenario tiene un nodo «Diagnóstico» (en paralelo, no envía nada)
que enseña, en cada ejecución, qué ha leído cada agenda y por qué cada evento cuenta o no
como visita: «el título no empieza por «Visita»», «sin bloque «Demanda:»», «sin móvil del
cliente», «de todo el día»… Si una credencial de Google ha caducado, sale ahí el error y
esa agenda no envía nada. Probado con eventos simulados y con un error `invalid_grant`.

**Lo único que falta: conectar Google Calendar** (todo lo demás está hecho y probado):
1. **Cliente OAuth de Google Cloud** (Visionarius). Vale el mismo proyecto de Google Cloud
   que DCano, añadiendo la URL de redirección de Inmobros, o uno nuevo:
   - API: **Google Calendar API** activada.
   - Pantalla de consentimiento: tipo *Externo* y estado **«En producción»**. Si se queda en
     «Prueba», Google caduca el permiso **a los 7 días** y los recordatorios dejan de salir
     (el Diagnóstico lo enseñaría como `invalid_grant`).
   - URI de redirección autorizada:
     `https://n8n-inmobros.serversvisionarius.com/rest/oauth2-credential/callback`
2. **Una credencial por comercial en n8n**: *Credentials → Create credential → Google
   Calendar OAuth2 API*, con el Client ID y el Client Secret del paso 1, y **«Sign in with
   Google» con la cuenta de Google del comercial** (la del calendario donde Inmovilla le
   escribe las visitas). Nombres: **«Google Calendar David»**, **«Google Calendar Mayte»**,
   **«Google Calendar Silvia»** (basta con que el nombre lleve el del comercial; vale
   «Maite»). Si alguno no usa Google Calendar, se queda fuera.
3. **Ponerlas en los workflows y publicar.** Lo hace Visionarius con el constructor
   (`visitas.py conectar`): encuentra las credenciales por el nombre, monta las agendas de
   quien la tenga y publica los dos workflows. A mano: en los **dos** workflows, elegir la
   credencial en «Agenda David», «Agenda Mayte» y «Agenda Silvia» (calendario `primary`; si
   Inmovilla escribe en otro calendario, se elige ahí), borrar las agendas de quien no tenga,
   y publicar.
4. **Prueba real**, todavía en modo prueba: David (o Mayte, o Silvia) crea en Inmovilla una
   visita para dentro de unas 4 horas en la que **la demanda sea él mismo, con su móvil**.
   Le tiene que llegar el recordatorio 3 h antes y, al día siguiente, el seguimiento. Con
   visitas de clientes reales, en modo prueba no se les escribe (el subworkflow lo para),
   pero el Diagnóstico enseña si se habrían detectado bien: así se confirma que Inmovilla
   escribe las visitas con el formato esperado.
5. **Producción**: `MODO_PRUEBA = false` en EnviarPlantillaVisita (nodo «Preparar»), junto
   con el resto (§7).

**Probado** (18-12, con un workflow temporal que simula el calendario y ya borrado):
- Selección: de 8 eventos solo sale la visita de las 15:00 a las 12:05 (la de las 15:15 aún
  no toca); se descartan la visita técnica, la que no tiene «Demanda:», la reunión, la
  cancelada, la de todo el día y la que solo tiene fijo. Entre fijo y móvil coge el móvil.
- Repetición: la segunda pasada no vuelve a enviar.
- Noche: las visitas de 9:00 y 10:00 se aparcan a las 6:05 y 7:05; a las 9:01 sale la de
  las 10:00 y se descarta la de las 9:00 (ya ha empezado).
- Post-visita: la visita que acabó el 17-12 a las 17:20 sale el 18-12 a las 17:20-17:35,
  con el texto y la nota correctos.
- **Envío real** al teléfono de Visionarius: recordatorio entregado en la conversación 12
  de Chatwoot, con nota privada y asignada a David. A un teléfono que no es de prueba no
  se envía («modo prueba»).
- Respuestas en el simulador de WhatsApp: confirma, quiere cambiarla, le ha encantado (con
  oferta), no le encaja (oscuro y cocina pequeña) y no pudo ir: todas como arriba.
- 19-12, con las plantillas de Lucía ya aprobadas: **envío real de las dos** al teléfono de
  Visionarius (conversación 12 de Chatwoot), con su nota privada.
- Repetidas las pruebas de WhatsApp de la reunión con el prompt nuevo (alquiler que cumple y
  que no, compra, «¿puedo hablar con Silvia?»): bien. En el alquiler que cumple Lucía todavía
  decía «encajáis con los requisitos del seguro»; ahora tiene una frase fija («Con esto Mayte
  ya puede valorar vuestro caso») y ya no lo dice.

### 3.10 Compra: siempre las dos preguntas, y el comercial por su nombre (23-12-2026)

Con el primer lead real (BRO00360) Lucía contestó a «Muchas gracias, hablamos el lunes para
concretar hora» con «De acuerdo, el lunes lo vemos y concretamos la hora por aquí» y una
frase más, **sin ninguna pregunta**: se perdió la ocasión de saber si tiene que vender y cómo
lo financia. Cambios en el prompt de WhatsApp (§2, §6, §7 y §12):
- En compra, **el objetivo es que el cliente conteste las dos preguntas** (¿necesitas vender
  alguna vivienda? ¿cómo lo financiarás?), de forma natural, para que el comercial vaya a la
  visita con contexto. En cuanto quiere visitarlo (da días, o dice que lo está concretando
  con el comercial), y **mientras falte alguna, cada mensaje termina con la siguiente**,
  aunque el cliente parezca despedirse. Si esquiva una, sigue con la otra.
- En general: mientras falte algún dato de cualificación, todo mensaje acaba en pregunta.
- **Al comercial, siempre por su nombre** (David, Mayte o Silvia), nunca «el comercial» o
  «el equipo».
- Lucía no dice que la hora la concreta ella («por aquí»): se la concreta el comercial.
- Si el nombre es un usuario de email («anamaria.navarrobatanero»), le llama por el nombre
  que se deduce («Ana María»). La captación también lo limpia para el saludo de la
  plantilla («Anamaria») y para el contacto de Chatwoot («Anamaria Navarrobatanero»).

Probado en el simulador: el caso de Ana María («hablamos el lunes…» → «El lunes Mayte te
concreta la hora. Y para que Mayte vaya a la visita con todo claro, ¿necesitarías vender
alguna vivienda…?» → financiación), una compra con días (esquiva la primera, contesta la
segunda) y un cliente que solo pregunta dudas (cada respuesta acaba ofreciendo la visita con
Mayte).

### 3.11 Despedidas sin repetir (23-12-2026)

En la conversación de Miguel Ángel (BRO00381) Lucía ofreció dos veces seguidas «si te surge
cualquier duda, dímelo por aquí», la segunda al contestar a «Gracias». Cambios:
- **Prompt de WhatsApp (§2, §10, §11 y §12)**:
  - la oferta de ayuda va una sola vez por conversación;
  - las despedidas son una línea corta con el nombre, sin nada más: a «gracias» contesta
    «¡A ti, (nombre)!» y a «perfecto», «vale»… «Quedamos pendientes, (nombre).» o similar,
    sin repetir la misma fórmula;
  - si después de despedirse el cliente solo pone «ok» o un emoji, no contesta;
  - tampoco repite una pregunta que el cliente ha aplazado («lo hablo con mi marido»).
- **Salvaguarda en el workflow**: el nodo «Mensajes anteriores» lee lo que ya se le ha enviado
  en Chatwoot y «Partes del mensaje» (función `limpiarSalida`, dentro del propio nodo) quita la oferta de ayuda si ya se hizo antes y la muletilla inicial («Perfecto, así…»
  → «Así…»), aunque el modelo se salte la regla.

Probado en el simulador con la conversación de Miguel Ángel («Gracias» → «¡A ti, Miguel
Ángel!»; «👍» → no contesta), la de Ana María («Perfecto» → «Quedamos pendientes, Ana María.»)
y un cliente que lo va a hablar con su pareja. La salvaguarda, con los mensajes reales de la
conversación de Miguel Ángel: el mensaje repetido se queda en «A ti, Miguel Ángel.».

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
| Conversación | `intencion` (lista), `ref_inmueble`, `portal`, `comercial`, `cualificacion`, `disponibilidad_visita`, `avisos_ia` (avisos ya enviados, los ve la IA) |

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
| `bienvenida_lead_compra` | Hola \*{{1}}\*, soy la IA de Inmobros. Hemos recibido tu interés en la propiedad a la venta: {{2}} \*¿Quieres que organicemos una visita?\* | IA de Inmobros. | | De reserva. Captación la usó (venta y resto) hasta el 10-12-2026 |
| `bienvenida_lead_alquiler` | Igual que la de compra, pero «en alquiler» | IA de Inmobros. | | De reserva. Captación la usó (alquiler) hasta el 10-12-2026 |
| `seguimiento_1` | Hola \*{{1}}\*, ¿Te sigue interesando visitar el inmueble o necesitas más información? | | Me sigue interesando / Necesito más información | Seguimiento, 1.º |
| `seguimiento_2_oficial` | Hola de nuevo \*{{1}}\*, Hace unos días estamos intentando contactar contigo porque mostraste interés por el inmueble de arriba. \*¿Sigues interesado en este inmueble o quieres que te enseñemos otras alternativas?\* | | Me sigue interesando / Quiero ver otros inmuebles | Seguimiento, 2.º |
| `plantilla_abierta` | Hola \*{{1}}\*, {{2}} Un saludo, que tengas buen día. | Inmobros | | Libre. Sirve de alternativa para los avisos si Meta no aprueba `aviso_intervencion` |
| `confirmacion_visita` | Hola \*{{1}}\*, Tu visita es hoy a las \*{{2}}\* ¿Nos confirmas tu asistencia? | Inmobros | ¡Sí, confirmo! | Ninguno: Inmobros no agenda visitas |
| `seguimiento_visita` | Hola \*{{1}}\*, Hace unas horas tuvimos una visita. Coméntame, \*¿qué te ha parecido la propiedad?\* | Inmobros | | Ninguno por ahora |

### Bienvenidas de Lucía, al estilo de Blue (9-12-2026)

Copian el formato de las bienvenidas de Blue Inmobiliaria: el nombre de Lucía delante,
el pie «IA de Inmobros» y un botón para pedir la visita. Hay una para compra y otra
para alquiler. Se dieron de alta el 9-12-2026 en categoría **Utilidad**, que no tiene el
límite de mensajes de marketing (error 131049, §9). **Meta las aprobó el 10-12-2026** sin
cambiarles la categoría, y captación las envía desde ese día. En `{{2}}` va el enlace del
anuncio (§3.1). Si Meta las pasara a Marketing, hay que cambiar la categoría en
[`meta/plantillas_inmobros.json`](meta/plantillas_inmobros.json) y volver a construir la captación.

| Plantilla | ID de Meta | Texto | Pie | Botón (respuesta rápida) |
|---|---|---|---|---|
| `bienvenida_lucia_compra` | `1706042547833105` | ¡Hola \*{{1}}\*! Soy Lucía de \*Inmobros\*, acabamos de recibir tu solicitud de información de compra por este inmueble: {{2}} \*¿Quieres visitar el inmueble?\* | IA de Inmobros | ¡Me gustaría visitar el inmueble! |
| `bienvenida_lucia_alquiler` | `1042397988119651` | Igual, con «de alquiler» en vez de «de compra» | IA de Inmobros | ¡Me gustaría visitar el inmueble! |

Diferencias con Blue:
- se han puesto los signos de apertura (¡ ¿);
- dice «el inmueble» y no «la vivienda», porque también hay locales, naves y traspasos,
  y así coincide con el botón;
- `{{2}}` es el enlace a la ficha del inmueble en inmobros.com (§3.6). Si el inmueble no
  está en la web, el título con la referencia, por ejemplo «Piso en Los Valles (ref. BRO00320)».

Si el cliente pulsa el botón, el asistente de WhatsApp lo toma como que quiere visitar
el inmueble y pasa directamente a pedirle disponibilidad (prompt §7). No agenda la visita:
avisa al comercial.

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

## 7. Pruebas y puesta en marcha

### Hecho (7 y 8-12-2026)

| Prueba | Resultado |
|---|---|
| Plantillas de Meta | Las 8 están **aprobadas**; `aviso_intervencion` sigue en Utilidad |
| Conexión con Inmovilla | OK: la sincronización horaria trae 426 inmuebles. La API de leads responde, pero da **0 leads en 30 días** (ver §9) |
| Captación con lead simulado (`LEAD_PRUEBA`) | Circuito completo OK: inmueble y comercial de Inmovilla, contacto y conversación, etiquetas, ficha, nota y alta del comercial. La bienvenida de **marketing** la bloqueó Meta (error **131049**, ver §9) |
| Aviso interno (`aviso_intervencion`) | Enviado y aceptado por Meta al teléfono de pruebas, con el botón que abre la conversación |
| Asistente de WhatsApp | Con la credencial «OpenAI Inmobros» responde bien a un mensaje simulado: usa la ficha real, se presenta como IA y pregunta. No se entregó porque la ventana de 24 h estaba cerrada (correcto) |
| Asistente telefónico (n8n) | Llamada simulada con eventos de Retell: contexto del cliente, consulta de inmueble, ficha, aviso al equipo y nota de fin de llamada con resumen y audio adjunto |
| Herramientas de voz (9-12) | `Busqueda_referencia` con «BRO00360», «360» y «PR 210»; `Busqueda_caracteristicas` con búsquedas reales de compra y alquiler (relaja filtros si no hay nada); `Aviso_comercial` de punta a punta: aviso por WhatsApp al teléfono de pruebas, nota en Chatwoot y comercial asignado según el `keyagente` del inmueble |
| Conversaciones de voz (9-12) | Simuladas por texto en el *playground* de Retell, con las herramientas reales y el aviso simulado: compra por referencia, alquiler por características, captación e inquilino con una avería urgente. Las cuatro hacen una pregunta por turno, no confirman visitas, no hacen resúmenes al cliente y siempre terminan con `Aviso_comercial` |

### Baterías de conversaciones (9-12-2026)

Se han simulado conversaciones de clientes que llegan desde un portal, con la IA de
verdad y los datos reales de la cartera. Nada se ha enviado a nadie:
- **WhatsApp:** un simulador temporal en n8n con los mismos nodos que el asistente,
  borrado al terminar;
- **teléfono:** el *playground* de Retell.

**WhatsApp (32 situaciones):**
- compra y alquiler básicos;
- dirección y rebaja, inmueble no disponible, nota de voz con varias preguntas;
- propietario, otra inmobiliaria, cliente en inglés y en francés;
- alquiler que no cualifica, quiere que le llamen, «¿eres un bot?» y privacidad;
- imagen y fotos, botón de recordatorio, traspaso, otra referencia;
- queja, oficina y horario, todo en un mensaje;
- «Info» a secas, hora concreta para la visita, «no me escribáis más», «ya encontré
  otro», hipoteca e IBI, alquiler con opción a compra;
- botón «¡Me gustaría visitar el inmueble!» de las bienvenidas de Lucía (compra y alquiler);
- respuesta automática de WhatsApp Business (sola, y seguida de un mensaje de la
  persona) y un «Gracias, me interesa» normal, que sí se contesta.
- dudas detalladas de un inmueble con la ficha completa (BRO00381 y BRO00360: garaje
  incluido, exterior, ventanas y suelos).

| Fallo visto | Arreglo |
|---|---|
| Avisaba al equipo en casi cada mensaje | Regla de un aviso por cliente, con la lista de avisos ya enviados en el contexto. Además, la protección de n8n (§3.4) |
| «La comunidad no consta» cuando sí estaba en Inmovilla | Ficha completa en el contexto |
| Se volvía a presentar, mezclaba idiomas, inventaba honorarios u opiniones de mercado | Reglas de presentación, idioma, no inventar y no rellenar. Los resúmenes internos van siempre en castellano |
| Aviso de visita sin días, o con «falta concretar» | Bloqueo en n8n: la IA pregunta los días y avisa después |
| Repetía «te llamará tu comercial» en cada mensaje tras el aviso | Se dice una vez. Después solo contesta lo nuevo |
| Repetía lo último cuando el cliente decía «ok» | Pasa al siguiente paso |
| No sabía buscar otros inmuebles | Herramienta `buscar_inmuebles` |

Queda algún «Perfecto» de relleno al empezar los mensajes. Es estilo: no cambia lo que
se le dice al cliente ni lo que le llega al equipo.

**Teléfono (12 llamadas):**
- grabación del portal, sin referencia, referencia que no existe, no disponible;
- dirección y oferta, número oculto, cliente conocido de WhatsApp;
- inglés, prisa, pide a una comercial, «¿eres una máquina?», traspaso.

| Fallo visto | Arreglo |
|---|---|
| Mientras buscaba, decía datos inventados (770 € en vez de 850; traspaso 25.000 en vez de 128.000) | Mientras corre la búsqueda dice siempre un texto fijo («Un momento, que lo miro») |
| Suponía si era compra o alquiler | La operación es «no_lo_ha_dicho» si no la ha dicho: la herramienta pide preguntarla |
| Decía «te lo busco» sin buscar | Las búsquedas ya no se saltan, también al pedir otro inmueble o tras un «no disponible» |
| Se despedía dos veces (antes y después del aviso) | Al dar los días pasa directo al aviso, que dice la frase de la visita y se despide una sola vez |
| No usaba lo que sabemos del cliente | Usa la referencia, el comercial y la visita pendiente; si solo pregunta por su visita, va directo al aviso |
| Número oculto | Pide un teléfono justo después del nombre (el webhook de contexto marca «NÚMERO OCULTO»), y va en el aviso |
| Quien prefería hablar con su comercial salía como «no comercial» | Pide el nombre y cuándo llamarle, y el aviso sale como comercial, con la persona pedida |
| Saludo «Buenos días» a la 1:00 | Franjas: días 6-14, tardes 14-21, noches 21-6 |

Las 4 últimas llamadas de la última ronda no se pudieron repetir porque se acabó el
saldo de Retell. Ya habían salido bien en la ronda anterior.

**Dudas sobre el inmueble por teléfono (9-12-2026, con saldo recargado):**
- dos llamadas simuladas sobre el BRO00381 con muchas preguntas (calefacción, cocina,
  garaje, accesibilidad, comunidad, cuatro habitaciones, año y certificado);
- todas contestadas con datos de Inmovilla, y un único aviso al final;
- fallo visto: pedía el nombre detrás de cada respuesta. Ahora lo pide una vez y, si el
  cliente pregunta otra cosa, contesta y sigue; el nombre vuelve a salir solo antes del aviso.

**Llamada de voz real: pendiente.** Desde este entorno no se puede hacer:
- Retell no deja llamar del número a sí mismo;
- el proxy no deja pasar el audio de una llamada web (WebSocket/WebRTC).

Hay que llamar al +34 949 174 032 desde un móvil. Las últimas llamadas reales al
número son de noviembre, con el agente provisional.

**Pendiente en el teléfono: inglés.** Con el idioma del agente en `es-ES`, Retell hace
que la IA siga en castellano aunque le hablen en inglés. Además, el reconocimiento de
voz espera castellano. Para atender en inglés hay que poner el idioma en `multi` y
probar antes que el castellano no empeora. No se ha cambiado.

### Prueba con David, de Inmobros (9-12-2026)

David hace de lead de un portal desde su móvil (34623533072):
- su número se añadió a `TELEFONOS_PRUEBA` de captación y asistente;
- `LEAD_PRUEBA` simula que pidió información en Idealista del **BRO00381** («Piso en el
  centro de Guadalajara», 215.000 €, comercial Mayte Barrios).

La captación lo procesó a las 14:41 (conversación 2 de Chatwoot). Le envió
`bienvenida_lead_compra`, porque las de Lucía aún no están aprobadas, y WhatsApp la entregó.
Su WhatsApp Business contestó solo con su mensaje automático de horario. La IA no le
respondió, que es lo correcto; de ahí sale la regla de respuestas automáticas (§3.2).
Los avisos que genere van al teléfono de pruebas (34608563923).

### Prueba con Mayte, de Inmobros (9-12-2026)

Mayte (34604806226) hace de lead del mismo piso, el BRO00381, desde Idealista. Es la
primera bienvenida que lleva el **enlace del anuncio** en vez del título. La captación la
procesó a las 16:00 (conversación 3) y WhatsApp la entregó:

> Hola *Mayte*, soy la IA de Inmobros. Hemos recibido tu interés en la propiedad a la
> venta: https://www.idealista.com/inmueble/113171082 *¿Quieres que organicemos una visita?*

`LEAD_PRUEBA` admite ahora una lista de leads de prueba. Desde el 14-12-2026 el enlace ya
no es el de Idealista, sino el de la web de Inmobros (§3.6).

### David otra vez, con el enlace de la web (14-12-2026)

Para que David pruebe desde cero se borró todo lo suyo:
- la conversación 2 de Chatwoot, con sus etiquetas y atributos;
- su memoria de la IA (5 mensajes en `n8n_chat_histories`, sesión `+34623533072`), con un
  workflow temporal que se eliminó al terminar;
- su fila de `LeadsInmobros`.

La captación lo volvió a tratar como lead nuevo a las 21:11 (conversación 4) y le envió
`bienvenida_lucia_compra` con el enlace de la web:

> ¡Hola *David*! Soy Lucía de *Inmobros*, acabamos de recibir tu solicitud de información
> de compra por este inmueble: https://www.inmobros.com/ficha/piso/guadalajara/centro/9394/30936199/es/
> *¿Quieres visitar el inmueble?*

El 15-12-2026 se hizo lo mismo con Mayte: memoria, conversación 3 y fila de
`LeadsInmobros` borradas. A las 9:50 recibió `bienvenida_lucia_compra` con el mismo enlace
(conversación 5) y WhatsApp la entregó.

Para repetir la prueba con alguien: borrar su conversación, su memoria y su fila de
`LeadsInmobros`, y dejarlo en `LEAD_PRUEBA`.

**Caída del 14 al 15-12-2026.** Desde las 22:10 del 14-12 hasta el reinicio de n8n del
15-12 por la mañana fallaron todos los workflows con nodos Code. El error era «Task request
timed out… the task runner is currently down»: el ejecutor de código de n8n no
respondía. El servidor estuvo a la vez con la CPU al 100 % en los 12 núcleos. Tras
reiniciar n8n la captación volvió a funcionar a las 9:40. Si vuelve a pasar: mirar
`docker stats` en el servidor y reiniciar el contenedor de n8n.

### Ajustes de prueba que hay que quitar antes de producción

**Hecho el 23-12-2026: todo en producción.** Además se quitó la etiqueta `nuevo_lead` de la
conversación de prueba de David (la 9), para que el seguimiento no le escriba. Para volver a
probar: `MODO_PRUEBA = true` en el workflow que toque.

1. `MODO_PRUEBA = false` en captación (nodo Configuracion), asistente (nodo Filtro de entrada), seguimiento (nodo Configuracion) y EnviarPlantillaVisita (nodo Preparar).
2. `LEAD_PRUEBA = null` en el nodo Configuracion de la captación (hoy, los leads de alquiler del BRO00341 de David, Mayte y Silvia). Si no se quita, deja de tener efecto al desactivar el modo prueba, pero mejor quitarlo.
3. Borrar la fila «Pruebas Visionarius» (34608563923) de `ComercialesInmobros`. Mientras exista, ese teléfono recibe todos los avisos.

### Puesta en marcha

1. ~~Credencial de OpenAI~~: hecho, «OpenAI Inmobros». El 14-12-2026 se cambió su clave por
   la de la cuenta de OpenAI de Inmobros. Solo la usa AsistenteWhatsapp (respuestas y
   transcripción de audios).
2. ~~Plantillas de Meta aprobadas~~: hecho.
3. **Comerciales** en la tabla `ComercialesInmobros`:
   - `keyagente`: la captación da de alta sola a los agentes que encuentra en los leads, o se puede rellenar a mano;
   - `telefono_whatsapp`;
   - `chatwoot_agent_id`, para asignarles las conversaciones;
   - `recibe_todos = true` para dirección.
4. **Preguntas y criterios de cualificación** validados por Inmobros. Se cambian en
   los prompts (§6 en los dos) y se vuelven a desplegar.
5. ~~Origen de los leads de portales~~: demandas de medio 21 (§3.1).
6. ~~Producción~~: hecho el 23-12-2026.

---

## 8. Asistente telefónico (Retell AI)

Contrato: *«asistente telefónico con voz natural que atiende las llamadas mediante
la redirección del teléfono fijo de EL CLIENTE a la línea de IA»*. La línea de IA es
**+34 949 174 032**, la misma del WhatsApp. Es un número de Twilio y Inmobros ya lo
tiene conectado a su cuenta de Retell. La activación por franjas la controla Inmobros
con el desvío de su fijo: si lo activa, atiende la IA; si lo quita, nadie.

**Está hecho igual que el asistente de Blue Inmobiliaria**:
- un *conversation flow* de Retell (nodos con transiciones), no un único prompt;
- gpt-4.1 en cascada con prioridad alta;
- voz de ElevenLabs;
- tres herramientas en n8n: `Busqueda_referencia`, `Busqueda_caracteristicas` y `Aviso_comercial`.

Lo de Blue se ha adaptado a Inmobros y a Guadalajara: referencias tipo BRO00320, pueblos
y zonas de la cartera, castellano neutro y preguntas de cualificación del contrato.

```
Llamada → Twilio (+34 949 174 032) → Retell (agente «Inmobros», flujo conversacional)
   ├─ al descolgar  → n8n AsistenteTelefonico_Contexto     (quién llama: nombre, lead, comercial, historial)
   ├─ durante       → n8n AsistenteTelefonico_Herramientas (Busqueda_referencia, Busqueda_caracteristicas, Aviso_comercial)
   └─ al colgar     → n8n AsistenteTelefonico_FinLlamada    (nota en Chatwoot con resumen, transcripción y audio)
```

Todo queda en la **misma conversación de WhatsApp** del cliente en Chatwoot: el
panel ve la llamada y la IA de WhatsApp la recuerda, porque el resumen se guarda en
su memoria.

### En Retell

| Qué | ID | Notas |
|---|---|---|
| Agente | `agent_8669d2a64d43c231cd8d46a63d` | «Inmobros · Lucía», **publicado: versión 5** (9-12-2026: ficha completa para dudas y el nombre se pide una sola vez; la 4 trajo «soy Lucía, ía de Inmobros» y la voz de Blue) |
| Flujo conversacional | `conversation_flow_7c317a2196c6` | versión 5, publicada con el agente |
| Voz | `custom_voice_a3be227ff910447f017c214298` | **La misma que Blue**: «Raquel - Young, Bright and Cheerful» (ElevenLabs), mismo modelo y velocidad 1,2. La anterior, «Marta - Inmobros» (`custom_voice_d19504bd3c77f7c6ff637a88da`), sigue en la cuenta sin usarse |
| Número | +34 949 174 032 | `inbound_agents` = el agente en `latest_published`; webhook de entrada = Contexto |
| Agente provisional | `agent_40365324c4a5e5866b4e194d1d` | el que tenía el número antes; ya no se usa (no se ha borrado) |

Ajustes del agente, los mismos que en Blue. Se compararon campo a campo con el agente
de Blue el 9-12-2026, sin tocar la cuenta de Blue:
- idioma `es-ES` y zona `Europe/Madrid`;
- *backchannel*, recordatorio a los 12 s (2 veces), sensibilidad a interrupciones 0,75 y cuelgue tras 60 s de silencio;
- 71 palabras clave de la zona para el reconocimiento de voz;
- voz, modelo de voz, velocidad, temperatura y volumen;
- pronunciación de «IA». Solo se añade «Inmobros», que Blue no necesita;
- 16 campos de análisis posterior: motivo, cualificación, disponibilidad, inmuebles mencionados…

### El flujo

| Nodo | Qué hace |
|---|---|
| Bienvenida | «Buenos días / Buenas tardes / Buenas noches, soy Lucía, ía de Inmobros. ¿En qué puedo ayudarte?» (cumple el deber de información). En el guion se escribe «ía», en minúscula y con tilde, para que la voz lo diga como palabra y no deletree «I-A». Si le preguntan si es una persona: «No, soy Lucía, una inteligencia artificial de Inmobros…». Detecta la intención |
| Solicitud referencia | Si llama por un anuncio concreto, le pide la referencia |
| Búsqueda por referencia | `Busqueda_referencia` → ficha del inmueble en tramos |
| Su inmueble (ir y venir) | Le cuenta la ficha **un tramo por turno**, con una pregunta de cualificación en cada uno. Después, la visita (sin confirmarla) y el aviso |
| Cualificación compra / alquiler / locales, naves, terrenos y negocios | Preguntas por operación. Compra: si necesita vender, financiación y plazo. Alquiler: cuántos viven, situación laboral y para cuándo. Otros: uso y plazo. Ofrece opciones de la cartera |
| Búsqueda por características | `Busqueda_caracteristicas` → hasta 3 opciones (zona, dormitorios, precio). Si no hay nada, relaja filtros |
| Captación | Propietarios que quieren vender o alquilar: qué es, plazo, si está publicado, cómo trabaja Inmobros y cuándo llamarle. Nunca da precios |
| No comerciales | Inquilinos, propietarios, proveedores, bancos, otras inmobiliarias… Lo urgente (agua, gas, luz) va con `urgente = true` |
| Aviso al comercial | `Aviso_comercial`, obligatorio en **todas** las llamadas, una sola vez |
| Fin de llamada | Solo se llega desde el aviso: ninguna llamada termina sin avisar al equipo |

Reglas principales:
- una sola pregunta por turno;
- nunca confirma visitas: «te llama un compañero para confirmártela»;
- nunca da la dirección del inmueble ni precios de valoración;
- nunca hace resúmenes al cliente;
- se despide una sola vez, en el aviso, y no cuelga mientras el cliente habla.

Los textos completos están en `prompts/asistente_telefono_v2_flujo.md` y sustituyen
a `asistente_telefono_v1.md`, que era el primer borrador de un solo prompt.

### Herramientas (n8n `AsistenteTelefonico_Herramientas`)

- **`Busqueda_referencia`**:
  - busca por las cifras de la referencia en la caché de Inmovilla («be erre o trescientos sesenta», «360», «PR 210»);
  - si coinciden varias, pregunta cuál;
  - devuelve la ficha en tramos para voz (precios en palabras, sin la calle) y, debajo, la ficha
    completa (§3.5) y el anuncio entero para contestar cualquier duda;
  - avisa si el inmueble ya no está disponible.
- **`Busqueda_caracteristicas`**:
  - recibe operación, tipo, pueblo o zona, precio máximo, dormitorios, baños y extras;
  - busca en la cartera disponible;
  - si no hay nada, relaja filtros por niveles y lo dice.
- **`Aviso_comercial`**:
  - responde a Retell al instante, para que la IA se despida;
  - después, en n8n: Conversacion_por_telefono → Etiquetar_conversacion → Aviso_Interno;
  - Aviso_Interno manda la plantilla `aviso_intervencion` por WhatsApp al comercial del inmueble (`keyagente` en Inmovilla) o al del lead, y deja nota privada en Chatwoot;
  - el tipo de aviso depende de la llamada: intervenir si es urgente, propietario si es captación, visita, cualificado o devolver llamada.

El texto del cliente nunca llega al SQL: solo se insertan cifras o referencias saneadas.

### Workflows

| ID | Workflow | Estado | Qué hace |
|---|---|---|---|
| `97Y5xR5AmixZDP46` | Conversacion_por_telefono | publicado | Subworkflow: localiza o crea el contacto y la conversación de WhatsApp de un teléfono |
| `XIWv954lWDSUqxwS` | AsistenteTelefonico_Herramientas | publicado | `/webhook/inmobros-voz-herramientas-7e3a91c4`: las tres herramientas de arriba |
| `VdgPSyr0kRqun5kX` | AsistenteTelefonico_Contexto | publicado | `/webhook/inmobros-voz-contexto-2b6f80d1`: webhook de llamada entrante; devuelve `saludo`, `nombre_cliente`, `telefono_cliente`, `contexto_cliente` y `fecha_hora` en 2-3 s |
| `SXO9bS0rgseBuo8w` | AsistenteTelefonico_FinLlamada | publicado | `/webhook/inmobros-voz-fin-llamada-9d4c17a5`: evento `call_analyzed`; deja la nota privada (resumen, datos extraídos, transcripción y audio; el 18-12 se quitó la transcripción y en la reunión de ese día Inmobros pidió mantenerla), etiqueta `llamada_ia` y guarda el resumen en memoria |
| `U1CmFsOEPppHczD9` | Aviso_Interno | publicado | Ahora también busca el comercial por el `keyagente` del inmueble cuando el lead no tiene uno |

### Cambiar el asistente

Se puede editar en el panel de Retell: Agents → Inmobros. Una versión publicada es de solo
lectura, así que se edita un borrador y se publica. Desde la API:
- `POST /create-agent-version/{agent_id}` con `base_version` crea el borrador, también del flujo;
- `PATCH /update-conversation-flow/...` y `/update-agent/...` lo cambian;
- `POST /publish-agent-version/{agent_id}` con `version` lo publica. Retell retiró `/publish-agent` en julio de 2026.

El número usa `latest_published`, así que coge la versión nueva sin tocar nada más.

**Riesgo del webhook de entrada:** si n8n no responde, Retell reintenta 3 veces con
10 s cada una y luego atiende sin contexto. En el peor caso, el cliente espera unos
30 s antes de oír el saludo.

**Falta:**
0. **Recargar el saldo de Retell** (se agotó el 9-12-2026). Sin saldo no atiende.
1. Una **llamada real** al +34 949 174 032 desde un móvil. Las pruebas hechas son por
   texto. Hay que comprobar la voz, los tiempos de respuesta y que la nota llega a Chatwoot.
2. **Dirección y horario de la oficina.** Hoy, si los preguntan, la asistente dice
   que se lo confirma un compañero y lo apunta en el aviso.
3. Opcional: mandar la ficha por WhatsApp durante la llamada. Blue no lo tiene en
   este flujo, y haría falta una plantilla con el enlace del inmueble.
4. Que Inmobros active el desvío de su fijo cuando quiera que atienda la IA.

## 9. Pendiente

| Quién | Qué |
|---|---|
| Inmobros | Decidir las **etiquetas por fases** propuestas en la reunión; confirmar que las **demandas de medio 21** de Inmovilla son los portales (ya se captan de ahí, §3.1); los avisos van a **todo el equipo** desde el 23-12 (David, Mayte y Silvia con `recibe_todos`; la conversación se asigna al comercial del inmueble): si prefieren que a cada uno le lleguen solo los suyos, se quita `recibe_todos`; preguntas de **locales y terrenos** (siguen las de por defecto); **desviar el fijo** de la oficina al +34 949 174 032 y probar a fondo |
| Visionarius (Jaime) | **Recordatorios de visita** (§3.9): todo hecho y probado, con las plantillas de Lucía aprobadas; solo falta el **cliente OAuth de Google** y conectar en n8n el **Google Calendar de David, Mayte y Silvia** (pasos en §3.9), y una visita de prueba en Inmovilla. **Llamadas salientes desde el panel** con el número de la IA (+34 949 174 032), grabadas y guardadas en la conversación |
| Inmobros (teléfono) | Vigilar el saldo de Retell (se agotó el 9-12-2026 y se recargó ese día: sin saldo no atiende); **dirección y horario de la oficina** para el asistente telefónico (hoy dice que se lo confirma un compañero); hacer una **llamada real de prueba** (§8) |
| Visionarius | Usuarios de Chatwoot para los comerciales |
| Más adelante | Avisos por email (no hay credencial SMTP/Gmail en n8n; hoy los avisos van por WhatsApp y nota en el panel) |

**Error 131049 en las bienvenidas.** Meta limita cuántos mensajes de *marketing*
recibe cada usuario, y las plantillas copiadas de DCano son de marketing. En la
prueba bloqueó la bienvenida. Ahora la captación lo detecta: no marca
«revisar_telefono», sino «intervenir», con una nota de «LLAMAR AL CLIENTE». La
solución de fondo son las bienvenidas de Lucía (§6), de categoría Utilidad, que no tiene
ese límite. Meta las aprobó en Utilidad y captación las usa desde el 10-12-2026.
