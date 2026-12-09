// Serves the built docs site (`_site/`) locally: node scripts/serveSite.mjs [port]   (pnpm site:serve)
import fs from "node:fs"
import http from "node:http"
import path from "node:path"
import { fileURLToPath } from "node:url"

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..", "_site")
const PORT = Number(process.argv[2] ?? 4173)
const TYPES = { ".html": "text/html", ".css": "text/css", ".js": "text/javascript", ".json": "application/json", ".md": "text/markdown" }

http
	.createServer((req, res) => {
		const url = decodeURIComponent((req.url ?? "/").split("?")[0])
		const file = path.join(ROOT, url.endsWith("/") ? `${url}index.html` : url)
		if (!file.startsWith(ROOT) || !fs.existsSync(file) || fs.statSync(file).isDirectory()) {
			res.writeHead(404).end("not found")
			return
		}
		res.writeHead(200, { "content-type": `${TYPES[path.extname(file)] ?? "application/octet-stream"}; charset=utf-8` })
		fs.createReadStream(file).pipe(res)
	})
	.listen(PORT, () => console.log(`docs at http://localhost:${PORT}/`))
