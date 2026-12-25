// Notion Lense: a sidebar card with the team's priorities and open weekly actions.
// Data comes from the team's n8n feed when a connection code is set (Settings → Notion Lense),
// else from ~/.notionlense/data.json written by sync/sync.py. No Notion key here.
export const inject = ["react", "host"];

const DATA = "~/.notionlense/data.json";
const CONN_FILE = "~/.notionlense/connection.json"; // {url, key}: lets this Mac connect without pasting a code
const CONN = "notionlense.connection.v1";
const TICKS = "notionlense.ticks.v1"; // with a connection, a tick is also written to Notion
const FEED_MS = 5 * 60000;
const VIEW = "notionlense.view.v1";
const POLL_MS = 30000;
const PEOPLE = { C: "Cam", G: "Guigz", A: "Agents", CG: "Together" };
const COLUMNS = ["C", "G", "A", "CG"];
const LINK = /^https:\/\/(app\.notion\.com|www\.notion\.so|github\.com)\//;

const CSS = `
.nl{font-size:var(--text-body,14px);line-height:20px;color:var(--text-standard)}
:where(.nl button){font:inherit;color:inherit;background:none;border:0;padding:0;cursor:pointer;text-align:left}
.nl :focus-visible{outline:2px solid var(--border-focus,#5f55fa);outline-offset:1px}
.nl-bar{display:flex;gap:4px;align-items:center;margin:0 0 6px}
.nl-seg{flex:1;display:grid;grid-template-columns:1fr 1fr;background:var(--nl-well);border-radius:9px;padding:2px;font-size:13px}
.nl-seg button{padding:3px 0;border-radius:7px;color:var(--text-secondary);text-align:center}
.nl-seg [aria-selected=true]{background:var(--surface-panel);color:var(--text-standard);font-weight:500;box-shadow:0 0 0 .5px var(--border-standard)}
.nl-ib{width:28px;height:28px;border-radius:8px;display:grid;place-items:center;color:var(--text-secondary);flex:none}
.nl-ib:hover{background:var(--nl-well);color:var(--text-standard)}
.nl-ib svg,.nl-ib+svg{width:16px;height:16px}
.nl svg{fill:none;stroke:currentColor;stroke-width:1.7;stroke-linecap:round;stroke-linejoin:round;display:block}
.nl-r{display:flex;align-items:center;gap:8px;min-height:32px;padding:4px 6px;border-radius:var(--radius-row,8px);width:100%}
.nl-r:hover{background:var(--nl-well)}
.nl-n{flex:1;min-width:0;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.nl-p{width:20px;color:var(--text-secondary);font-size:12px;font-weight:500;flex:none}
.nl-w{display:flex;flex:none}
.nl-w i{font-style:normal;width:20px;height:20px;padding-top:1px;box-sizing:border-box;border-radius:50%;display:grid;place-items:center;font-size:11px;line-height:1;font-weight:500;background:var(--cobalt-4,#d9e7fb);color:var(--cobalt-11,#264975)}
.nl-w .G{background:var(--bee-4,#f1e3be);color:var(--bee-11,#584504)}
.nl-w .A{background:var(--iris-4,#dde1fe);color:var(--iris-11,#3d407a)}
.nl-w i+i{margin-left:-5px;box-shadow:0 0 0 2px var(--nl-bg)}
.nl-s{color:var(--text-secondary);font-size:12px;line-height:16px;flex:none}
.nl-cb{width:16px;height:16px;border-radius:5px;border:1.5px solid var(--border-prominent,#c9c9cf);flex:none;display:grid;place-items:center;box-sizing:border-box}
.nl-cb[aria-checked=true]{background:var(--text-standard);border-color:var(--text-standard)}
.nl-cb[aria-checked=true]:after{content:"";width:8px;height:4px;border:solid var(--surface-panel);border-width:0 0 1.7px 1.7px;transform:translateY(-1px) rotate(-45deg)}
.nl-done .nl-n,.nl-done .nl-kt{color:var(--text-tertiary);text-decoration:line-through}
.nl-more{padding:6px 6px 2px;color:var(--text-secondary);font-size:13px}
.nl-sl{display:flex;gap:8px;overflow-x:auto;scroll-snap-type:x mandatory;scrollbar-width:none;scroll-padding:0 2px}
.nl-sl::-webkit-scrollbar{display:none}
.nl-col{flex:0 0 calc(100% - 28px);scroll-snap-align:start;transition:opacity .2s}
.nl-col:not(.on){opacity:.45}
.nl-ch{display:flex;align-items:center;gap:8px;height:32px;font-weight:500}.nl-ch .nl-s{margin-left:auto;font-weight:400}
.nl-k{background:var(--surface-panel);box-shadow:0 0 0 .5px var(--border-standard);border-radius:9px;padding:8px 10px;margin-bottom:6px;line-height:18px;display:flex;gap:8px;align-items:flex-start}
.nl-k .nl-cb{width:14px;height:14px;border-radius:4px;margin-top:2px}
.nl-k .nl-cb[aria-checked=true]:after{width:7px;height:3.5px}
.nl-k>div{flex:1;min-width:0}.nl-kt{text-wrap:pretty}.nl-k .nl-s{display:block;margin-top:3px}
.nl-chip{display:inline-block;font-size:11px;line-height:16px;padding:0 6px;border-radius:6px;margin-left:6px;background:var(--nl-bg);white-space:nowrap}
.nl-chip.open{color:var(--text-success,#3c8a4a)}.nl-chip.progress{color:var(--text-warning,#b36b00)}
.nl-empty{color:var(--text-secondary);padding:6px;font-size:13px}
.nl-dots{display:flex;justify-content:center;padding-top:2px}
.nl-dots button{width:20px;height:22px;display:grid;place-items:center}
.nl-dots button:before{content:"";width:6px;height:6px;border-radius:3px;background:var(--border-prominent,#c9c9cf);transition:width .2s,background .2s}
.nl-dots [aria-current=true]:before{width:14px;background:var(--text-standard)}
.nl-foot{color:var(--text-tertiary);font-size:11px;line-height:16px;padding:4px 6px 0}
/* ponytail: tints the host frame through its data attribute; drop if Buzz renames it. */
.nl,[data-sidebar-card]:has(.nl){--nl-bg:color-mix(in srgb,var(--surface-panel) 95%,black);--nl-well:color-mix(in srgb,var(--surface-panel) 89%,black)}
[data-sidebar-card]:has(.nl){background:var(--nl-bg)}
/* Host body: no scrollbar. Tabs stick on top, dots and sync time stick at the bottom, both over a feather. */
[data-contribution-body]:has(> .nl){scrollbar-width:none}
[data-contribution-body]:has(> .nl)::-webkit-scrollbar{display:none}
.nl-bar{position:sticky;top:0;z-index:2;background:var(--nl-bg)}
.nl-bar:after{content:"";position:absolute;left:0;right:0;top:100%;height:12px;background:linear-gradient(var(--nl-bg),transparent);pointer-events:none}
.nl-bot{position:sticky;bottom:0;z-index:2;padding-top:12px;margin:-6px 0 -4px;background:linear-gradient(transparent,var(--nl-bg) 12px);display:grid;grid-template-columns:22px 1fr 22px;align-items:center;min-height:22px}
.nl-bot>.nl-dots,.nl-bot>.nl-foot{grid-area:1/2;justify-self:center;padding:0;transition:opacity .2s}
.nl-bot>.nl-foot{opacity:0;white-space:nowrap;pointer-events:none}
.nl-sy{grid-area:1/1;width:22px;height:22px;display:grid;place-items:center;color:var(--text-tertiary);opacity:0;transition:opacity .2s}
.nl-sy svg{width:13px;height:13px;fill:none;stroke:currentColor;stroke-width:2;stroke-linecap:round;stroke-linejoin:round}
.nl-bot:hover .nl-sy,.nl-sy:focus-visible{opacity:1}
.nl-bot:has(.nl-sy:hover,.nl-sy:focus-visible) .nl-dots{opacity:0}
.nl-bot:has(.nl-sy:hover,.nl-sy:focus-visible) .nl-foot{opacity:1}
.nl-sl{-webkit-mask-image:linear-gradient(90deg,transparent,#000 8px,#000 calc(100% - 8px),transparent);mask-image:linear-gradient(90deg,transparent,#000 8px,#000 calc(100% - 8px),transparent)}
@media (prefers-reduced-motion:reduce){.nl *{transition:none!important}}
`;

