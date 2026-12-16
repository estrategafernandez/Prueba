// PROPIETARIOS · Agendar llamada (GfKquccAaPft05fD) · nodo «Tareas a anular»
// Copia del código (16/12/2026). El workflow completo no se guarda aquí porque lleva dentro las credenciales de Mobilia.
// Una por cada llamada pendiente que haya que anular; si no hay ninguna, un elemento vacío para seguir
const a = $('Preparar llamada').first().json.anular || [];
return a.length ? a.map(x => ({ json: x })) : [{ json: { nada: true } }];
