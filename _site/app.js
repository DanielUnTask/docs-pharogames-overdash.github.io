// Front end of the docs site. Loads data/site.json (made by scripts/buildSite.mjs) and renders
// the guides, the API reference and the changelog with hash routing (works on GitHub Pages).
;(() => {
	const $ = (sel, root = document) => root.querySelector(sel)
	const $$ = (sel, root = document) => [...root.querySelectorAll(sel)]
	const esc = (s) => String(s ?? "").replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c])

	/// Categories: one icon and colour each (see style.css `.ic-*`)
	const ICONS = {
		services: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><rect x="3" y="4" width="18" height="6" rx="1.5"/><rect x="3" y="14" width="18" height="6" rx="1.5"/><path d="M7 7h.01M7 17h.01"/></svg>',
		events: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M13 2L4 14h7l-1 8 9-12h-7z"/></svg>',
		objects: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M12 3l8 4.5v9L12 21l-8-4.500v-9z"/><path d="M12 12l8-4.500M12 12v9M12 12L4 7.500"/></svg>',
		types: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M8 4C5 4 6 9 4 12c2 3 1 8 4 8M16 4c3 0 2 5 4 8-2 3-1 8-4 8"/></svg>',
		utilities: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M14.500 6.500a4 4 0 0 0 4.800 4.800L21 13l-8 8-4.500-4.500L3 11l2.700-2.700a4 4 0 0 0 4.800-4.800z"/></svg>',
	}
	const CATS = [
		{ key: "services", title: "Services", blurb: "Server and client singletons: lifecycle, public methods." },
		{ key: "events", title: "Events", blurb: "Remote events, their actions and the in-process signals." },
		{ key: "objects", title: "Objects", blurb: "Classes you create with .new(): controllers, HUD apps, helpers." },
		{ key: "types", title: "Types", blurb: "Exported Luau types of the codebase." },
		{ key: "utilities", title: "Utilities", blurb: "Pure rules, math and helper modules." },
	]
	const icon = (key, extra = "") => `<span class="cat-icon ic-${key} ${extra}">${ICONS[key]}</span>`

	let DATA
	let typeIndex = new Map() // type / class name -> route
	let searchIndex = []

	/// ------------------------------------------------------------------ markdown
	const md = (text) => (window.marked ? window.marked.parse(String(text ?? ""), { gfm: true }) : `<pre>${esc(text)}</pre>`)
	const mdInline = (text) => (window.marked ? window.marked.parseInline(String(text ?? "")) : esc(text))

	function enhance(root) {
		$$("pre", root).forEach((pre) => {
			const code = $("code", pre)
			if (code && window.hljs) {
				if (!/hljs/.test(code.className)) {
					if (!/language-/.test(code.className)) code.classList.add("language-lua")
					try { window.hljs.highlightElement(code) } catch {}
				}
			}
			if (!$(".copy", pre)) {
				const b = document.createElement("button")
				b.className = "copy"
				b.textContent = "Copy"
				b.onclick = () => {
					navigator.clipboard?.writeText(pre.innerText.replace(/Copy$/, "").trimEnd())
					b.textContent = "Copied"
					setTimeout(() => (b.textContent = "Copy"), 1200)
				}
				pre.appendChild(b)
			}
		})
		// link rewriting for guides written for GitHub
		$$("a[href]", root).forEach((a) => {
			const href = a.getAttribute("href")
			if (!href || /^(https?:|mailto:|#)/.test(href)) return
			const clean = href.replace(/^\.\//, "")
			if (/^reference\//.test(clean)) a.setAttribute("href", "#/api")
			else if (/\.md(#.*)?$/.test(clean)) a.setAttribute("href", `#/guides/${clean.replace(/\.md.*$/, "").split("/").pop()}`)
			else if (DATA.meta.repo) {
				a.setAttribute("href", `${DATA.meta.repo}/blob/${DATA.meta.branch}/${clean.replace(/^(\.\.\/)+/, "")}`)
				a.target = "_blank"
				a.rel = "noopener"
			}
		})
	}

	/// ------------------------------------------------------------------ routing
	const route = () => {
		const parts = location.hash.replace(/^#\/?/, "").split("/").filter(Boolean).map(decodeURIComponent)
		return { section: parts[0] ?? "home", a: parts[1], b: parts[2], c: parts[3] }
	}

	function setTab(section) {
		$$("#tabs a").forEach((a) => a.classList.toggle("on", a.dataset.tab === section))
	}

	async function render() {
		const r = route()
		const main = $("#main")
		document.body.classList.remove("nav-open")
		setTab(r.section)
		$("#toc").innerHTML = ""
		if (r.section === "api") renderApi(r)
		else if (r.section === "guides") await renderGuide(r)
		else if (r.section === "changelog") renderChangelog()
		else renderHome()
		enhance(main)
		$("#side a.item.on")?.scrollIntoView({ block: "center" })
		if (r.section !== "api" || !r.c) window.scrollTo(0, 0)
		else scrollToAnchor(r.c)
	}

	function scrollToAnchor(id) {
		requestAnimationFrame(() => {
			const el = document.getElementById(`fn-${id}`)
			if (el) el.scrollIntoView({ block: "start" })
		})
	}

	/// ------------------------------------------------------------------ sidebar
	function sideApi(current) {
		const q = ($("#side-filter")?.value ?? "").toLowerCase()
		let html = `<input class="side-filter" id="side-filter" placeholder="Filter…" value="${esc(q)}" autocomplete="off">`
		for (const cat of CATS) {
			const items = DATA.api[cat.key].filter((i) => !q || i.name.toLowerCase().includes(q))
			if (!items.length) continue
			const open = q || current?.a === cat.key
			html += `<details class="cat cat-${cat.key}" ${open ? "open" : ""}><summary>${icon(cat.key)}<span>${cat.title}</span><span class="count">${items.length}</span>
				<svg class="chev" viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><path d="M9 6l6 6-6 6"/></svg></summary><div class="cat-items">`
			let lastGroup = null
			const groupOf = (i) => (cat.key === "events" ? i.kind === "Remote" ? "Remote events" : `${i.side} signals` : i.area)
			for (const i of items.slice().sort((a, b) => groupOf(a).localeCompare(groupOf(b)) || a.name.localeCompare(b.name))) {
				const g = groupOf(i)
				if (g !== lastGroup) {
					html += `<div class="area">${esc(g)}</div>`
					lastGroup = g
				}
				const on = current?.a === cat.key && current?.b === i.id
				html += `<a class="item ${on ? "on" : ""}" href="#/api/${cat.key}/${encodeURIComponent(i.id)}">${esc(i.name)}</a>`
			}
			html += `</div></details>`
		}
		return html
	}

	function bindFilter(current) {
		const input = $("#side-filter")
		if (!input) return
		input.oninput = () => {
			const pos = input.selectionStart
			$("#side").innerHTML = sideApi(current)
			const again = $("#side-filter")
			again.focus()
			again.setSelectionRange(pos, pos)
			bindFilter(current)
		}
	}

	function sideGuides(current) {
		let html = ""
		let group = null
		for (const g of DATA.guides) {
			if (g.group !== group) {
				group = g.group
				html += `<div class="grp-title">${esc(group)}</div>`
			}
			html += `<a class="item ${current?.a === g.id ? "on" : ""}" href="#/guides/${g.id}">${esc(g.title)}</a>`
		}
		return html
	}

	function sideChangelog() {
		return `<div class="grp-title">Days</div>` + DATA.changelog.map((d) => `<a class="item" href="#/changelog" data-day="${d.date}">${d.date}</a>`).join("")
	}

	/// ------------------------------------------------------------------ home
	function renderHome() {
		$("#side").innerHTML = sideGuides(null)
		const total = Object.values(DATA.api).reduce((n, l) => n + l.length, 0)
		const latest = DATA.changelog[0]
		$("#main").innerHTML = `
			<h1>ShooterGame Docs</h1>
			<p class="lead muted">API reference, architecture guides and the changelog of the shooter. ${total} documented modules, rebuilt from the source on every push.</p>
			<h2>API reference</h2>
			<div class="cards">${CATS.map((c) => `<a class="card" href="#/api/${c.key}/${encodeURIComponent(DATA.api[c.key][0]?.id ?? "")}">${icon(c.key)}<b>${c.title}</b><span>${DATA.api[c.key].length} · ${c.blurb}</span></a>`).join("")}</div>
			<h2>Guides</h2>
			<div class="cards">
				<a class="card" href="#/guides/ARCHITECTURE"><b>Architecture</b><span>Boot sequence, services, networking, file layout.</span></a>
				<a class="card" href="#/guides/tooling"><b>Tooling</b><span>Rokit, OctaTree, Selene, Lune, scripts.</span></a>
				<a class="card" href="#/guides/adding-a-weapon"><b>Adding a weapon</b><span>Studio assets, registries, data, loadout.</span></a>
				<a class="card" href="#/guides/roadmap"><b>Roadmap</b><span>Phases, status and what is next.</span></a>
			</div>
			<h2>Latest changes</h2>
			<p class="muted">${latest.date} · ${latest.updates} update${latest.updates > 1 ? "s" : ""}. <a href="#/changelog">Open the changelog</a></p>`
	}

	/// ------------------------------------------------------------------ guides
	async function renderGuide(r) {
		const id = r.a ?? "README"
		$("#side").innerHTML = sideGuides({ a: id })
		try {
			const res = await fetch(`guides/${id}.md`)
			if (!res.ok) throw new Error(res.status)
			const text = await res.text()
			$("#main").innerHTML = `<div class="md">${md(text)}</div>`
			buildToc()
		} catch {
			$("#main").innerHTML = `<h1>Not found</h1><p class="muted">There is no guide called <code>${esc(id)}</code>.</p>`
		}
	}

	function buildToc() {
		const heads = $$("#main h2")
		if (heads.length < 2) return
		heads.forEach((h, i) => (h.id = h.id || `h-${i}`))
		$("#toc").innerHTML = `<h4>On this page</h4>` + heads.map((h) => `<a href="#" data-h="${h.id}">${esc(h.textContent)}</a>`).join("")
		$$("#toc a").forEach((a) => (a.onclick = (e) => { e.preventDefault(); document.getElementById(a.dataset.h).scrollIntoView() }))
	}

	/// ------------------------------------------------------------------ changelog
	function renderChangelog() {
		$("#side").innerHTML = sideChangelog()
		const order = ["Added", "Changed", "Removed", "Fixes", "Notes"]
		const days = DATA.changelog
		$("#main").innerHTML = `
			<h1>Changelog</h1>
			<p class="lead muted">Newest first. The latest day is open; older days are collapsed. Several updates on the same day share one card, and bug fixes are grouped under <b>Fixes</b>.</p>
			${days.map((d, idx) => {
				const counts = order.filter((k) => d.sections[k]).map((k) => `<span class="chip">${d.sections[k].length} ${k.toLowerCase()}</span>`).join("")
				const sections = order.filter((k) => d.sections[k]).map((k) => `
					<div class="cl-sec ${k.toLowerCase()}"><h4>${k}</h4><ul>${d.sections[k].map((it) => `<li>${d.updates > 1 ? `<span class="n">#${it.update}</span>` : ""}${mdInline(it.text)}</li>`).join("")}</ul></div>`).join("")
				return `<details class="cl-day" id="day-${d.date}" ${idx === 0 ? "open" : ""}>
					<summary>${d.date}${idx === 0 ? ' <span class="chip latest">Latest</span>' : ""}
						<span class="chips">${d.updates > 1 ? `<span class="chip">${d.updates} updates</span>` : ""}${counts}</span>
						<svg class="chev" viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><path d="M9 6l6 6-6 6"/></svg></summary>
					<div class="cl-body">${sections}</div></details>`
			}).join("")}`
		$$("#side a[data-day]").forEach((a) => (a.onclick = (e) => {
			e.preventDefault()
			const el = document.getElementById(`day-${a.dataset.day}`)
			el.open = true
			el.scrollIntoView()
		}))
	}

	/// ------------------------------------------------------------------ API
	function linkTypes(text) {
		return esc(text).replace(/[A-Za-z_][\w]*/g, (w) => {
			const target = typeIndex.get(w)
			return target ? `<a href="${target}">${w}</a>` : w
		})
	}

	function sigHtml(fn, ownerSep) {
		const params = fn.params.map((p) => `${esc(p.name)}${p.type ? `<span class="ptype">: ${linkTypes(p.type)}</span>` : ""}`).join(", ")
		const rets = fn.returns.length ? ` <span class="ret">→ ${fn.returns.map((r) => linkTypes(r.type)).join(", ")}</span>` : ""
		return `<span class="fname">${esc(fn.name || fn.owner)}</span>(${params})${rets}`
	}

	function sourceLink(item) {
		return DATA.meta.repo ? `<a class="src-link" href="${DATA.meta.repo}/blob/${DATA.meta.branch}/${item.path}" target="_blank" rel="noopener">${esc(item.path)}</a>` : `<span class="src-link">${esc(item.path)}</span>`
	}

	function badges(item, extra = []) {
		const side = item.side ? `<span class="badge ${item.side.toLowerCase()}">${esc(item.side)}</span>` : ""
		return `<div class="badges">${side}${item.area ? `<span class="badge">${esc(item.area)}</span>` : ""}${extra.map((e) => `<span class="badge">${esc(e)}</span>`).join("")}</div>`
	}

	function renderApi(r) {
		const current = { a: r.a, b: r.b }
		$("#side").innerHTML = sideApi(current)
		bindFilter(current)
		const cat = CATS.find((c) => c.key === r.a)
		if (!cat) {
			$("#main").innerHTML = `<h1>API reference</h1><div class="cards">${CATS.map((c) => `<a class="card" href="#/api/${c.key}/${encodeURIComponent(DATA.api[c.key][0]?.id ?? "")}">${icon(c.key)}<b>${c.title}</b><span>${DATA.api[c.key].length} · ${c.blurb}</span></a>`).join("")}</div>`
			return
		}
		const item = DATA.api[cat.key].find((i) => i.id === r.b) ?? DATA.api[cat.key][0]
		if (!item) {
			$("#main").innerHTML = `<h1>${cat.title}</h1><p class="muted">Nothing here yet.</p>`
			return
		}
		const head = `<div class="page-head">${icon(cat.key)}<div><div class="muted" style="font-size:12px;font-weight:700;letter-spacing:.08em;text-transform:uppercase">${cat.title.replace(/s$/, "")}</div><h1>${esc(item.name)}</h1></div></div>`
		let body = ""
		if (cat.key === "events") body = eventBody(item)
		else if (cat.key === "types") body = typesBody(item)
		else body = moduleBody(item)
		$("#main").innerHTML = head + body
		const heads = $$("#main .fn")
		if (heads.length > 1) {
			$("#toc").innerHTML = `<h4>Functions</h4>` + heads.map((h) => `<a href="#/api/${cat.key}/${encodeURIComponent(item.id)}/${encodeURIComponent(h.dataset.name)}">${esc(h.dataset.name)}</a>`).join("")
		}
	}

	function moduleBody(item) {
		const fns = item.functions ?? []
		let html = badges(item, [`${fns.length} function${fns.length === 1 ? "" : "s"}`])
		if (item.description) html += `<div class="md lead">${md(item.description)}</div>`
		else html += `<p class="muted">No class description yet. Add an <code>@class</code> block at the top of the file.</p>`
		if (item.example) html += `<div class="example-title">Example usage</div><pre class="code"><code class="language-lua">${esc(item.example)}</code></pre>`
		html += `<p>${sourceLink(item)}</p>`
		if (fns.length) {
			html += `<h2>Functions</h2>`
			html += fns.map((fn) => fnHtml(item, fn)).join("")
		}
		return html
	}

	function fnHtml(item, fn) {
		const name = fn.name || fn.owner
		const params = fn.params.filter((p) => p.desc)
		return `<section class="fn" id="fn-${esc(name)}" data-name="${esc(name)}">
			<div class="sig">${sigHtml(fn)}${fn.yields ? '<span class="tag warn">yields</span>' : ""}${fn.method ? "" : '<span class="tag">static</span>'}</div>
			${fn.description ? `<div class="md">${md(fn.description)}</div>` : ""}
			${params.length ? `<table class="params">${params.map((p) => `<tr><td class="pn">${esc(p.name)}</td><td class="pt">${linkTypes(p.type)}</td><td>${mdInline(p.desc)}</td></tr>`).join("")}</table>` : ""}
			${fn.returns.some((r) => r.desc) ? `<table class="params">${fn.returns.filter((r) => r.desc).map((r) => `<tr><td class="pn">returns${r.name ? ` ${esc(r.name)}` : ""}</td><td class="pt">${linkTypes(r.type)}</td><td>${mdInline(r.desc)}</td></tr>`).join("")}</table>` : ""}
			${fn.example ? `<pre class="code"><code class="language-lua">${esc(fn.example)}</code></pre>` : ""}
		</section>`
	}

	function eventBody(item) {
		let html = badges(item, [item.kind])
		html += `<div class="md lead">${md(item.description)}</div>`
		html += `<div class="example-title">Example usage</div><pre class="code"><code class="language-lua">${esc(item.usage)}</code></pre>`
		if (item.actions?.length) {
			html += `<h2>Actions</h2><div class="md"><table><thead><tr><th>Action</th><th>Value</th><th>Payload</th></tr></thead><tbody>${item.actions.map((a) => `<tr><td><code>${esc(a.name)}</code></td><td>${a.value}</td><td>${mdInline(a.desc)}</td></tr>`).join("")}</tbody></table></div>`
		}
		return html
	}

	function typesBody(item) {
		let html = badges(item, [`${item.types.length} type${item.types.length === 1 ? "" : "s"}`])
		html += `<p>${sourceLink(item)}</p>`
		html += item.types.map((t) => `<div class="type-block" id="fn-${esc(t.name)}"><h3>${esc(t.name)}</h3>${t.description ? `<div class="md">${md(t.description)}</div>` : ""}<pre class="code"><code class="language-lua">${esc(t.definition)}</code></pre></div>`).join("")
		return html
	}

	/// ------------------------------------------------------------------ search
	function buildIndexes() {
		// classes first, then types (types win when a name exists in both)
		for (const key of ["services", "objects", "utilities"]) for (const i of DATA.api[key]) typeIndex.set(i.name, `#/api/${key}/${encodeURIComponent(i.id)}`)
		for (const i of DATA.api.types) for (const t of i.types) typeIndex.set(t.name, `#/api/types/${encodeURIComponent(i.id)}/${encodeURIComponent(t.name)}`)
		for (const cat of CATS) {
			for (const i of DATA.api[cat.key]) {
				searchIndex.push({ label: i.name, hint: cat.title, cat: cat.key, href: `#/api/${cat.key}/${encodeURIComponent(i.id)}` })
				for (const fn of i.functions ?? []) {
					if (fn.name) searchIndex.push({ label: `${i.name}.${fn.name}`, hint: cat.title, cat: cat.key, href: `#/api/${cat.key}/${encodeURIComponent(i.id)}/${encodeURIComponent(fn.name)}` })
				}
				for (const t of i.types ?? []) searchIndex.push({ label: t.name, hint: `type · ${i.name}`, cat: "types", href: `#/api/types/${encodeURIComponent(i.id)}/${encodeURIComponent(t.name)}` })
			}
		}
		for (const g of DATA.guides) searchIndex.push({ label: g.title, hint: "Guide", cat: null, href: `#/guides/${g.id}` })
	}

	function bindSearch() {
		const box = $("#palette")
		const input = $("#palette-input")
		const list = $("#palette-results")
		let selected = 0
		let results = []
		const draw = () => {
			const q = input.value.trim().toLowerCase()
			results = !q ? searchIndex.filter((s) => s.hint !== "Guide").slice(0, 12) : searchIndex
				.map((s) => ({ s, score: s.label.toLowerCase().startsWith(q) ? 0 : s.label.toLowerCase().includes(q) ? 1 : 9 }))
				.filter((x) => x.score < 9)
				.sort((a, b) => a.score - b.score || a.s.label.length - b.s.label.length)
				.slice(0, 40).map((x) => x.s)
			selected = 0
			list.innerHTML = results.map((r, i) => `<li><a href="${r.href}" class="${i === 0 ? "sel" : ""}">${r.cat ? icon(r.cat) : ""}<span>${esc(r.label)}</span><small>${esc(r.hint)}</small></a></li>`).join("") || `<li class="muted" style="padding:14px">No results</li>`
		}
		const open = () => { box.hidden = false; input.value = ""; draw(); input.focus() }
		const close = () => { box.hidden = true }
		$("#search-open").onclick = open
		box.onclick = (e) => { if (e.target === box) close() }
		list.onclick = (e) => { if (e.target.closest("a")) close() }
		input.oninput = draw
		input.onkeydown = (e) => {
			const links = $$("a", list)
			if (e.key === "ArrowDown" || e.key === "ArrowUp") {
				e.preventDefault()
				selected = (selected + (e.key === "ArrowDown" ? 1 : -1) + links.length) % Math.max(links.length, 1)
				links.forEach((a, i) => a.classList.toggle("sel", i === selected))
				links[selected]?.scrollIntoView({ block: "nearest" })
			} else if (e.key === "Enter") { links[selected]?.click(); close() }
		}
		document.addEventListener("keydown", (e) => {
			if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "k") { e.preventDefault(); box.hidden ? open() : close() }
			else if (e.key === "Escape") close()
			else if (e.key === "/" && !/INPUT|TEXTAREA/.test(document.activeElement.tagName)) { e.preventDefault(); open() }
		})
	}

	/// ------------------------------------------------------------------ boot
	async function boot() {
		$("#theme").onclick = () => {
			const dark = document.documentElement.dataset.theme ? document.documentElement.dataset.theme === "dark" : matchMedia("(prefers-color-scheme: dark)").matches
			const next = dark ? "light" : "dark"
			document.documentElement.dataset.theme = next
			try { localStorage.setItem("docs-theme", next) } catch {}
		}
		$("#menu").onclick = () => document.body.classList.toggle("nav-open")
		$("#scrim").onclick = () => document.body.classList.remove("nav-open")
		try {
			DATA = await (await fetch("data/site.json")).json()
		} catch (e) {
			$("#main").innerHTML = `<h1>Could not load the docs data</h1><p class="muted">Run <code>pnpm site</code> and serve <code>_site/</code> over HTTP (opening the file directly blocks <code>fetch</code>).</p>`
			return
		}
		if (DATA.meta.repo) $("#repo").href = DATA.meta.repo
		else $("#repo").hidden = true
		buildIndexes()
		bindSearch()
		window.addEventListener("hashchange", render)
		render()
	}
	boot()
})()
