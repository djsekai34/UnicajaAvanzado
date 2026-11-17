import { useState, useRef, useEffect } from "react";
import {
  RadarChart,
  Radar,
  PolarGrid,
  PolarAngleAxis,
  PolarRadiusAxis,
  Tooltip,
  ResponsiveContainer,
  Legend,
} from "recharts";
import { usePublicData } from "../../hooks/usePublicData";
import FiltrosBar from "../../components/public/Filtros";
import AniversarioBadge from "../../components/public/Aniversario";
import EquipoRecordCard from "../../components/public/EquipoRecordTarjeta";
import CapturaBoton from "../../components/public/CapturaBoton";

const COLORS = ["#4E9E47", "#9DC41A", "#5C2D91", "#FFFFFF"];

function rnd(v, d = 1) {
  return v != null ? Math.round(v * 10 ** d) / 10 ** d : null;
}

const METRICAS_COMP = [
  { key: "pts", label: "PTS", desc: "Puntos por partido", src: "stats" },
  { key: "rt", label: "REB", desc: "Rebotes por partido", src: "stats" },
  { key: "as_", label: "AST", desc: "Asistencias por partido", src: "stats" },
  { key: "rec", label: "REC", desc: "Recuperaciones", src: "stats" },
  { key: "tap", label: "TAP", desc: "Tapones", src: "stats" },
  { key: "val", label: "VAL", desc: "Valoración ACB", src: "stats" },
  {
    key: "plus_minus",
    label: "+/-",
    desc: "Diferencial en pista",
    src: "stats",
  },
  { key: "min", label: "MIN", desc: "Minutos", src: "stats" },
  {
    key: "ts_pct",
    label: "TS%",
    desc: "True Shooting %",
    src: "advanced",
    fmt: (v) => (v != null ? v + "%" : "—"),
  },
  {
    key: "efg_pct",
    label: "eFG%",
    desc: "Effective FG%",
    src: "advanced",
    fmt: (v) => (v != null ? v + "%" : "—"),
  },
  {
    key: "usg_pct",
    label: "USG%",
    desc: "Usage Rate",
    src: "advanced",
    fmt: (v) => (v != null ? v + "%" : "—"),
  },
  {
    key: "per",
    label: "PER",
    desc: "Player Efficiency Rating",
    src: "advanced",
  },
  {
    key: "bpm",
    label: "BPM",
    desc: "Box Plus/Minus",
    src: "advanced",
    fmt: (v) => (v != null ? (v > 0 ? "+" : "") + v : "—"),
  },
  { key: "ws", label: "WS", desc: "Win Shares", src: "advanced" },
  { key: "dws", label: "DWS", desc: "Defensive Win Shares", src: "advanced" },
  { key: "ows", label: "OWS", desc: "Offensive Win Shares", src: "advanced" },
  {
    key: "pf40",
    label: "FP/40",
    desc: "Faltas personales por 40 min",
    src: "advanced",
  },
  { key: "ortg", label: "ORTG", desc: "Offensive Rating", src: "advanced" },
  { key: "drtg", label: "DRTG", desc: "Defensive Rating", src: "advanced" },
  {
    key: "net_rating",
    label: "NRTG",
    desc: "Net Rating",
    src: "advanced",
    fmt: (v) => (v != null ? (v > 0 ? "+" : "") + v : "—"),
  },
  {
    key: "ast_pct",
    label: "AST%",
    desc: "Assist %",
    src: "advanced",
    fmt: (v) => (v != null ? v + "%" : "—"),
  },
  {
    key: "reb_pct",
    label: "REB%",
    desc: "Rebound %",
    src: "advanced",
    fmt: (v) => (v != null ? v + "%" : "—"),
  },
  {
    key: "tov_pct",
    label: "TOV%",
    desc: "Turnover %",
    src: "advanced",
    fmt: (v) => (v != null ? v + "%" : "—"),
  },
  {
    key: "ast_to",
    label: "AST/TO",
    desc: "Asistencias/Pérdidas",
    src: "advanced",
  },
  {
    key: "epm",
    label: "EPM",
    desc: "Estimated Plus/Minus",
    src: "advanced",
    fmt: (v) => (v != null ? (v > 0 ? "+" : "") + v : "—"),
  },
  {
    key: "raptor",
    label: "RAPTOR",
    desc: "RAPTOR (aprox.)",
    src: "advanced",
    fmt: (v) => (v != null ? (v > 0 ? "+" : "") + v : "—"),
  },
  {
    key: "lebron",
    label: "LEBRON",
    desc: "LEBRON (aprox.)",
    src: "advanced",
    fmt: (v) => (v != null ? (v > 0 ? "+" : "") + v : "—"),
  },
  {
    key: "dpm",
    label: "DPM",
    desc: "DPM (aprox. — darko.app)",
    src: "advanced",
    fmt: (v) => (v != null ? (v > 0 ? "+" : "") + v : "—"),
  },
  {
    key: "win_pct_titular",
    label: "V% TIT",
    desc: "% victorias siendo titular",
    src: "advanced",
    fmt: (v) => (v != null ? v + "%" : "—"),
  },
  {
    key: "win_pct_suplente",
    label: "V% SUP",
    desc: "% victorias siendo suplente",
    src: "advanced",
    fmt: (v) => (v != null ? v + "%" : "—"),
  },
  {
    key: "aportacion_equipo_pct",
    label: "APORT%",
    desc: "% de la producción total del equipo (PTS+REB+AST+ROB+TAP) que pone",
    src: "advanced",
    fmt: (v) => (v != null ? v + "%" : "—"),
  },
  {
    key: "minutos_equipo_pct",
    label: "MIN%",
    desc: "% de los minutos totales del equipo en la temporada que juega",
    src: "advanced",
    fmt: (v) => (v != null ? v + "%" : "—"),
  },
];

