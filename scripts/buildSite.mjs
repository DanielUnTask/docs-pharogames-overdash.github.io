// Builds the documentation site (GitHub Pages) into `_site/`.
// Usage: node scripts/buildSite.mjs [--source <game project dir>]        (pnpm site)
//
// Reads, without running the game:
//   - src/**/*.luau and out/**/*.luau  -> API data (Moonwave-style doc comments: @class, @param, @return, @example, @private)
//   - README.md "Changelog" section    -> changelog data (grouped by day)
//   - docs/*.md                        -> guides (rendered in the browser)
// and copies the static front end from docs/site/. Needs only Node 18+, no packages.
import { execSync } from "node:child_process"
import fs from "node:fs"
import path from "node:path"
import { fileURLToPath } from "node:url"

// ROOT = the game project whose source is documented (default: ShooterGame next to this repo, or --source <dir> / DOCS_SOURCE).
// APP = this repo (front end in site/, output in _site/).
const APP = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..")
const argSource = process.argv.includes("--source") ? process.argv[process.argv.indexOf("--source") + 1] : undefined
const ROOT = path.resolve(argSource ?? process.env.DOCS_SOURCE ?? path.join(APP, "..", "..", "Roblox-Luau", "Working", "ShooterGame"))
// The built site is written to the repo root (index.html, data/, guides/) so GitHub Pages "Deploy from a branch" serves it.
const OUT = APP
const rel = (...p) => path.join(ROOT, ...p)
if (!fs.existsSync(rel("src"))) throw new Error(`No game source at ${ROOT}: pass --source <dir> or set DOCS_SOURCE`)
const posix = (p) => p.split(path.sep).join("/")

/// ---------------------------------------------------------------------------------------------
/// helpers

function walk(dir, out = []) {
	if (!fs.existsSync(dir)) return out
	for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
		const full = path.join(dir, entry.name)
		if (entry.isDirectory()) walk(full, out)
		else if (entry.name.endsWith(".luau")) out.push(full)
	}
	return out
}

function dedent(text) {
	const lines = text.replace(/\r/g, "").split("\n")
	while (lines.length && !lines[0].trim()) lines.shift()
	while (lines.length && !lines[lines.length - 1].trim()) lines.pop()
	const indent = Math.min(...lines.filter((l) => l.trim()).map((l) => l.match(/^\s*/)[0].length), Infinity)
	return lines.map((l) => l.slice(Number.isFinite(indent) ? indent : 0)).join("\n")
}

/** Index just after the parenthesis that closes the one at `open`. */
function closeParen(text, open) {
	let depth = 0
	for (let i = open; i < text.length; i++) {
		if (text[i] === "(") depth++
		else if (text[i] === ")" && --depth === 0) return i + 1
	}
	return -1
}

const clean = (s) => s.replace(/\s+/g, " ").trim()
const PRIMITIVES = new Set(["string", "number", "boolean", "nil", "any", "unknown", "never", "buffer", "thread", "vector", "function", "table"])

/// ---------------------------------------------------------------------------------------------
/// doc comments

/** Splits a Moonwave block into description, tags and example. */
function parseDoc(block) {
	const lines = dedent(block).split("\n")
	const description = []
	const doc = { description: "", params: [], returns: [], example: "", private: false, yields: false, tags: {} }
	let current = null // { tag, lines }
	const blocks = []
	for (const line of lines) {
		const tag = line.match(/^@(\w+)\s*(.*)$/)
		if (tag) {
			current = { tag: tag[1], lines: [tag[2]] }
			blocks.push(current)
		} else if (current) current.lines.push(line)
		else description.push(line)
	}
	doc.description = description.join("\n").trim()
	for (const b of blocks) {
		const body = b.lines.join("\n").trim()
		if (b.tag === "param") {
			const [head, ...rest] = body.split(/\s+--\s+/)
			const m = head.match(/^(\S+)\s*(.*)$/s)
			if (m) doc.params.push({ name: m[1], type: clean(m[2]), desc: clean(rest.join(" -- ")) })
		} else if (b.tag === "return") {
			const [head, ...rest] = body.split(/\s+--\s+/)
			// `@return ids { number }`: a leading lowercase word that is not a Luau primitive is the value's name
			const named = clean(head).match(/^([a-z]\w*)\s+(.+)$/)
			const type = named && !PRIMITIVES.has(named[1]) ? named[2] : clean(head)
			doc.returns.push({ type, name: named && !PRIMITIVES.has(named[1]) ? named[1] : "", desc: clean(rest.join(" -- ")) })
		} else if (b.tag === "example") doc.example = body.replace(/^```\w*\n?|\n?```$/g, "").trim()
		else if (b.tag === "private") doc.private = true
		else if (b.tag === "yields") doc.yields = true
		else doc.tags[b.tag] = body
	}
	return doc
}

