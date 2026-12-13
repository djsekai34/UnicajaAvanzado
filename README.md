
<div align="center">

<!-- Sube tu logo a /public o /src/assets y cambia la ruta -->
<img src="./src/assets/Unicaja.png" alt="Unicaja Avanzado" height="140" />

# 🏀 Unicaja Avanzado

### Estadísticas avanzadas de baloncesto, hechas por y para la afición

Una web para ver al equipo con otros ojos: más allá de puntos y rebotes.
Rankings, comparador de jugadores, quintetos, calendario, análisis de cada partido… y un panel de administración para meter los datos jornada a jornada.

<br />

![React](https://img.shields.io/badge/React-18-61DAFB?style=for-the-badge&logo=react&logoColor=black)
![Vite](https://img.shields.io/badge/Vite-8-646CFF?style=for-the-badge&logo=vite&logoColor=white)
![Tailwind](https://img.shields.io/badge/Tailwind-v4-06B6D4?style=for-the-badge&logo=tailwindcss&logoColor=white)
![Supabase](https://img.shields.io/badge/Supabase-3ECF8E?style=for-the-badge&logo=supabase&logoColor=white)
![Recharts](https://img.shields.io/badge/Recharts-22B5BF?style=for-the-badge)

[**🌐 Ver la web**](https://unicajaavanzado.vercel.app) · [**🐛 Reportar un error**](https://github.com/djsekai34/UnicajaAvanzado/issues) · [**💡 Proponer una mejora**](https://github.com/djsekai34/UnicajaAvanzado/issues)

</div>

---

## ✨ ¿Qué es esto?

**Unicaja Avanzado** es una plataforma de estadísticas avanzadas de baloncesto. Cada partido se carga a mano desde un panel de administración y la web calcula por su cuenta decenas de métricas que normalmente solo se ven en las grandes ligas: eficiencia de tiro, uso, ratings ofensivo y defensivo, *win shares*, y más.

Todo pensado para que cualquier aficionado, aunque no sea un fanático de los números, entienda **quién rinde de verdad** y **por qué se gana o se pierde**.

> 📸 **Pro tip:** casi todas las pantallas tienen botón de **descargar imagen** para compartir las estadísticas en redes sociales, con el mismo diseño en móvil, tablet y PC.

---

## 🖼️ Capturas

<!-- Sustituye estas rutas por tus capturas (carpeta /docs, por ejemplo) -->

| Estadísticas | Comparador |
| :---: | :---: |
| ![Estadísticas](./docs/estadisticas.png) | ![Comparador](./docs/comparador.png) |

| Quintetos | Jugador |
| :---: | :---: |
| ![Quintetos](./docs/quintetos.png) | ![Jugador](./docs/jugador.png) |

---

## 🚀 Funcionalidades

### 🌍 Parte pública

| Sección | Qué encuentras |
| --- | --- |
| 📊 **Estadísticas** | Tablas básicas y avanzadas de toda la plantilla, líderes de la temporada y filtros por temporada, competición, mes, rango de fechas y **posición**. |
| ⚔️ **Comparador** | Pon a varios jugadores cara a cara y mira quién destaca en cada métrica (⭐ para el mejor, teniendo en cuenta las que son “menos es mejor”). |
| 🧩 **Quintetos** | Pizarra sobre una pista de parquet con los **cincos iniciales reales** y el **quinteto ideal** por categoría (valoración, eficiencia, anotación, minutos, defensa), con explicación y comparación con el mejor cinco real. |
| 🛡️ **Equipo** | Producción y tiro del conjunto, balance local/visitante, rankings por categoría y minutos totales. |
| 📅 **Calendario** | Resumen de la temporada, próximo partido, racha de resultados y calendario mensual con colores por local, visitante y competición. |
| 🎯 **Detalle de partido** | Marcador, “claves del partido” y estadísticas de cada jugador en ese partido. |
| 👤 **Jugador** | Ficha completa: medias, tiros, local vs visitante, partidos no jugados y métricas avanzadas agrupadas. |
| 🙋 **Sobre mí** | El porqué del proyecto. |

### 🔐 Panel de administración

- **Temporadas, jugadores y partidos**: alta, edición y borrado.
- **Meter estadísticas** de cada partido jugador a jugador, junto al **marcador del rival**.
- **Importar calendario** desde un archivo `.ics`.
- **Escudos** de los equipos rivales.
- **Icono de la página**: sube tu propio logo (se adapta solo al fondo oscuro) y activa o desactiva los **adornos navideños** 🎄.

---

## 🧠 Métricas avanzadas

La web calcula, a partir de las estadísticas de cada partido:

| Familia | Métricas |
| --- | --- |
| **Eficiencia de tiro** | TS%, eFG% |
| **Participación** | USG%, AST%, REB% (ofensivo y defensivo), TOV%, AST/TO |
| **Ratings** | ORTG, DRTG, Net Rating |
| **Impacto global** | PER, BPM, EPM, RAPTOR, LEBRON |
| **Win Shares** | WS, OWS, DWS, WS/40 |
| **Otras** | PF/40 y más |

> ℹ️ Algunas son aproximaciones (por ejemplo, las que dependen de datos del rival que no se registran). Se muestran con fines orientativos y de afición.

---

## 🛠️ Stack

- **[React 18](https://react.dev/)** + **[Vite](https://vitejs.dev/)**: interfaz y *bundler*.
- **[React Router](https://reactrouter.com/)**: navegación.
- **[Tailwind CSS v4](https://tailwindcss.com/)** junto con CSS propio (migración gradual).
- **[Supabase](https://supabase.com/)**: base de datos y autenticación del panel admin.
- **[Recharts](https://recharts.org/)**: gráficas.
- **[html2canvas](https://html2canvas.hertzen.com/)**: descarga de estadísticas como imagen.
- **[react-hot-toast](https://react-hot-toast.com/)**: avisos en el panel.

---

## ⚙️ Puesta en marcha

### 1. Clona el repositorio

```bash
git clone https://github.com/djsekai34/UnicajaAvanzado.git
cd UnicajaAvanzado
```

### 2. Instala las dependencias

```bash
npm install
```

### 3. Configura Supabase

Crea un archivo `.env` en la raíz del proyecto:

```env
VITE_SUPABASE_URL=https://TU-PROYECTO.supabase.co
VITE_SUPABASE_ANON_KEY=tu_clave_anon
```

> 🔒 Usa siempre la clave **anon** (pública). Nunca subas claves de servicio al repositorio.

### 4. Arranca en local

```bash
npm run dev
```

La web estará en `https://unicajaavanzado.vercel.app`.

### 5. Genera la versión de producción

```bash
npm run build
npm run preview
```

---

## 🗂️ Estructura del proyecto

```
src/
├── assets/            # Logo y trofeos
├── components/
│   ├── AdminLayout.jsx
│   └── public/        # Layout público, filtros, captura de imagen, adornos…
├── hooks/             # usePublicData, useLogoConfig, useNavidad
├── lib/               # Supabase, cálculo de métricas avanzadas, parsers de calendario
├── pages/
│   ├── public/        # Estadísticas, Comparador, Equipo, Calendario, Jugador, Quintetos…
│   └── admin/         # Temporadas, Jugadores, Partidos, Stats, Escudos, Icono…
├── App.jsx            # Rutas
└── main.jsx
```

---

## 🧭 Ideas para el futuro

- [ ] Marcador del rival en más gráficas (puntos a favor y en contra, partidos ajustados).
- [ ] Estadísticas del rival para calcular ratings de equipo más precisos.
- [ ] Gráfica de la evolución de cada jugador a lo largo de la temporada.
- [ ] Más competiciones y temporadas anteriores.

¿Tienes otra idea? ¡Abre un [issue](https://github.com/djsekai34/UnicajaAvanzado/issues)!

---

## ⚠️ Aviso

Este es un proyecto de aficionado, hecho sin ánimo de lucro. **No está afiliado, patrocinado ni respaldado** por el club, la ACB ni ninguna otra competición. Los nombres, escudos y marcas pertenecen a sus respectivos dueños.

---

<div align="center">

Hecho con 🧡 y muchas horas de baloncesto por **[David](https://github.com/djsekai34)**

Si te gusta el proyecto, ¡dale una ⭐ al repositorio!

</div>
