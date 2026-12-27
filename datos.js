// Datos de EJEMPLO. Al conectar el arenero, este archivo se cambia por el que lee la planilla,
// con la misma forma: {ejemplo, visitas:[{id,gata,inicio(ms),segundos,peso}], equipo, avisos}.
window.DATOS = (() => {
  let s = 7;
  const azar = () => ((s = (s * 16807) % 2147483647) - 1) / 2147483646;
  const visitas = [], ahora = Date.now(), hoy = new Date().setHours(0, 0, 0, 0);
  let id = 0;
  for (let d = 364; d >= 0; d--) {
    const dia = new Date(hoy); dia.setDate(dia.getDate() - d);
    for (const [gata, media, seg, peso] of [["amelia", 4, 80, 4060], ["lulu", 4, 56, 3380]]) {
      const n = media - 1 + Math.floor(azar() * 3);
      for (let i = 0; i < n; i++) {
        const inicio = +dia + ((i + .15 + azar() * .7) / n) * 864e5;
        if (inicio > ahora) continue;
        const deriva = gata === "amelia" ? -d * .25 : d * .12;
        visitas.push({ id: ++id, gata, inicio, segundos: Math.round(seg * (.6 + azar() * .9)), peso: Math.round((peso + deriva + azar() * 70) / 10) * 10 });
      }
    }
  }
  visitas.sort((a, b) => b.inicio - a.inicio);
  if (visitas[2]) Object.assign(visitas[2], { gata: null, peso: 1560, segundos: 39 });
  return {
    ejemplo: true, visitas,
    equipo: { estado: "espera", limpieza: ahora - 42 * 6e4, auto: true, retraso: 210, luz: false, bloqueo: false, noMolestar: false, limpiezaProg: false, esterilProg: false, desodorante: 13 },
    avisos: { ausencia: true, frecuencia: true, peso: true, falla: true, lleno: true, conexion: true, resumen: false, visita: false, duda: false, limpieza: false, uv: true, desodorante: true, horas: 24, vaciar: true, diasVaciar: 4, horasVaciar: 0, rellenar: true, diasArena: 7, horasArena: 0, mantencion: { vaciado: ahora - 1.2 * 864e5, arena: ahora - 2 * 864e5 } },
  };
})();