function load(key, fallback) {
  try { return JSON.parse(localStorage.getItem(key)) ?? fallback; } catch { return fallback; }
}
function save(key, value) {
  try { localStorage.setItem(key, JSON.stringify(value)); } catch {}
}
function ago(iso) {
  const min = Math.round((Date.now() - Date.parse(iso)) / 60000);
  if (!(min >= 0)) return "";
  if (min < 2) return "just now";
  if (min < 60) return `${min} min ago`;
  const h = Math.round(min / 60);
  return h < 48 ? `${h} h ago` : `${Math.round(h / 24)} days ago`;
}

export function apply(ctx) {
  const React = ctx.react;
  const h = React.createElement;
  const sections = ctx.reflect.get("sidebarSections");
  if (!sections?.registerCard) return; // older Buzz: no sidebar cards

  ctx.effect(() => {
    const style = document.createElement("style");
    style.dataset.plugin = "notionlense";
    style.textContent = CSS;
    document.head.append(style);
    return () => style.remove();
  });

  // Connection to the n8n feed: a pasted code wins, else the file on this Mac.
  const decode = (code) => {
    try { const c = JSON.parse(atob(code.trim().replace(/^nl1\./, "").replace(/-/g, "+").replace(/_/g, "/"))); return c.url && c.key ? c : null; } catch { return null; }
  };
  async function connection() {
    const code = localStorage.getItem(CONN);
    if (code) return decode(code);
    try { const c = JSON.parse(new TextDecoder().decode(await ctx.host.readFile(CONN_FILE))); return c.url && c.key ? c : null; } catch { return null; }
  }
  async function call(conn, path, body) {
    const r = await ctx.host.request({
      url: conn.url + path, method: body ? "POST" : "GET",
      headers: { "X-Lense-Key": conn.key, ...(body ? { "Content-Type": "application/json" } : {}) },
      body: body ? JSON.stringify(body) : undefined,
    });
    if (r.status !== 200) throw new Error(`Feed answered ${r.status}`);
    return JSON.parse(typeof r.body === "string" ? r.body : new TextDecoder().decode(r.body));
  }

  // One shared copy of the data for every card instance.
  let data = null, error = null, stamp = null, conn = null, fetchedAt = 0;
  const listeners = new Set();
  const emit = () => listeners.forEach((fn) => fn());
  async function refresh(force) {
    conn = await connection();
    if (conn) {
      if (!force && data && Date.now() - fetchedAt < FEED_MS) return;
      try { data = await call(conn, ""); fetchedAt = Date.now(); error = null; }
      catch { error = data ? null : "Could not reach the Notion feed."; }
      return emit();
    }
    try {
      const st = await ctx.host.stat?.(DATA);
      const key = st ? `${st.modified ?? st.mtime ?? ""}:${st.size ?? ""}` : Math.random();
      if (key === stamp && data) return;
      const bytes = await ctx.host.readFile(DATA);
      data = JSON.parse(new TextDecoder().decode(bytes));
      stamp = key; error = null;
    } catch (e) {
      error = /No such file/i.test(String(e?.message ?? e)) ? "No data yet. Run the sync once." : "Could not read the data file.";
    }
    emit();
  }
  ctx.effect(() => {
    refresh();
    const t = setInterval(refresh, POLL_MS);
    return () => clearInterval(t);
  });

  const icons = {
    flag: h("svg", { viewBox: "0 0 24 24", "aria-hidden": true }, h("path", { d: "M5 21V4m0 0h13l-3 4.5 3 4.5H5" })),
    board: h("svg", { viewBox: "0 0 24 24", "aria-hidden": true }, h("rect", { x: 4, y: 4, width: 4.5, height: 16, rx: 1.5 }), h("rect", { x: 10.8, y: 4, width: 4.5, height: 10, rx: 1.5 }), h("path", { d: "M19.5 5v13" })),
    sync: h("svg", { viewBox: "0 0 24 24", "aria-hidden": true }, h("path", { d: "M20 11a8 8 0 0 0-14.6-4.5L4 8m0-4v4h4M4 13a8 8 0 0 0 14.6 4.5L20 16m0 4v-4h-4" })),
    list: h("svg", { viewBox: "0 0 24 24", "aria-hidden": true }, h("path", { d: "M9 6h11M9 12h11M9 18h11M4.5 6h.01M4.5 12h.01M4.5 18h.01" })),
  };

  // Ticks: shown at once, written to Notion when connected, undone if Notion refuses.
  async function writeTick(id, checked) {
    if (!conn) return true;
    try { await call(conn, "-tick", { id, checked }); return true; } catch { return false; }
  }
  const settings = ctx.reflect.get("settingsCards");
  settings?.register?.({ id: "notionlense", title: "Notion Lense", component: Settings });
  function Settings() {
    const [code, setCode] = React.useState(() => localStorage.getItem(CONN) ?? "");
    const [note, setNote] = React.useState("");
    const saveCode = () => {
      if (code.trim() && !decode(code)) return setNote("This code doesn't look right.");
      if (code.trim()) localStorage.setItem(CONN, code.trim()); else localStorage.removeItem(CONN);
      setNote("Saved."); refresh(true);
    };
    return h("div", { style: { display: "grid", gap: 8, maxWidth: 520 } },
      h("p", null, "Paste the connection code Cam gave you. It links the sidebar card to the team's Notion weeklies, and ticks are written back to Notion."),
      h("input", { type: "password", value: code, placeholder: "nl1.…", onChange: (e) => setCode(e.target.value), "aria-label": "Connection code",
        style: { font: "inherit", padding: "6px 8px", borderRadius: 8, border: "1px solid var(--border-standard)", background: "transparent", color: "inherit" } }),
      h("div", { style: { display: "flex", gap: 8, alignItems: "center" } },
        h("button", { onClick: saveCode }, "Save"), note && h("span", { style: { color: "var(--text-secondary)" } }, note)));
  }

  const openLink = (url) => {
    if (url && LINK.test(url)) ctx.host.spawn?.("open-link", { args: [url] });
  };
  const Avatars = ({ who }) => who
    ? h("span", { className: "nl-w", "aria-label": PEOPLE[who] ?? who }, [...who].map((c) => h("i", { key: c, className: c, "aria-hidden": true }, c)))
    : h("span", { className: "nl-s" }, "No lead");

  // ponytail: Buzz's sidebar jumps to the top after a click in the card (cause is in the host, not found).
  // Put every scrolled ancestor back where it was; drop this once Buzz fixes it.
  function keepScroll(e) {
    const kept = [];
    for (let el = e.currentTarget.parentElement; el; el = el.parentElement) if (el.scrollTop) kept.push([el, el.scrollTop]);
    const put = () => kept.forEach(([el, top]) => { if (el.scrollTop === 0) el.scrollTop = top; });
    [0, 50, 150, 400].forEach((ms) => setTimeout(put, ms));
    requestAnimationFrame(() => requestAnimationFrame(put));
  }

  function Card() {
    const [, force] = React.useReducer((n) => n + 1, 0);
    const [view, setView] = React.useState(() => load(VIEW, { tab: "p", board: false, col: 0 }));
    const [ticks, setTicks] = React.useState(() => load(TICKS, {}));
    const [all, setAll] = React.useState(false);
    const slider = React.useRef(null);
    const lock = React.useRef(0);
    React.useEffect(() => { listeners.add(force); return () => listeners.delete(force); }, []);
    React.useEffect(() => save(VIEW, view), [view]);
    const set = (patch) => setView((v) => ({ ...v, ...patch }));
    const flip = (id) => setTicks((t) => { const n = { ...t }; if (n[id]) delete n[id]; else n[id] = Date.now(); save(TICKS, n); return n; });
    const tick = async (id) => { const checked = !ticks[id]; flip(id); if (!(await writeTick(id, checked))) flip(id); };

    const actions = data?.actions ?? [];
    const open = actions.filter((a) => !ticks[a.id]).length;
    const Check = (a) => h("button", {
      className: "nl-cb", role: "checkbox", "aria-checked": !!ticks[a.id], "aria-label": `Done: ${a.title}`,
      onClick: (e) => { e.stopPropagation(); tick(a.id); },
    });
    const Chip = (a) => a.chip ? h("span", { className: `nl-chip ${a.chip.tone ?? ""}` }, a.chip.label) : null;

    // Columns: keep the focused one in view, follow the user's swipe.
    const go = (i, smooth) => {
      const col = Math.max(0, Math.min(COLUMNS.length - 1, i));
      set({ col });
      const sl = slider.current, el = sl?.children[col];
      if (!el) return;
      lock.current = Date.now() + (smooth ? 500 : 60);
      sl.scrollTo({ left: el.offsetLeft - sl.offsetLeft, behavior: smooth ? "smooth" : "auto" });
    };
    React.useLayoutEffect(() => { if (view.tab === "a" && view.board) go(view.col, false); }, [view.tab, view.board]);
    if (!data) return h("div", { className: "nl nl-empty" }, error ?? "Loading…");
    const onScroll = () => {
      const sl = slider.current;
      if (!sl || Date.now() < lock.current) return;
      const end = sl.scrollLeft + sl.clientWidth >= sl.scrollWidth - 4;
      const w = sl.children[1] ? sl.children[1].offsetLeft - sl.children[0].offsetLeft : 1;
      const col = end ? COLUMNS.length - 1 : Math.round(sl.scrollLeft / w);
      if (col !== view.col) set({ col });
    };

    const tabs = h("div", { className: "nl-bar" },
      h("div", { className: "nl-seg", role: "tablist", "aria-label": "Show" },
        h("button", { role: "tab", "aria-selected": view.tab === "p", onClick: () => set({ tab: "p" }) }, "Priorities"),
        h("button", { role: "tab", "aria-selected": view.tab === "a", onClick: () => set({ tab: "a" }) }, `Actions ${open}`)),
      view.tab === "a" && h("button", {
        className: "nl-ib", "aria-label": view.board ? "Show as list" : "Show by person", title: view.board ? "Show as list" : "Show by person",
        onClick: () => set({ board: !view.board }),
      }, view.board ? icons.list : icons.board));

    let body;
    if (view.tab === "p") {
      const prios = data.priorities ?? [];
      body = prios.length
        ? prios.map((p, i) => h("button", { key: i, className: "nl-r", title: p.title, onClick: () => openLink(data.prioritiesFrom?.url) },
            h("span", { className: "nl-p" }, p.prio), h("span", { className: "nl-n" }, p.title), h(Avatars, { who: p.owner })))
        : h("div", { className: "nl-empty" }, "No priorities table in the weeklies.");
    } else if (!view.board) {
      // Newest weekly first; ticked ones sink to the bottom.
      const rows = [...actions].sort((x, y) => (!!ticks[x.id] - !!ticks[y.id]) || y.date.localeCompare(x.date));
      const shown = all ? rows : rows.slice(0, 7);
      body = [
        ...shown.map((a) => h("div", { key: a.id, className: `nl-r ${ticks[a.id] ? "nl-done" : ""}` },
          Check(a),
          h("button", { className: "nl-n", title: `${a.full}\n${a.weekly}`, onClick: () => openLink(a.url) }, a.title),
          h(Avatars, { who: a.owner }))),
        rows.length > 7 && h("button", { key: "more", className: "nl-more", onClick: () => setAll(!all) }, all ? "Show less" : `${rows.length - 7} more`),
      ];
    } else {
      body = [
        h("div", { key: "sl", className: "nl-sl", ref: slider, onScroll, tabIndex: 0, role: "group", "aria-label": "Actions by person",
          onKeyDown: (e) => { if (e.key === "ArrowRight" || e.key === "ArrowLeft") { e.preventDefault(); go(view.col + (e.key === "ArrowRight" ? 1 : -1), true); } } },
          COLUMNS.map((who, i) => {
            const mine = actions.filter((a) => a.owner === who).sort((x, y) => (!!ticks[x.id] - !!ticks[y.id]) || y.date.localeCompare(x.date));
            return h("div", { key: who, className: `nl-col ${i === view.col ? "on" : ""}`, onClick: () => i !== view.col && go(i, true) },
              h("div", { className: "nl-ch" }, h(Avatars, { who }), PEOPLE[who], h("span", { className: "nl-s" }, mine.filter((a) => !ticks[a.id]).length)),
              mine.length ? mine.map((a) => h("div", { key: a.id, className: `nl-k ${ticks[a.id] ? "nl-done" : ""}` },
                Check(a),
                h("div", null,
                  h("button", { className: "nl-kt", title: a.full, onClick: () => openLink(a.url) }, a.title),
                  h("span", { className: "nl-s" }, a.dateLabel, Chip(a)))))
                : h("div", { className: "nl-empty" }, "Nothing open."));
          })),
      ];
    }
    const board = view.tab === "a" && view.board;
    return h("div", { className: "nl", onPointerDownCapture: keepScroll }, tabs, body,
      h("div", { className: "nl-bot" },
        data.syncedAt && h("button", { className: "nl-sy", "aria-label": `Notion, synced ${ago(data.syncedAt)}` }, icons.sync),
        board && h("div", { className: "nl-dots" }, COLUMNS.map((who, i) =>
          h("button", { key: who, "aria-label": PEOPLE[who], title: PEOPLE[who], "aria-current": i === view.col, onClick: () => go(i, true) }))),
        data.syncedAt && h("div", { className: "nl-foot", "aria-hidden": true, title: data.prioritiesFrom ? `Priorities from ${data.prioritiesFrom.title}` : "" }, `Notion, synced ${ago(data.syncedAt)}`)));
  }

  sections.registerCard({ id: "priorities", title: "Priorities", icon: icons.flag, component: Card });
}