// Métricas que pueden ser negativas (+/-, ratings de impacto...). Solo se
// tratan de forma especial (escala relativa min-max) cuando entre los
// jugadores comparados hay de verdad algún valor negativo — si todos son
// positivos, se escalan igual que el resto (proporcional al máximo real).
const METRICAS_CON_SIGNO = new Set([
  "plus_minus",
  "bpm",
  "net_rating",
  "epm",
  "raptor",
  "lebron",
  "dpm",
]);

// Métricas donde el mejor valor es el más bajo, no el más alto (p.ej. DRTG:
// menos puntos encajados por 100 posesiones = mejor defensa). La estrellita
// de "mejor valor" se calcula contra el mínimo en vez del máximo para estas.
const METRICAS_MENOR_ES_MEJOR = new Set(["drtg", "tov_pct", "pf40"]);

// Agrupación de las métricas para la vista Lista y Cuadrícula (la tabla de
// la imagen descargable sigue usando el orden original de METRICAS_COMP).
const GRUPOS = [
  { titulo: "Básicas", keys: ["pts", "rt", "as_", "rec", "tap", "val", "plus_minus", "min"] },
  { titulo: "Tiro y eficiencia", keys: ["ts_pct", "efg_pct", "usg_pct", "per", "ortg", "ast_to"] },
  { titulo: "Impacto", keys: ["bpm", "ws", "ows", "dws", "drtg", "net_rating", "epm", "raptor", "lebron", "dpm"] },
  { titulo: "Rol y equipo", keys: ["ast_pct", "reb_pct", "tov_pct", "pf40", "win_pct_titular", "win_pct_suplente", "aportacion_equipo_pct", "minutos_equipo_pct"] },
].map((g) => ({
  titulo: g.titulo,
  metricas: g.keys.map((k) => METRICAS_COMP.find((m) => m.key === k)).filter(Boolean),
}));

const RADAR_KEYS = ["pts", "rt", "as_", "rec", "tap", "val"];
const RADAR_LABELS = ["PTS", "REB", "AST", "REC", "TAP", "VAL"];

const CustomTooltip = ({ active, payload }) => {
  if (!active || !payload?.length) return null;
  return (
    <div
      style={{
        background: "var(--gris-800)",
        border: "1px solid var(--gris-700)",
        borderRadius: 8,
        padding: "10px 14px",
        fontSize: 12,
      }}
    >
      {payload.map((p, i) => (
        <div key={i} style={{ color: p.color, fontWeight: 700 }}>
          {p.name}: {p.payload?.[`${p.name}__real`] ?? p.value}
        </div>
      ))}
    </div>
  );
};