/** First `@class` block of a file. */
function readClass(source) {
	for (const m of source.matchAll(/--\[=\[([\s\S]*?)\]=\]/g)) {
		if (/@class\s+\w+/.test(m[1])) {
			const name = m[1].match(/@class\s+(\w+)/)[1]
			const doc = parseDoc(m[1].replace(/@class\s+\w+/, ""))
			return { name, doc }
		}
	}
	return null
}

/** The doc comment (block or `---` lines) that ends right before `index`, if any. */
function docBefore(source, index) {
	const before = source.slice(0, index)
	const trimmed = before.replace(/\s+$/, "")
	if (trimmed.endsWith("]=]")) {
		const start = trimmed.lastIndexOf("--[=[")
		if (start >= 0) return parseDoc(trimmed.slice(start + 5, -3))
	}
	const lines = trimmed.split("\n")
	const found = []
	for (let i = lines.length - 1; i >= 0; i--) {
		const m = lines[i].match(/^\s*---\s?(.*)$/)
		if (!m) break
		found.unshift(m[1])
	}
	if (found.length) return parseDoc(found.join("\n"))
	return null
}

function readFunctions(source, baseName) {
	const result = []
	const re = /^(?:local\s+|const\s+)?function\s+([\w]+)([.:])([\w]+)\s*(?:<[^>]*>)?\(/gm
	for (const m of source.matchAll(re)) {
		const name = m[3]
		if (name.startsWith("_")) continue
		const open = m.index + m[0].length - 1
		const close = closeParen(source, open)
		if (close < 0) continue
		const paramsText = source.slice(open + 1, close - 1)
		const after = source.slice(close).match(/^\s*:\s*([^\n]+)/)
		const returnType = after ? clean(after[1]) : ""
		const doc = docBefore(source, m.index) ?? parseDoc("")
		if (doc.private) continue
		result.push(buildFunction(m[1], m[2], name, paramsText, returnType, doc))
	}
	// single-function modules: `const function foo(...)` + `return foo`
	if (!result.length) {
		const returned = source.match(/\nreturn\s+(\w+)\s*$/)
		if (returned) {
			const fm = source.match(new RegExp(`^(?:local|const)\\s+function\\s+${returned[1]}\\s*(?:<[^>]*>)?\\(`, "m"))
			if (fm) {
				const open = fm.index + fm[0].length - 1
				const close = closeParen(source, open)
				const after = source.slice(close).match(/^\s*:\s*([^\n]+)/)
				const doc = docBefore(source, fm.index) ?? parseDoc("")
				if (!doc.private)
					result.push(buildFunction(baseName, "", "", source.slice(open + 1, close - 1), after ? clean(after[1]) : "", doc))
			}
		}
	}
	return result
}

function splitParams(text) {
	const parts = []
	let depth = 0
	let cur = ""
	for (const ch of text) {
		if ("({[<".includes(ch)) depth++
		else if (")}]>".includes(ch)) depth--
		if (ch === "," && depth === 0) {
			parts.push(cur)
			cur = ""
		} else cur += ch
	}
	if (cur.trim()) parts.push(cur)
	return parts.map((p) => clean(p)).filter(Boolean)
}

function buildFunction(owner, sep, name, paramsText, returnType, doc) {
	let params = splitParams(paramsText).map((p) => {
		const m = p.match(/^([\w.]+\??)\s*:\s*(.*)$/)
		return m ? { name: m[1], type: m[2] } : { name: p, type: "" }
	})
	const isMethod = sep === ":" || params[0]?.name === "self"
	if (params[0]?.name === "self") params = params.slice(1)
	// documented types / descriptions win over the signature when present
	const documented = new Map(doc.params.map((p) => [p.name.replace(/\?$/, ""), p]))
	params = params.map((p) => {
		const d = documented.get(p.name.replace(/\?$/, ""))
		return { name: p.name, type: p.type || d?.type || "", desc: d?.desc || "" }
	})
	const returns = doc.returns.length ? doc.returns : returnType ? [{ type: returnType, desc: "" }] : []
	if (!doc.returns.length && returnType) returns[0] = { type: returnType, desc: "" }
	return {
		name: name || owner,
		owner,
		method: isMethod,
		params,
		returns,
		description: doc.description,
		example: doc.example,
		yields: doc.yields,
	}
}

/// ---------------------------------------------------------------------------------------------
/// types

function readTypes(source) {
	const out = []
	const lines = source.replace(/\r/g, "").split("\n")
	for (let i = 0; i < lines.length; i++) {
		const m = lines[i].match(/^export type\s+(\w+)(<[^=]*>)?\s*=/)
		if (!m) continue
		// definition: until brackets balance and the line does not continue
		let depth = 0
		const body = []
		let j = i
		for (; j < lines.length && body.length < 60; j++) {
			const line = lines[j]
			body.push(line)
			for (const ch of line.replace(/--.*$/, "")) {
				if ("({[".includes(ch)) depth++
				else if (")}]".includes(ch)) depth--
			}
			const code = line.replace(/--.*$/, "").trim()
			const continues = /[|&=,]$/.test(code) || (j + 1 < lines.length && /^\s*[|&]/.test(lines[j + 1]))
			if (depth <= 0 && !continues) break
		}
		// description: `---` lines right above
		const above = []
		for (let k = i - 1; k >= 0; k--) {
			const d = lines[k].match(/^\s*---\s?(.*)$/)
			if (!d) break
			above.unshift(d[1])
		}
		out.push({ name: m[1], definition: dedent(body.join("\n")), description: above.join(" ").trim() })
		i = j
	}
	return out
}

/// ---------------------------------------------------------------------------------------------
/// events

function readActions(file) {
	if (!fs.existsSync(file)) return []
	const source = fs.readFileSync(file, "utf8")
	const m = source.match(/ACTION\s*=\s*(?:table\.freeze\()?\{([\s\S]*?)\n\t\}/) ?? source.match(/EnumList\.new\([^{]*\{([\s\S]*?)\n\}\)/)
	if (!m) return []
	const actions = []
	for (const line of m[1].split("\n")) {
		const a = line.match(/^\s*(\w+)\s*=\s*(\d+),?\s*(?:--\s*(.*))?$/)
		if (a) actions.push({ name: a[1], value: Number(a[2]), desc: (a[3] ?? "").trim() })
	}
	return actions
}

function readEvents() {
	const result = []
	const networkServer = fs.readFileSync(rel("src/features/network/NetworkServer.luau"), "utf8")
	const registry = networkServer.match(/REGISTRY[^=]*=\s*\{([\s\S]*?)\n\}/)?.[1] ?? ""
	for (const kind of ["Reliable", "Unreliable", "Invoke"]) {
		const list = registry.match(new RegExp(`${kind}\\s*=\\s*\\{([\\s\\S]*?)\\}`))?.[1] ?? ""
		for (const n of list.matchAll(/"(\w+)"/g)) {
			const name = n[1]
			const base = name.replace(/Event$/, "")
			const enumFile = { Replica: "data" }[base] ?? base.toLowerCase()
			let actions = readActions(rel(`src/features/network/network_enums/${enumFile}.luau`))
			if (!actions.length) actions = readActions(rel(`src/features/${base.toLowerCase()}/Constants.luau`))
			result.push({
				id: name,
				name,
				kind: "Remote",
				side: "Both",
				description: `${kind} remote event (Warp). Server: \`NetworkServer.Event.${name}\`, client: \`NetworkClient.Event.${name}\`. ` +
					(actions.length ? "The first argument of every packet is the action." : ""),
				actions,
				usage:
					`-- server\nconst Event = NetworkServer.Event.${name}\nEvent:connect(function(player, action, ...)\n\t-- validate every argument\nend)\n\n` +
					`-- client\nNetworkClient.Event.${name}:connect(function(action, ...)\nend)`,
			})
		}
	}
	for (const side of ["Server", "Client"]) {
		const file = rel(`src/features/network/${side.toLowerCase()}/${side}Events.luau`)
		if (!fs.existsSync(file)) continue
		const source = fs.readFileSync(file, "utf8")
		const comments = [...source.matchAll(/^\s*---\s?(.*)$/gm)].map((c) => c[1]).join("\n")
		const argsOf = (name) => comments.match(new RegExp(`${name}[^\`\\n]*\`(\\([^\`]*\\))\``))?.[1] ?? ""
		const routes = source.match(/Routes\s*=[\s\S]*?\{\s*\n([\s\S]*?)\n\t\}\s*::/)?.[1] ?? ""
		for (const r of routes.matchAll(/(\w+)\s*=\s*\{\s*event\s*=\s*"(\w+)"/g)) {
			const args = argsOf(r[1])
			result.push(signal(side, r[1], args, `Fired when the \`${r[2]}\` action arrives.`))
		}
		const local = source.match(/Local\s*=\s*table\.freeze\(\{([\s\S]*?)\}\)/)?.[1] ?? ""
		for (const l of local.matchAll(/"(\w+)"/g)) result.push(signal(side, l[1], argsOf(l[1]), "Local signal: the owning service fires it."))
	}
	return result
}

function signal(side, name, args, text) {
	const call = args || "(...)"
	return {
		id: `${side}${name}`,
		name,
		kind: "Signal",
		side,
		description: `${text} \`Network${side}.EventSignal.${name}\`${args ? ` passes ${args}.` : "."}${side === "Server" && text.startsWith("Fired") ? " Arguments are unvalidated: narrow them (roblox-security skill)." : ""}`,
		actions: [],
		usage: `Network${side}.EventSignal.${name}:connect(function${call.replace(/^\(\s*\)$/, "()")}\n\t-- ...\nend)`,
	}
}

/// ---------------------------------------------------------------------------------------------
/// API assembly

const SERVICE_NAME = /(Service(Server|Client)|DataServer|DataClient|ReplicaServer|ReplicaClient|NetworkServer|NetworkClient)$/
const SERVICE_EXTRA = new Set(["CameraController", "AudioManager", "SoundManager", "VFXClient"])

function sideOf(file, name) {
	const p = posix(file)
	if (/\/server\//.test(p) || /Server$/.test(name) || /ServiceServer/.test(name)) return "Server"
	if (/\/client\//.test(p) || /Client$/.test(name) || /ServiceClient/.test(name) || /features\/(ui|vfx)\//.test(p) || /\/core\/ui\//.test(p)) return "Client"
	return "Shared"
}

function areaOf(file) {
	const p = posix(path.relative(ROOT, file))
	let m = p.match(/^src\/features\/([^/]+)\//)
	if (m) return m[1]
	m = p.match(/^src\/(core|game|dev)\//)
	if (m) return m[1]
	if (p.startsWith("out/")) return "types"
	return "misc"
}

function buildApi() {
	const categories = { services: [], events: [], objects: [], types: [], utilities: [] }
	const files = [...walk(rel("src")), ...walk(rel("out"))]
	for (const file of files) {
		const relative = posix(path.relative(ROOT, file))
		const source = fs.readFileSync(file, "utf8")
		const base = path.basename(file, ".luau")
		const isOut = relative.startsWith("out/")
		const cls = isOut ? null : readClass(source)
		const name = cls?.name ?? base.replace(/^@/, "").replace(/-ts$/, "")
		const area = areaOf(file)
		const side = isOut ? relative.split("/")[1] === "server" ? "Server" : relative.split("/")[1] === "client" ? "Client" : "Shared" : sideOf(file, name)

		const types = readTypes(source)
		if (types.length) {
			categories.types.push({
				id: `${isOut ? `${relative.split("/")[1]}-` : ""}${name}`,
				name: isOut ? `${name} (${relative.split("/")[1]})` : name,
				area,
				side,
				path: relative,
				description: "",
				types,
			})
		}
		if (isOut) continue

		const functions = readFunctions(source, name)
		if (!cls && !functions.length) continue
		const hasNew = /^function\s+\w+\.new\s*\(/m.test(source) || relative.startsWith("src/core/classes/")
		const category = SERVICE_NAME.test(name) || SERVICE_EXTRA.has(name) ? "services" : hasNew ? "objects" : "utilities"
		categories[category].push({
			id: name,
			name,
			area,
			side,
			path: relative,
			description: cls?.doc.description ?? "",
			example: cls?.doc.example ?? "",
			functions,
		})
	}
	categories.events = readEvents()
	for (const list of Object.values(categories)) list.sort((a, b) => a.name.localeCompare(b.name))
	// ids must be unique inside a category
	for (const list of Object.values(categories)) {
		const seen = new Map()
		for (const item of list) {
			const n = seen.get(item.id) ?? 0
			seen.set(item.id, n + 1)
			if (n) item.id = `${item.id}-${item.area}`
		}
	}
	return categories
}

/// ---------------------------------------------------------------------------------------------
/// changelog

function buildChangelog() {
	const readme = fs.readFileSync(rel("README.md"), "utf8").replace(/\r/g, "")
	const section = readme.split(/^## Changelog\s*$/m)[1] ?? ""
	const days = []
	let day = null
	let update = null
	for (const line of section.split("\n")) {
		const h = line.match(/^###\s+(\d{4}-\d{2}-\d{2})(?:\s*\((\d+)\))?\s*$/)
		if (h) {
			if (!day || day.date !== h[1]) {
				day = { date: h[1], updates: 0, sections: { Added: [], Changed: [], Removed: [], Fixes: [], Notes: [] } }
				days.push(day)
			}
			day.updates++
			update = h[2] ? Number(h[2]) : day.updates
			continue
		}
		if (!day || !line.startsWith("- ")) continue
		const body = line.slice(2).trim()
		const k = body.match(/^\*\*(Added|Changed|Fixed|Removed|Note):\*\*\s*(.*)$/)
		const kind = k ? { Added: "Added", Changed: "Changed", Fixed: "Fixes", Removed: "Removed", Note: "Notes" }[k[1]] : "Notes"
		day.sections[kind].push({ text: k ? k[2] : body, update })
	}
	for (const d of days) for (const key of Object.keys(d.sections)) if (!d.sections[key].length) delete d.sections[key]
	return days
}

/// ---------------------------------------------------------------------------------------------
/// guides

const GUIDE_GROUPS = {
	"Start here": ["README", "ARCHITECTURE", "tooling"],
	Systems: ["replication", "npc", "projectiles", "pickups", "analytics", "ui-kit"],
	"How to": ["adding-a-weapon"],
	"Plans and audits": ["roadmap", "asset-audit", "playtest-checklist", "animation-audit", "sound-assets", "vfx-assets", "performance-baseline"],
}

function buildGuides() {
	const dir = rel("docs")
	const guides = []
	fs.mkdirSync(path.join(OUT, "guides"), { recursive: true })
	for (const file of fs.readdirSync(dir)) {
		if (!file.endsWith(".md")) continue
		const id = file.replace(/\.md$/, "")
		const text = fs.readFileSync(path.join(dir, file), "utf8")
		const title = text.match(/^#\s+(.+)$/m)?.[1] ?? id
		const group = Object.entries(GUIDE_GROUPS).find(([, ids]) => ids.includes(id))?.[0] ?? "Other"
		guides.push({ id, title: id === "README" ? "Overview" : title, group })
		fs.copyFileSync(path.join(dir, file), path.join(OUT, "guides", file))
	}
	const order = Object.keys(GUIDE_GROUPS)
	guides.sort((a, b) => {
		const ga = order.indexOf(a.group) < 0 ? 99 : order.indexOf(a.group)
		const gb = order.indexOf(b.group) < 0 ? 99 : order.indexOf(b.group)
		const ia = (GUIDE_GROUPS[a.group] ?? []).indexOf(a.id)
		const ib = (GUIDE_GROUPS[b.group] ?? []).indexOf(b.id)
		return ga - gb || ia - ib || a.id.localeCompare(b.id)
	})
	return guides
}

/// ---------------------------------------------------------------------------------------------
/// main

function repoUrl() {
	try {
		const remote = execSync("git config --get remote.origin.url", { cwd: ROOT }).toString().trim()
		const m = remote.match(/github\.com[:/](.+?)(?:\.git)?$/)
		return m ? `https://github.com/${m[1]}` : ""
	} catch {
		return ""
	}
}

for (const generated of ["data", "guides", "index.html", "style.css", "app.js"]) fs.rmSync(path.join(OUT, generated), { recursive: true, force: true })
fs.mkdirSync(path.join(OUT, "data"), { recursive: true })
for (const file of fs.readdirSync(path.join(APP, "site"))) fs.copyFileSync(path.join(APP, "site", file), path.join(OUT, file))
fs.writeFileSync(path.join(OUT, ".nojekyll"), "")

const api = buildApi()
const changelog = buildChangelog()
const guides = buildGuides()
const meta = { repo: repoUrl(), branch: "master", built: new Date().toISOString().slice(0, 10) }
fs.writeFileSync(path.join(OUT, "data", "site.json"), JSON.stringify({ meta, api, changelog, guides }))

const count = Object.entries(api).map(([k, v]) => `${k}: ${v.length}`).join(", ")
console.log(`site built in the repo root (${count}; ${changelog.length} changelog days; ${guides.length} guides)`)
