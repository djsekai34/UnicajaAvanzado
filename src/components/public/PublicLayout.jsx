import { useEffect, useState } from "react";
import { Outlet, NavLink, Link, useLocation } from "react-router-dom";
import { supabase } from "../../lib/supabase";
import logoPorDefecto from "../../assets/Unicaja.png";
import { useLogoConfig } from "../../hooks/useLogoConfig";
import { useNavidad } from "../../hooks/useNavidad";
import { useNotasConfig } from "../../hooks/useNotasConfig";
import AdornoNavidad, { ArbolNavidad } from "./AdornoNavidad";
import LogoMarca from "./LogoMarca";

export default function PublicLayout() {
  const [temporadaActiva, setTemporadaActiva] = useState(null);
  const { logoUrl } = useLogoConfig();
  const { navidad, texto: textoNavidad, estrella: estrellaNavidad } = useNavidad();
  const { pathname } = useLocation();
  const { hayNotas } = useNotasConfig();

  useEffect(() => {
    async function load() {
      const { data } = await supabase
        .from("temporadas")
        .select("*")
        .eq("activa", true)
        .single();
      setTemporadaActiva(data);
    }
    load();
  }, []);

  const enlaces = [
    { to: "/", label: "Estadísticas", end: true },
    { to: "/comparador", label: "Comparador" },
    { to: "/equipo", label: "Equipo" },
    { to: "/quintetos", label: "Quintetos" },
    { to: "/calendario", label: "Calendario" },
    ...(hayNotas ? [{ to: "/notas", label: "Notas" }] : []),
  ];

  return (
    <div className="pub-layout">
      <nav className={`sticky top-0 z-50 flex flex-wrap items-center justify-between gap-x-4 gap-y-2 border-b border-gris-800 bg-negro/90 px-4 py-2.5 backdrop-blur-xl sm:px-8 ${logoUrl ? "lg:h-[76px]" : "lg:h-16"} lg:flex-nowrap lg:py-0`}>
        <Link to="/" className="flex shrink-0 items-center gap-3 no-underline">
          <LogoMarca personalizado={!!logoUrl} src={logoUrl || logoPorDefecto} className="h-8 sm:h-9" alturaPersonalizada={60} />
          <h1 className="m-0 font-display text-[15px] font-bold text-blanco sm:text-lg">
            Unicaja <span className="text-verde">Avanzado</span>
          </h1>
        </Link>

        <div className="order-3 flex w-full justify-between gap-0.5 sm:justify-center sm:gap-1 lg:order-none lg:w-auto">
          {enlaces.map((l) => (
            <NavLink
              key={l.to}
              to={l.to}
              end={l.end}
              className={({ isActive }) =>
                `rounded-lg px-1.5 py-1.5 text-[11.5px] font-medium no-underline transition-colors min-[420px]:px-2.5 min-[420px]:text-[13px] sm:px-3.5 sm:text-sm ${
                  isActive
                    ? "bg-verde/15 text-verde"
                    : "text-gris-400 hover:bg-gris-800 hover:text-blanco"
                }`
              }
            >
              {l.label}
            </NavLink>
          ))}
        </div>

        <Link
          to="/sobre-mi"
          className="inline-flex shrink-0 items-center gap-1.5 whitespace-nowrap rounded-full border border-gris-700 px-2.5 py-1 text-[11px] text-gris-500 no-underline transition-colors hover:border-verde hover:text-verde sm:text-xs"
        >
          <span className="text-[10px]">🏀</span>
          <span>Creador del proyecto</span>
        </Link>
      </nav>
      {navidad && <AdornoNavidad />}
      <main className="pub-main" style={{ position: "relative" }}>
        {navidad && !pathname.startsWith("/partido/") && <ArbolNavidad key={pathname} texto={textoNavidad} estrella={estrellaNavidad} />}
        <Outlet />
      </main>
      <footer className="flex flex-wrap items-center justify-center gap-1.5 border-t border-gris-800 px-4 py-5 text-center text-xs text-gris-500 sm:px-8">
        {/* ── PELOTA IZQUIERDA ── */}
        <div className="footer-ball-track" style={{ width: 22, height: 40, flexShrink: 0, marginTop: 8, marginRight: 8 }}>
          <div className="footer-bouncing-ball">
            <svg width="18" height="18" viewBox="0 0 24 24" fill="none">
              <circle cx="12" cy="12" r="11" fill="#E8772E" stroke="#1a1a1a" strokeWidth="0.5" />
              <path d="M12 1v22M1 12h22M4 4c3 3 3 13 0 16M20 4c-3 3-3 13 0 16" stroke="#1a1a1a" strokeWidth="1.1" fill="none" />
            </svg>
            <div className="footer-ball-shadow" />
          </div>
        </div>

        <span>
          Unicaja Avanzado
          {temporadaActiva ? ` · Temporada ${temporadaActiva.nombre}` : ""} ·{" "}
          <Link
            to="/sobre-mi"
            style={{ color: "var(--verde)", textDecoration: "none" }}
            onMouseEnter={e => e.currentTarget.style.textDecoration = 'underline'}
            onMouseLeave={e => e.currentTarget.style.textDecoration = 'none'}
          >
            Desarrollado por David Jiménez
          </Link>
          {" · "}
          <a
            href="https://x.com/UnicajaAvanzado"
            target="_blank"
            rel="noopener noreferrer"
            style={{ color: "var(--gris-400)", textDecoration: "none", display: "inline-flex", alignItems: "center", gap: 4 }}
            onMouseEnter={e => { e.currentTarget.style.color = 'var(--verde)'; e.currentTarget.style.textDecoration = 'underline' }}
            onMouseLeave={e => { e.currentTarget.style.color = 'var(--gris-400)'; e.currentTarget.style.textDecoration = 'none' }}
          >
            <svg width="12" height="12" viewBox="0 0 24 24" fill="currentColor" style={{ flexShrink: 0 }}>
              <path d="M18.24 2h3.3l-7.2 8.23L23 22h-6.63l-5.2-6.8L5.2 22H1.9l7.7-8.8L1 2h6.8l4.7 6.2L18.24 2Zm-1.16 18h1.83L7 3.9H5.05L17.08 20Z" />
            </svg>
            @UnicajaAvanzado
          </a>
        </span>

        {/* ── PELOTA DERECHA ── */}
        <div className="footer-ball-track" style={{ width: 22, height: 40, flexShrink: 0, marginTop: 8, marginLeft: 6 }}>
          <div className="footer-bouncing-ball">
            <svg width="18" height="18" viewBox="0 0 24 24" fill="none">
              <circle cx="12" cy="12" r="11" fill="#E8772E" stroke="#1a1a1a" strokeWidth="0.5" />
              <path d="M12 1v22M1 12h22M4 4c3 3 3 13 0 16M20 4c-3 3-3 13 0 16" stroke="#1a1a1a" strokeWidth="1.1" fill="none" />
            </svg>
            <div className="footer-ball-shadow" />
          </div>
        </div>

        <style>{`
          .footer-ball-track { container-type: inline-size; }
          .footer-bouncing-ball { position: relative; width: 18px; }
          .footer-bouncing-ball svg {
            animation: footerBounceY 0.8s cubic-bezier(.5,0,.8,.5) infinite alternate;
            display: block;
          }
          .footer-ball-shadow {
            position: absolute;
            bottom: -4px; left: 0;
            width: 18px; height: 3px;
            border-radius: 50%;
            background: rgba(0,0,0,0.4);
            animation: footerShadowPulse 0.8s cubic-bezier(.5,0,.8,.5) infinite alternate;
          }
          @keyframes footerBounceY {
            0%   { transform: translateY(0); }
            100% { transform: translateY(-20px); }
          }
          @keyframes footerShadowPulse {
            0%   { opacity: 0.4; transform: scale(1); }
            100% { opacity: 0.12; transform: scale(0.55); }
          }
          @media (max-width: 768px) {
            .footer-ball-track { display: none; }
          }
        `}</style>
      </footer>
    </div>
  );
}