export default function ComparadorPage() {
  const data = usePublicData();
  const { promediosPorJugador, jugadoresSeleccionados, jugadores, loading } =
    data;
  const temporadaActual = data.temporadas?.find(
    (t) => String(t.id) === String(data.temporadaId),
  );
  const temporadaNombre = temporadaActual?.nombre;
  const [seleccionados, setSeleccionados] = useState([]);
  const [vista, setVista] = useState("lista"); // 'lista' | 'cuadricula'
  const cuadriculaRef = useRef(null);
  const capturaTablaRef = useRef(null);
  const capturaBotonRef = useRef(null);

  // Antes de generar la captura, preguntamos con un modal propio si se
  // quieren mostrar las fotos de los jugadores en la imagen o no (dorsal
  // en su lugar). `capturaTrigger` es un contador que dispara la captura
  // de verdad una vez el estado ya se ha aplicado y el DOM se ha vuelto a
  // pintar con la opción elegida.
  const [modalCapturaAbierto, setModalCapturaAbierto] = useState(false);
  const [mostrarFotosCaptura, setMostrarFotosCaptura] = useState(true);
  const [capturandoUI, setCapturandoUI] = useState(false);
  const [capturaTrigger, setCapturaTrigger] = useState(0);

  useEffect(() => {
    if (capturaTrigger > 0) capturaBotonRef.current?.capturar();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [capturaTrigger]);

  const elegirCaptura = (conFotos) => {
    setMostrarFotosCaptura(conFotos);
    setModalCapturaAbierto(false);
    setCapturandoUI(true);
    setCapturaTrigger((t) => t + 1);
  };

  const toggleSel = (id) => {
    setSeleccionados((prev) =>
      prev.includes(id)
        ? prev.filter((x) => x !== id)
        : prev.length < 4
          ? [...prev, id]
          : prev,
    );
  };

  const jugadoresComp = seleccionados
    .map((id) => promediosPorJugador[id])
    .filter(Boolean);

  if (loading)
    return (
      <div className="loading-screen">
        <div className="spinner" />
      </div>
    );

  // Radar: cada eje se escala al mejor de los comparados (=100) para que las
  // formas sean comparables aunque PTS y VAL tengan magnitudes distintas. El
  // valor real se guarda aparte para enseñarlo en el tooltip.
  const radarData = RADAR_LABELS.map((label, i) => {
    const key = RADAR_KEYS[i];
    const punto = { metric: label };
    const reales = jugadoresComp.map((d) => d.stats[key] || 0);
    const max = Math.max(...reales, 0.0001);
    jugadoresComp.forEach((d, j) => {
      const nombre = d.jugador?.nombre?.split(" ")[0] || "?";
      punto[nombre] = rnd((reales[j] / max) * 100) || 0;
      punto[`${nombre}__real`] = rnd(reales[j]) ?? 0;
    });
    return punto;
  });

  const getVal = (d, m) => {
    if (m.src === "stats") return rnd(d.stats[m.key]);
    return d.advanced?.[m.key] ?? null;
  };

  const fmtVal = (m, v) => {
    if (v == null) return "—";
    if (m.fmt) return m.fmt(v);
    return typeof v === "number" ? Math.round(v * 100) / 100 : v;
  };

  // Determinar mejor valor en cada métrica
  const bestIdx = (key, src) => {
    const vals = jugadoresComp.map((d) =>
      src === "stats" ? d.stats[key] || 0 : d.advanced?.[key] || 0,
    );
    const max = Math.max(...vals);
    return vals.indexOf(max);
  };

  // Ancho de la barra: proporcional al valor real respecto al máximo del
  // grupo (así 13 vs 16 se ve como 13 siendo el 81% de 16). Solo se usa la
  // escala relativa min-max cuando de verdad hay algún valor negativo entre
  // los comparados, porque ahí un ancho "real" no tiene sentido.
  const calcPct = (num, numVals, maxVal, minVal, range, esMetricaConSigno) => {
    if (num == null) return 5; // sin dato: mínimo gris, para distinguirlo de un 0 real
    if (num <= 0) return 0; // valor real 0 o negativo: la barra no se rellena nada
    const hayNegativos = numVals.some((x) => x != null && x < 0);
    if (esMetricaConSigno && hayNegativos) {
      return Math.max(((num - minVal) / range) * 100, 5);
    }
    return maxVal > 0 ? Math.max((num / maxVal) * 100, 4) : 50;
  };

  // Datos de una métrica para cada jugador comparado (valor, % de barra y si
  // es el mejor). Lo usan las vistas Lista y Cuadrícula.
  const filaMetrica = (m) => {
    const vals = jugadoresComp.map((d) => getVal(d, m));
    const numVals = vals.map((v) => (typeof v === "number" ? v : null));
    const validos = numVals.filter((v) => v != null);
    const maxVal = validos.length ? Math.max(...validos) : 0;
    const minVal = validos.length ? Math.min(...validos) : 0;
    const range = maxVal - minVal || 1;
    const objetivo = METRICAS_MENOR_ES_MEJOR.has(m.key) ? minVal : maxVal;
    return jugadoresComp.map((d, i) => {
      const num = numVals[i];
      return {
        d,
        i,
        v: vals[i],
        num,
        pct: calcPct(num, numVals, maxVal, minVal, range, METRICAS_CON_SIGNO.has(m.key)),
        isBest: num != null && num === objetivo && jugadoresComp.length > 1,
      };
    });
  };

  // En cuántas métricas es el mejor cada jugador (se ignoran las métricas
  // donde todos empatan o solo hay dato de uno).
  const ganadas = jugadoresComp.map(() => 0);
  let totalMetricas = 0;
  if (jugadoresComp.length > 1) {
    METRICAS_COMP.forEach((m) => {
      const nums = jugadoresComp.map((d) => {
        const v = getVal(d, m);
        return typeof v === "number" ? v : null;
      });
      const validos = nums.filter((v) => v != null);
      if (validos.length < 2) return;
      const objetivo = METRICAS_MENOR_ES_MEJOR.has(m.key) ? Math.min(...validos) : Math.max(...validos);
      if (validos.every((v) => v === objetivo)) return;
      totalMetricas++;
      nums.forEach((v, i) => { if (v === objetivo) ganadas[i]++; });
    });
  }

  return (
    <div>
      <div className="page-header">
        <div>
          <h2>Comparador</h2>
          <p>Selecciona hasta 4 jugadores para comparar</p>
        </div>
        <AniversarioBadge temporadaNombre={temporadaNombre} />
      </div>

      <FiltrosBar
        {...data}
        extra={<EquipoRecordCard temporada={temporadaActual} />}
      />

      {/* Selector de jugadores para comparar */}
      <div className="mb-6 rounded-xl border border-gris-700 bg-gris-800 p-4 sm:p-5">
        <div className="mb-3 flex items-center justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <span className="font-display text-sm font-bold text-blanco">Jugadores</span>
            <span className="rounded-full border border-gris-700 bg-negro px-2.5 py-0.5 text-[11px] font-bold text-gris-400">
              {seleccionados.length}/4
            </span>
          </div>
          {seleccionados.length > 0 && (
            <button
              type="button"
              className="cursor-pointer rounded-md border-0 bg-transparent px-2 py-1 text-xs font-semibold text-gris-400 hover:text-blanco"
              onClick={() => setSeleccionados([])}
            >
              ✕ Limpiar
            </button>
          )}
        </div>
        <div className="flex flex-wrap gap-2">
          {jugadores
            .filter((j) => promediosPorJugador[j.id])
            .filter((j) => !data.posicion || data.posicion === "todas" || j.posicion === data.posicion || seleccionados.includes(j.id))
            .map((j) => {
              const idx = seleccionados.indexOf(j.id);
              const sel = idx !== -1;
              const lleno = !sel && seleccionados.length >= 4;
              return (
                <button
                  key={j.id}
                  type="button"
                  onClick={() => toggleSel(j.id)}
                  className={`flex items-center gap-2 rounded-full border px-3 py-1.5 text-[13px] font-medium transition-colors ${
                    lleno ? "cursor-not-allowed opacity-40" : "cursor-pointer"
                  } ${sel ? "text-blanco" : "border-gris-700 bg-transparent text-gris-300 hover:border-verde hover:text-blanco"}`}
                  style={sel ? { borderColor: COLORS[idx], background: COLORS[idx] + "26" } : undefined}
                >
                  {sel && (
                    <span
                      className="flex size-[18px] items-center justify-center rounded-full text-[10px] font-extrabold text-negro"
                      style={{ background: COLORS[idx] }}
                    >
                      {idx + 1}
                    </span>
                  )}
                  {j.foto_url ? (
                    <img
                      src={j.foto_url}
                      alt={j.nombre}
                      style={{ width: 22, height: 22, borderRadius: "50%", objectFit: "cover", flexShrink: 0 }}
                    />
                  ) : (
                    <span className="font-display text-xs font-bold" style={{ color: sel ? COLORS[idx] : "var(--verde)" }}>
                      #{j.dorsal}
                    </span>
                  )}
                  {j.nombre}
                </button>
              );
            })}
        </div>
      </div>

      {jugadoresComp.length < 2 ? (
        <div className="rounded-xl border border-dashed border-gris-700 px-5 py-14 text-center">
          <div className="font-display text-base font-bold text-blanco">Elige a quién comparar</div>
          <p className="mt-1 text-[13px] text-gris-500">Selecciona entre 2 y 4 jugadores para ver sus números cara a cara.</p>
        </div>
      ) : (
        <>
          {/* Cabecera: una tarjeta por jugador con su color, foto y en cuántas métricas gana */}
          <div
            className="mb-5 grid grid-cols-2 gap-3 sm:[grid-template-columns:repeat(var(--cols),minmax(0,1fr))]"
            style={{ "--cols": jugadoresComp.length }}
          >
            {jugadoresComp.map((d, i) => (
              <div
                key={d.jugador.id}
                className="overflow-hidden rounded-xl border border-gris-700 bg-gris-800 text-center"
              >
                <div style={{ height: 4, background: COLORS[i] }} />
                <div className="px-3 pb-4 pt-4">
                  <div
                    className="mx-auto mb-2.5 flex size-14 items-center justify-center overflow-hidden rounded-full font-display text-xl font-bold"
                    style={{ border: `2px solid ${COLORS[i]}`, background: COLORS[i] + "22", color: COLORS[i] }}
                  >
                    {d.jugador.foto_url ? (
                      <img
                        src={d.jugador.foto_url}
                        alt={d.jugador.nombre}
                        style={{ width: "100%", height: "100%", objectFit: "cover" }}
                      />
                    ) : (
                      d.jugador.dorsal
                    )}
                  </div>
                  <div className="text-sm font-bold text-blanco">{d.jugador.nombre}</div>
                  <div className="mt-0.5 text-[11px] text-gris-500">
                    {d.jugador.posicion}
                    {d.jugador.posicion_secundaria ? ` / ${d.jugador.posicion_secundaria}` : ""} · {d.partidos} partidos
                  </div>
                  {totalMetricas > 0 && (
                    <div className="mt-3 inline-flex items-baseline gap-1 rounded-full border border-gris-700 bg-negro px-3 py-1">
                      <span className="font-display text-base font-bold" style={{ color: COLORS[i] }}>★ {ganadas[i]}</span>
                      <span className="text-[11px] text-gris-500">de {totalMetricas} métricas</span>
                    </div>
                  )}
                </div>
              </div>
            ))}
          </div>

          {/* Selector de vista: lista (una fila por métrica) o cuadrícula
              (tarjetas pequeñas, 3 por fila). Solo tiene sentido en PC — en
              móvil siempre se usa cuadrícula, así que el selector se oculta
              por CSS ahí. */}
          <div
            style={{
              display: "flex",
              gap: 8,
              marginBottom: 16,
              flexWrap: "wrap",
              alignItems: "center",
              justifyContent: "space-between",
            }}
          >
            <div className="compare-vista-selector inline-flex gap-1 rounded-lg border border-gris-700 bg-gris-800 p-1">
              {[
                ["lista", "☰ Lista"],
                ["cuadricula", "▦ Cuadrícula"],
                ["tabla", "▤ Tabla"],
              ].map(([id, txt]) => (
                <button
                  key={id}
                  type="button"
                  onClick={() => setVista(id)}
                  className={`cursor-pointer rounded-md border-0 px-3 py-1.5 text-[13px] font-semibold transition-colors ${
                    vista === id ? "bg-verde text-blanco" : "bg-transparent text-gris-400 hover:text-blanco"
                  }`}
                >
                  {txt}
                </button>
              ))}
            </div>
            {/* La captura siempre se saca en formato tabla (el mismo que la
                vista "Tabla"), independientemente de qué vista estés usando
                ahora mismo — displayForzado se encarga de hacerla visible
                solo mientras se genera la imagen. */}
            <button
              type="button"
              className="btn btn-captura btn-sm"
              onClick={() => setModalCapturaAbierto(true)}
              disabled={capturandoUI}
            >
              {capturandoUI ? (
                <>
                  <span className="spinner" /> Generando...
                </>
              ) : (
                "📸 Descargar comparativa"
              )}
            </button>
            <CapturaBoton
              ref={capturaBotonRef}
              targetRef={capturaTablaRef}
              displayForzado="block"
              filename="comparativa-unicaja-avanzado"
              mostrarBoton={false}
              onDone={() => setCapturandoUI(false)}
            />
          </div>

          {/* Vista lista: una fila por métrica, agrupadas por tipo */}
          <div className={`compare-vista-lista${vista !== "lista" ? " cv-oculto" : ""}`}>
            <div className="mb-7">
              {GRUPOS.map((g) => (
                <div key={g.titulo}>
                  <div className="mb-2 mt-6 text-[11px] font-bold uppercase tracking-widest text-gris-500">{g.titulo}</div>
                  {g.metricas.map((m) => (
                    <div
                      key={m.key}
                      className="mb-2 flex flex-col gap-2.5 rounded-xl border border-gris-700 bg-negro px-5 py-3.5 sm:flex-row sm:items-center sm:gap-5"
                    >
                      <div className="shrink-0 sm:w-44">
                        <div className="text-[13px] font-bold text-blanco">{m.label}</div>
                        <div className="mt-0.5 text-[10px] leading-snug text-gris-500">{m.desc}</div>
                      </div>
                      <div className="flex flex-1 flex-col gap-1.5">
                        {filaMetrica(m).map(({ d, i, v, num, pct, isBest }) => (
                          <div key={d.jugador.id} className="flex items-center gap-2.5">
                            <div className="w-20 shrink-0 truncate text-xs font-semibold" style={{ color: COLORS[i] }}>
                              {d.jugador.nombre.split(" ")[0]}
                            </div>
                            <div className="h-2 flex-1 overflow-hidden rounded-full bg-gris-700">
                              <div
                                className="h-full rounded-full"
                                style={{
                                  width: `${pct}%`,
                                  background: num != null ? COLORS[i] : "var(--gris-700)",
                                  opacity: num == null ? 0.5 : isBest ? 1 : 0.6,
                                  transition: "width .5s ease",
                                }}
                              />
                            </div>
                            <div
                              className="w-16 shrink-0 text-right font-display text-sm font-bold"
                              style={{ color: isBest ? COLORS[i] : "var(--gris-300)" }}
                            >
                              {fmtVal(m, v)}
                              {isBest ? " ★" : ""}
                            </div>
                          </div>
                        ))}
                      </div>
                    </div>
                  ))}
                </div>
              ))}
            </div>
          </div>

          <div
            ref={cuadriculaRef}
            className={`compare-vista-cuadricula${vista !== "cuadricula" ? " cv-oculto" : ""}`}
          >
            {capturandoUI && mostrarFotosCaptura && (
              <div
                style={{
                  display: "flex",
                  gap: 14,
                  flexWrap: "wrap",
                  marginBottom: 18,
                }}
              >
                {jugadoresComp.map(
                  (d, i) =>
                    d.jugador.foto_url && (
                      <div
                        key={d.jugador.id}
                        style={{
                          display: "flex",
                          alignItems: "center",
                          gap: 8,
                        }}
                      >
                        <div
                          style={{
                            width: 32,
                            height: 32,
                            borderRadius: "50%",
                            border: `2px solid ${COLORS[i]}`,
                            overflow: "hidden",
                            flexShrink: 0,
                          }}
                        >
                          <img
                            src={d.jugador.foto_url}
                            alt={d.jugador.nombre}
                            style={{
                              width: "100%",
                              height: "100%",
                              objectFit: "cover",
                            }}
                          />
                        </div>
                        <span
                          style={{
                            fontSize: 12,
                            fontWeight: 600,
                            color: COLORS[i],
                          }}
                        >
                          {d.jugador.nombre.split(" ")[0]}
                        </span>
                      </div>
                    ),
                )}
              </div>
            )}
            <div style={{ marginBottom: 28 }}>
              {GRUPOS.map((g) => (
                <div key={g.titulo}>
                  <div className="mb-2 mt-6 text-[11px] font-bold uppercase tracking-widest text-gris-500">{g.titulo}</div>
                  <div className="compare-grid-cards">
                    {g.metricas.map((m) => (
                      <div key={m.key} className="compare-mini-card">
                        <div className="compare-mini-header">
                          <span className="compare-mini-label">{m.label}</span>
                          <span className="compare-mini-desc">{m.desc}</span>
                        </div>
                        <div className="compare-mini-vals">
                          {filaMetrica(m).map(({ d, i, v, num, pct, isBest }) => (
                            <div key={d.jugador.id} className="compare-mini-row">
                              <span className="compare-mini-nombre" style={{ color: COLORS[i] }}>
                                {d.jugador.nombre.split(" ")[0]}
                              </span>
                              {/* Solo visible en PC — en móvil se oculta por CSS */}
                              <span className="compare-mini-bar-wrap">
                                <span
                                  className="compare-mini-bar-fill"
                                  style={{
                                    width: `${pct}%`,
                                    background: num != null ? COLORS[i] : "var(--gris-700)",
                                    opacity: num == null ? 0.5 : isBest ? 1 : 0.6,
                                  }}
                                />
                              </span>
                              <span
                                className="compare-mini-val"
                                style={{ color: isBest ? COLORS[i] : "var(--gris-300)" }}
                              >
                                {fmtVal(m, v)}
                                {isBest ? " ★" : ""}
                              </span>
                            </div>
                          ))}
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              ))}
            </div>
          </div>

          {/* Tabla compacta: todas las métricas en filas repartidas en 2
              columnas y los jugadores en columnas de valores — mucho más
              compacta que la cuadrícula de tarjetas. Es tanto una vista más
              (seleccionable con el botón "Tabla") como el formato que
              siempre se usa para la imagen descargada, esté seleccionada o
              no ahora mismo — displayForzado la muestra solo mientras se
              genera la captura si estuviera oculta por no ser la vista
              activa. */}
          <div
            ref={capturaTablaRef}
            className={`compare-captura-tabla${vista !== "tabla" ? " cv-oculto" : ""}`}
          >
            <div className="compare-captura-titulo">
              <h3>Comparativa — Unicaja Avanzado</h3>
              {temporadaNombre && <span>{temporadaNombre}</span>}
            </div>
            {capturandoUI && mostrarFotosCaptura && (
              <div className="compare-captura-jugadores">
                {jugadoresComp.map((d, i) => (
                  <div key={d.jugador.id} className="compare-captura-jugador">
                    <div
                      className="compare-captura-avatar"
                      style={{ borderColor: COLORS[i] }}
                    >
                      {d.jugador.foto_url ? (
                        <img src={d.jugador.foto_url} alt={d.jugador.nombre} />
                      ) : (
                        <span style={{ color: COLORS[i] }}>
                          #{d.jugador.dorsal}
                        </span>
                      )}
                    </div>
                    <span style={{ color: COLORS[i], fontWeight: 700 }}>
                      {d.jugador.nombre}
                    </span>
                  </div>
                ))}
              </div>
            )}
            <div className="compare-captura-cols">
              {[
                METRICAS_COMP.slice(0, Math.ceil(METRICAS_COMP.length / 2)),
                METRICAS_COMP.slice(Math.ceil(METRICAS_COMP.length / 2)),
              ].map((columna, ci) => (
                <table className="compare-captura-table" key={ci}>
                  <thead>
                    <tr>
                      <th>Métrica</th>
                      {jugadoresComp.map((d, i) => (
                        <th key={d.jugador.id} style={{ color: COLORS[i] }}>
                          {d.jugador.nombre.split(" ")[0]}
                        </th>
                      ))}
                    </tr>
                  </thead>
                  <tbody>
                    {columna.map((m) => {
                      const vals = jugadoresComp.map((d) => getVal(d, m));
                      const numVals = vals.map((v) =>
                        typeof v === "number" ? v : null,
                      );
                      const validos = numVals.filter((v) => v != null);
                      const maxVal = validos.length
                        ? Math.max(...validos)
                        : null;
                      const minVal = validos.length
                        ? Math.min(...validos)
                        : null;
                      const objetivo = METRICAS_MENOR_ES_MEJOR.has(m.key)
                        ? minVal
                        : maxVal;
                      return (
                        <tr key={m.key}>
                          <td className="compare-captura-metrica">
                            {m.label}
                          </td>
                          {jugadoresComp.map((d, i) => {
                            const v = getVal(d, m);
                            const num = typeof v === "number" ? v : null;
                            const isBest =
                              num != null &&
                              num === objetivo &&
                              jugadoresComp.length > 1;
                            return (
                              <td
                                key={d.jugador.id}
                                style={{
                                  color: isBest
                                    ? COLORS[i]
                                    : "var(--gris-300)",
                                  fontWeight: isBest ? 700 : 500,
                                }}
                              >
                                {fmtVal(m, v)}
                                {isBest ? " ★" : ""}
                              </td>
                            );
                          })}
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              ))}
            </div>
          </div>

          {/* Radar */}
          <div className="mb-6 rounded-xl border border-gris-700 bg-gris-800 p-5">
            <h3 className="font-display text-base font-bold text-blanco">Radar comparativo</h3>
            <p className="mb-2 mt-1 text-xs text-gris-500">
              Cada eje está escalado al mejor de los comparados (100%). Pasa el ratón para ver el valor real.
            </p>
            <ResponsiveContainer width="100%" height={340}>
              <RadarChart data={radarData} outerRadius="78%">
                <PolarGrid stroke="var(--gris-700)" />
                <PolarAngleAxis dataKey="metric" tick={{ fill: "var(--gris-400)", fontSize: 12 }} />
                <PolarRadiusAxis domain={[0, 100]} tick={false} axisLine={false} />
                {jugadoresComp.map((d, i) => {
                  const nombre = d.jugador?.nombre?.split(" ")[0] || "?";
                  return (
                    <Radar
                      key={d.jugador.id}
                      name={nombre}
                      dataKey={nombre}
                      stroke={COLORS[i]}
                      fill={COLORS[i]}
                      fillOpacity={0.15}
                      strokeWidth={2}
                    />
                  );
                })}
                <Legend wrapperStyle={{ fontSize: 13, color: "var(--gris-300)" }} />
                <Tooltip content={<CustomTooltip />} />
              </RadarChart>
            </ResponsiveContainer>
          </div>
        </>
      )}

      {modalCapturaAbierto && (
        <div
          className="modal-overlay"
          onClick={(e) =>
            e.target === e.currentTarget && setModalCapturaAbierto(false)
          }
        >
          <div className="modal" style={{ maxWidth: 440 }}>
            <div className="modal-header">
              <h3>Descargar comparativa</h3>
              <button
                className="btn-close"
                onClick={() => setModalCapturaAbierto(false)}
              >
                ×
              </button>
            </div>
            <div className="modal-body">
              <p style={{ color: "var(--gris-400)", marginBottom: 18 }}>
                ¿Quieres que salgan las fotos de los jugadores y su nombre en la
                imagen? Así se vería cada opción:
              </p>
              <div
                style={{
                  display: "flex",
                  justifyContent: "center",
                  gap: 36,
                  marginBottom: 24,
                  flexWrap: "wrap",
                }}
              >
                <div style={{ textAlign: "center" }}>
                  <div
                    style={{
                      width: 56,
                      height: 56,
                      borderRadius: "50%",
                      margin: "0 auto 8px",
                      border: "2px solid var(--verde)",
                      overflow: "hidden",
                      display: "flex",
                      alignItems: "center",
                      justifyContent: "center",
                      background: jugadoresComp[0]?.jugador.foto_url
                        ? "transparent"
                        : "var(--gris-700)",
                    }}
                  >
                    {jugadoresComp[0]?.jugador.foto_url ? (
                      <img
                        src={jugadoresComp[0].jugador.foto_url}
                        alt=""
                        style={{
                          width: "100%",
                          height: "100%",
                          objectFit: "cover",
                        }}
                      />
                    ) : (
                      <span style={{ color: "var(--verde)", fontWeight: 700 }}>
                        #{jugadoresComp[0]?.jugador.dorsal}
                      </span>
                    )}
                  </div>
                  <div
                    style={{
                      fontSize: 13,
                      fontWeight: 700,
                      color: "var(--blanco)",
                      marginBottom: 2,
                    }}
                  >
                    {jugadoresComp[0]?.jugador.nombre || "Nombre"}
                  </div>
                  <span style={{ fontSize: 11, color: "var(--gris-400)" }}>
                    Con fotos y nombres
                  </span>
                </div>
                <div style={{ textAlign: "center" }}>
                  <div
                    style={{
                      width: 56,
                      height: 56,
                      borderRadius: "50%",
                      margin: "0 auto 8px",
                      border: "2px dashed var(--gris-600)",
                      background: "var(--gris-800)",
                      fontSize: 11,
                      color: "var(--gris-500)",
                      display: "flex",
                      alignItems: "center",
                      justifyContent: "center",
                    }}
                  >
                    #--
                  </div>
                  <div
                    style={{
                      fontSize: 13,
                      fontWeight: 700,
                      color: "var(--gris-500)",
                      marginBottom: 2,
                    }}
                  >
                    (Sin nombre)
                  </div>
                  <span style={{ fontSize: 11, color: "var(--gris-400)" }}>
                    Sin fotos y nombres
                  </span>
                </div>
              </div>
              <div
                style={{
                  display: "flex",
                  gap: 10,
                  justifyContent: "flex-end",
                  flexWrap: "wrap",
                }}
              >
                <button
                  type="button"
                  className="btn btn-ghost"
                  onClick={() => elegirCaptura(false)}
                >
                  Sin fotos y nombres
                </button>
                <button
                  type="button"
                  className="btn btn-primary"
                  onClick={() => elegirCaptura(true)}
                >
                  Con fotos y nombres
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
