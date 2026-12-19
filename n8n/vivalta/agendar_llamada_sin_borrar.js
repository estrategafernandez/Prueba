// PROPIETARIOS · Agendar llamada (GfKquccAaPft05fD) · nodo «Sin borrar»
// Copia del código (19/12/2026). El workflow completo no se guarda aquí porque lleva dentro las credenciales de Mobilia.
// Mobilia contesta 204 al borrar (404: ya no existía, nada que hacer). Las que no se hayan podido borrar
// se anulan como antes (estado «Cancelado») para que nunca queden dos; si no hay ninguna, un elemento vacío
const pedidas = $('Tareas a anular').all();
const sin = $input.all().map((it, i) => [it.json, (pedidas[i] || {}).json])
  .filter(([r, a]) => a && a.idTarea && ![200, 204, 404].includes(Number(r.statusCode)))
  .map(([r, a]) => ({ json: { ...a, fallo_borrar: r.error ? String(r.error.message || r.error).slice(0, 200) : `HTTP ${r.statusCode}` } }));
return sin.length ? sin : [{ json: { nada: true } }];
