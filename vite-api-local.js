// Plugin de Vite: sirve en local (npm run dev) las funciones de la carpeta /api
// (las mismas que Vercel ejecuta en producción), para poder probar el panel de
// Visitas sin subir nada. Lee las claves de tu .env.
import fs from 'node:fs'
import path from 'node:path'
import { pathToFileURL } from 'node:url'
import { loadEnv } from 'vite'

export default function apiLocal() {
  return {
    name: 'api-local',
    apply: 'serve',   // solo en desarrollo; no afecta al build
    configureServer(server) {
      // Pone TODAS las variables del .env (también las que no empiezan por VITE_) en process.env
      const env = loadEnv(server.config.mode, server.config.root, '')
      Object.entries(env).forEach(([k, v]) => { if (process.env[k] === undefined) process.env[k] = v })

      server.middlewares.use(async (req, res, next) => {
        if (!req.url?.startsWith('/api/')) return next()
        const url = new URL(req.url, 'http://localhost')
        const nombre = url.pathname.replace('/api/', '').replace(/[^a-z0-9-_]/gi, '')
        const archivo = path.join(server.config.root, 'api', `${nombre}.js`)
        if (!nombre || !fs.existsSync(archivo)) { res.statusCode = 404; return res.end('No existe esa función') }

        req.query = Object.fromEntries(url.searchParams)
        res.status = c => { res.statusCode = c; return res }
        res.json = b => { res.setHeader('Content-Type', 'application/json'); res.end(JSON.stringify(b)); return res }
        try {
          // ?t= para que si editas el archivo se vuelva a cargar sin reiniciar
          const mod = await import(`${pathToFileURL(archivo).href}?t=${fs.statSync(archivo).mtimeMs}`)
          await mod.default(req, res)
        } catch (e) {
          console.error('[api-local]', e)
          if (!res.writableEnded) res.status(500).json({ error: e.message })
        }
      })
    },
  }
}
