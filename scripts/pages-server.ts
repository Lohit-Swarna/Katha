// Serves dist/ the way GitHub Pages does: under /katha/, with folder redirects and one 404.html. For tests.
import { existsSync, readFileSync, statSync } from 'node:fs'
import { createServer } from 'node:http'
import path from 'node:path'

const root = path.resolve(import.meta.dirname, '../dist')
const base = process.env.BASE_PATH ?? '/katha/'
const port = Number(process.env.PORT ?? 4173)
const types: Record<string, string> = {
  '.html': 'text/html; charset=utf-8', '.js': 'text/javascript', '.css': 'text/css', '.svg': 'image/svg+xml',
  '.woff2': 'font/woff2', '.json': 'application/json', '.mp3': 'audio/mpeg', '.webmanifest': 'application/manifest+json',
}

createServer((req, res) => {
  const { pathname, search } = new URL(req.url ?? '/', 'http://localhost')
  const send = (status: number, file: string) => {
    const body = readFileSync(file)
    const range = req.headers.range && /bytes=(\d+)-(\d*)/.exec(req.headers.range)
    if (range && status === 200) {
      const start = Number(range[1])
      const end = range[2] ? Number(range[2]) : body.length - 1
      res.writeHead(206, { 'content-type': types[path.extname(file)] ?? 'application/octet-stream', 'content-range': `bytes ${start}-${end}/${body.length}`, 'accept-ranges': 'bytes', 'content-length': end - start + 1 })
      return res.end(body.subarray(start, end + 1))
    }
    res.writeHead(status, { 'content-type': types[path.extname(file)] ?? 'application/octet-stream', 'content-length': body.length, 'accept-ranges': 'bytes' })
    res.end(req.method === 'HEAD' ? undefined : body)
  }
  if (!pathname.startsWith(base)) return res.writeHead(404).end('Outside the site')
  let file = path.join(root, decodeURIComponent(pathname.slice(base.length)))
  if (file !== root && !file.startsWith(root + path.sep)) return res.writeHead(400).end()
  if (existsSync(file) && statSync(file).isDirectory()) {
    if (!pathname.endsWith('/')) return res.writeHead(301, { location: pathname + '/' + search }).end()
    file = path.join(file, 'index.html')
  }
  if (existsSync(file)) return send(200, file)
  send(404, path.join(root, '404.html'))
}).listen(port, () => console.log(`http://localhost:${port}${base}`))
