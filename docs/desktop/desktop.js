// 好用输入法桌面版页面。演示只回放 probes.js 里的真实候选词，或按桌面版排序规则在本页模拟，不读取任何输入。
(() => {
  "use strict";
  const $ = (s, el = document) => el.querySelector(s);
  const $$ = (s, el = document) => [...el.querySelectorAll(s)];
  const P = window.HY_PROBES || {};
  const reduced = matchMedia("(prefers-reduced-motion: reduce)").matches;
  const sleep = ms => new Promise(r => setTimeout(r, ms));

  /* ---------- 平台识别与下载入口 ---------- */
  const DL = {
    mac: { url: "https://github.com/haoyongapp/haoyong-releases/releases/download/v0.3.10/Haoyong-0.3.10.pkg", label: "下载 Mac 版", ver: "0.3.10", note: "免费 · macOS 14 或更高版本 · Apple 芯片和 Intel" },
    windows: { url: "https://github.com/haoyongapp/haoyong-releases/releases/download/windows-v0.3.0/Haoyong-0.3.0-x64.msi", label: "下载 Windows 版", ver: "0.3.0", note: "免费 · Windows 10 22H2 或 Windows 11 · x64" }
  };
  const APP_STORE = "https://apps.apple.com/app/id6846534245";
  function detect() {
    const ua = navigator.userAgent;
    const plat = (navigator.userAgentData && navigator.userAgentData.platform) || navigator.platform || "";
    if (/iPhone|iPad|iPod/.test(ua) || (/Mac/.test(plat) && navigator.maxTouchPoints > 1)) return "ios";
    if (/Android/i.test(ua)) return "mobile";
    if (/Win/i.test(plat) || /Windows/.test(ua)) return "windows";
    if (/Mac/i.test(plat) || /Macintosh/.test(ua)) return "mac";
    return "other";
  }
  const os = detect();
  const primary = $("#dl-primary"), secondary = $("#dl-secondary"), note = $("#dl-note");
  if (os === "mac" || os === "windows") {
    const d = DL[os], other = os === "mac" ? "windows" : "mac";
    primary.href = d.url;
    primary.querySelector("span").innerHTML = `${d.label} <small>${d.ver}</small>`;
    secondary.href = "#" + other;
    secondary.textContent = other === "mac" ? "Mac 版" : "Windows 版";
    note.textContent = d.note;
    const card = document.getElementById(os);
    card.classList.add("current");
    card.querySelector(".badge").hidden = false;
    if (os === "windows") $("#platforms").prepend(card);
    $("#detected").textContent = os === "mac"
      ? "已为你突出显示 Mac 版。Windows 版的下载和安装步骤也在这里。"
      : "已为你突出显示 Windows 版。Mac 版的下载和安装步骤也在这里。";
  } else if (os === "ios" || os === "mobile") {
    primary.querySelector("span").textContent = "查看下载方式";
    note.textContent = "桌面版需在 Mac 或 Windows 电脑上下载安装。";
    if (os === "ios") { secondary.href = APP_STORE; secondary.textContent = "下载 iPhone 版"; }
    else secondary.hidden = true;
  }

  /* ---------- 舞台缩放 ---------- */
  const shells = $$(".stage-shell");
  const fit = shell => {
    const stage = shell.firstElementChild;
    stage.style.setProperty("--s", shell.clientWidth / stage.offsetWidth);
  };
  if ("ResizeObserver" in window) {
    const ro = new ResizeObserver(es => es.forEach(e => fit(e.target)));
    shells.forEach(s => ro.observe(s));
  } else { shells.forEach(fit); addEventListener("resize", () => shells.forEach(fit)); }

  /* ---------- 候选窗 ---------- */
  const WAND = '<svg aria-hidden="true"><use href="#i-wand"/></svg>';
  function renderCands(slot, list, opt = {}) {
    if (!list || !list.length) { slot.replaceChildren(); return; }
    const hl = opt.hl || 0;
    const box = document.createElement("div");
    box.className = "cand" + (opt.onPick ? " pickable" : "");
    const ol = document.createElement("ol");
    ol.style.display = "contents";
    list.slice(0, 5).forEach((t, i) => {
      const li = document.createElement("li");
      if (i === hl) li.className = "on";
      if (opt.rise === t) li.classList.add("rise");
      li.innerHTML = `<b>${i + 1}</b>${escapeHtml(t)}${opt.wand === i ? WAND : ""}`;
      if (opt.onPick) {
        li.setAttribute("role", "button");
        li.setAttribute("aria-label", `第 ${i + 1} 个候选词：${t}`);
        li.tabIndex = 0;
        li.addEventListener("click", () => opt.onPick(t, i, li));
        li.addEventListener("keydown", e => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); opt.onPick(t, i, li); } });
      }
      ol.append(li);
    });
    box.append(ol);
    const pager = document.createElement("span");
    pager.className = "pager"; pager.textContent = "‹ ›"; pager.setAttribute("aria-hidden", "true");
    box.append(pager);
    if (!opt.keepAnim && slot.firstChild) box.style.animation = "none";
    slot.replaceChildren(box);
    // 靠近桌面右缘时整体左移，像系统候选窗一样不出屏
    const desk = slot.closest(".desk");
    if (desk) {
      const s = desk.getBoundingClientRect().width / desk.offsetWidth || 1;
      const over = (box.getBoundingClientRect().right - desk.getBoundingClientRect().right) / s + 14;
      if (over > 0) {
        // 不越过桌面左缘
        const room = (box.getBoundingClientRect().left - desk.getBoundingClientRect().left) / s - 8;
        box.style.marginLeft = -Math.min(over, Math.max(room, 0)) + "px";
      }
    }
  }
  function escapeHtml(s) { return s.replace(/[&<>"]/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c])); }

  // 一个输入框：已上屏文字 + 带下划线的拼音 + 候选窗
  function field(root) {
    return {
      committed: $("[data-committed]", root),
      marked: $("[data-marked]", root),
      slot: $("[data-cand]", root),
      setMarked(text, hl) {
        if (!hl) { this.marked.textContent = text; return; }
        const [a, b] = hl;
        const seg = (x, y) => escapeHtml(text.slice(x, y));
        this.marked.innerHTML = text.length > a ? seg(0, a) + "<u>" + seg(a, Math.min(b, text.length)) + "</u>" + seg(b, text.length) : seg(0, text.length);
      },
      clear() { this.committed.textContent = ""; this.marked.textContent = ""; this.slot.replaceChildren(); }
    };
  }

  // 逐键回放一段真实输出。返回最终候选词列表；token 失效时提前结束
  async function typeWord(f, word, tok, opt = {}) {
    const steps = (P[word] && P[word].keys) || [];
    const speed = opt.speed || 95;
    for (let i = 0; i < word.length; i++) {
      if (tok.dead) return null;
      f.setMarked(word.slice(0, i + 1), opt.hl);
      const last = i === word.length - 1;
      let list = steps[i];
      if (last && opt.final) list = opt.final;
      if (opt.hidePanelUntilEnd && !last) f.slot.replaceChildren();
      else renderCands(f.slot, list, { wand: last ? opt.wand : -1, keepAnim: i === 0 });
      await sleep(speed + (i % 4 === 0 ? 30 : 0));
    }
    return opt.final || steps[word.length - 1];
  }

  // 只在可见时运行
  function visibleGate(el) {
    let visible = false, waiters = [];
    new IntersectionObserver(([e]) => {
      visible = e.isIntersecting;
      if (visible) { waiters.forEach(r => r()); waiters = []; }
    }, { threshold: 0.15 }).observe(el);
    return () => visible ? Promise.resolve() : new Promise(r => waiters.push(r));
  }

  /* ---------- 首屏：聊天回复 ---------- */
  const heroStage = $("#hero-stage");
  if (os === "windows") heroStage.dataset.os = "windows";
  $$("[data-hero-os]").forEach(b => {
    b.setAttribute("aria-pressed", String(b.dataset.heroOs === heroStage.dataset.os));
    b.addEventListener("click", () => {
      heroStage.dataset.os = b.dataset.heroOs;
      $$("[data-hero-os]").forEach(x => x.setAttribute("aria-pressed", String(x === b)));
    });
  });
  const thread = $("[data-thread]", heroStage);
  const heroField = field(heroStage);
  const SCRIPT = [
    { in: "文件收到了吗？" },
    { type: "woyijignfageinile", pick: 0, wand: 0 },
    { in: "周末有什么安排？" },
    { type: "zhegezhoumoqupashanma", pick: 0 },
    { in: "好啊，晚点细说" },
    { type: "dengxiadaojialegeinidadianhua", pick: 0 }
  ];
  const bubble = (text, dir) => {
    const b = document.createElement("div");
    b.className = "bubble " + dir; b.textContent = text;
    thread.append(b);
    while (thread.children.length > 6) thread.firstChild.remove();
  };
  if (reduced) {
    SCRIPT.forEach(s => bubble(s.in || (P[s.type].keys.at(-1)[s.pick]), s.in ? "in" : "out"));
  } else {
    const heroGate = visibleGate(heroStage);
    (async function loop() {
      const tok = {};
      for (;;) {
        thread.replaceChildren(); heroField.clear();
        await sleep(500);
        for (const s of SCRIPT) {
          await heroGate();
          if (s.in) { bubble(s.in, "in"); await sleep(1100); continue; }
          const final = await typeWord(heroField, s.type, tok, { wand: s.wand, speed: 105 });
          await sleep(900);
          const text = final[s.pick];
          heroField.marked.textContent = ""; heroField.slot.replaceChildren();
          heroField.committed.textContent = text;
          await sleep(650);
          heroField.committed.textContent = "";
          bubble(text, "out");
          await sleep(1000);
        }
        await sleep(2600);
      }
    })();
  }

  /* ---------- 智能输入演示 ---------- */
  const demoStage = $("#demo-stage");
  if (os === "windows") demoStage.dataset.os = "windows";
  const df = field(demoStage);
  const replay = $("#replay");
  const demoGate = visibleGate(demoStage);
  let tok = { dead: true };
  const newTok = () => { tok.dead = true; tok = {}; return tok; };

  const TYPO_TARGET = { wozaibagnongshi: "我在办公室", mingtianjiam: "明天见", zhidaiole: "知道了" };
  let current = { tab: "typo", word: "wozaibagnongshi", hl: [7, 9] };

  async function runTypo(word, hl) {
    const t = newTok(); df.clear();
    const final = P[word].keys.at(-1);
    const target = final.indexOf(TYPO_TARGET[word]);
    if (reduced) { df.setMarked(word, hl); renderCands(df.slot, final, { hl: target, wand: target }); return; }
    await demoGate(); await sleep(300);
    if (await typeWord(df, word, t, { hl, wand: target }) === null) return;
    await sleep(700); if (t.dead) return;
    if (target > 0) { renderCands(df.slot, final, { hl: target, wand: target }); await sleep(900); if (t.dead) return; }
    df.marked.textContent = ""; df.slot.replaceChildren(); df.committed.textContent = TYPO_TARGET[word];
    // 停留片刻后重播，候选窗不会一直消失
    await sleep(2600);
    if (!t.dead && current.tab === "typo" && current.word === word) runTypo(word, hl);
  }

  async function runSentence(word) {
    const t = newTok(); df.clear();
    const gram = $("#gram").checked;
    const p = P[word];
    const final = gram ? p.keys.at(-1) : (p.plain || p.keys.at(-1));
    if (reduced) { df.setMarked(word); renderCands(df.slot, final); return; }
    await demoGate(); await sleep(300);
    await typeWord(df, word, t, { speed: 70, final, hidePanelUntilEnd: !gram });
  }
  $("#gram").addEventListener("change", () => {
    const p = P[current.word];
    if (current.tab !== "sentence" || !p) return;
    // 打完之后切换开关：直接换成另一种情况下的候选词
    if (df.marked.textContent === current.word) {
      renderCands(df.slot, $("#gram").checked ? p.keys.at(-1) : (p.plain || p.keys.at(-1)), { keepAnim: true });
    } else runSentence(current.word);
  });

  // 上下文：按桌面版规则（同一上文选过 2 次即可排到首位）模拟
  const CTX_BASE = ["的", "得", "🉐", "地", "德"];
  const ctxCounts = { "慢慢": {}, "跑": {} };
  let ctx = "慢慢";
  function ctxOrder() {
    const c = ctxCounts[ctx];
    const top = Object.keys(c).filter(k => c[k] >= 2).sort((a, b) => c[b] - c[a]);
    return [...top, ...CTX_BASE.filter(x => !top.includes(x))];
  }
  function showCtx(rise) {
    newTok();
    df.committed.textContent = ctx;
    df.setMarked("de");
    renderCands(df.slot, ctxOrder(), { onPick: pickCtx, rise, keepAnim: true });
  }
  async function pickCtx(t, i, li) {
    const c = ctxCounts[ctx];
    c[t] = (c[t] || 0) + 1;
    li.classList.add("flash");
    const wasTop = ctxOrder()[0];
    df.committed.textContent = ctx + t; df.marked.textContent = ""; df.slot.replaceChildren();
    const msg = $("#ctx-msg");
    if (c[t] === 2 && t !== "的") msg.textContent = `下次在「${ctx}」后打 de，「${t}」排在首位。`;
    else if (c[t] === 1) msg.textContent = `已记录「${ctx}」后选「${t}」1 次。再选一次。`;
    else msg.textContent = `已记录「${ctx}」后选「${t}」${c[t]} 次。`;
    const myTok = tok;
    await sleep(reduced ? 0 : 850);
    if (myTok.dead || current.tab !== "context") return;
    showCtx(ctxOrder()[0] !== wasTop || c[t] === 2 ? ctxOrder()[0] : undefined);
  }
  $$("[data-ctx]").forEach(b => b.addEventListener("click", () => {
    ctx = b.dataset.ctx;
    $$("[data-ctx]").forEach(x => x.setAttribute("aria-pressed", String(x === b)));
    const target = ctx === "慢慢" ? "地" : "得";
    const n = (ctxCounts[ctx][target] || 0);
    $("#ctx-msg").textContent = n >= 2
      ? `在「${ctx}」后，「${target}」已排在首位。`
      : `点选候选窗中的「${target}」，或按数字键 ${CTX_BASE.indexOf(target) + 1}。`;
    showCtx();
  }));

  // 个性化学习：同一输入码下选满 3 次排到首位
  const LEARN_BASE = ["是", "时", "十", "🔟", "事"];
  const picks = {};
  function learnOrder() {
    const top = Object.keys(picks).filter(k => picks[k] >= 3).sort((a, b) => picks[b] - picks[a]);
    return [...top, ...LEARN_BASE.filter(x => !top.includes(x))];
  }
  function showLearn(rise) {
    newTok();
    df.committed.textContent = "";
    df.setMarked("shi");
    renderCands(df.slot, learnOrder(), { onPick: pickLearn, rise, keepAnim: true });
    const n = picks["事"] || 0;
    $("#ledger-count").textContent = n;
    $("#ledger-del").disabled = n === 0;
  }
  async function pickLearn(t, i, li) {
    picks[t] = (picks[t] || 0) + 1;
    li.classList.add("flash");
    df.committed.textContent = t; df.marked.textContent = ""; df.slot.replaceChildren();
    const msg = $("#learn-msg");
    if (t !== "事") msg.textContent = `已记录「shi → ${t}」。演示中请选「事」，看看顺序怎么变。`;
    else if (picks[t] < 3) msg.textContent = `第 ${picks[t]} 次选「事」。再选 ${3 - picks[t]} 次。`;
    else if (picks[t] === 3) msg.textContent = "「事」已排在首位。点记录右侧的「删除」，排序随即恢复。";
    else msg.textContent = `已选「事」${picks[t]} 次。`;
    if (t === "事") { const row = $("#ledger-row"); row.classList.remove("bump"); void row.offsetWidth; row.classList.add("bump"); }
    $("#ledger-count").textContent = picks["事"] || 0;
    const myTok = tok;
    await sleep(reduced ? 0 : 800);
    if (myTok.dead || current.tab !== "learn") return;
    showLearn(picks[t] === 3 ? t : undefined);
  }
  $("#ledger-del").addEventListener("click", () => {
    delete picks["事"];
    $("#learn-msg").textContent = "已删除这条记录，「事」回到原来的位置。";
    showLearn();
  });

  // 数字键选词（上下文、学习两页）
  document.addEventListener("keydown", e => {
    if (!/^[1-5]$/.test(e.key) || e.metaKey || e.ctrlKey || e.altKey) return;
    if (current.tab !== "context" && current.tab !== "learn") return;
    if (e.target.closest && e.target.closest("input,textarea,select,[contenteditable]")) return;
    const r = demoStage.getBoundingClientRect();
    if (r.bottom < 0 || r.top > innerHeight) return;
    const li = $$(".cand li", demoStage)[+e.key - 1];
    if (li) { e.preventDefault(); li.click(); }
  });

  function runCurrent() {
    if (current.tab === "typo") runTypo(current.word, current.hl);
    else if (current.tab === "sentence") runSentence(current.word);
    else if (current.tab === "context") showCtx();
    else showLearn();
    replay.hidden = current.tab === "context" || current.tab === "learn";
  }

  // 示例按钮
  $$("[data-demo]").forEach(b => b.addEventListener("click", () => {
    const pane = b.closest(".pane");
    $$("[data-demo]", pane).forEach(x => x.setAttribute("aria-pressed", String(x === b)));
    current.word = b.dataset.demo;
    current.hl = b.dataset.hl ? b.dataset.hl.split(",").map(Number) : null;
    runCurrent();
  }));
  replay.addEventListener("click", runCurrent);

  // 标签页
  const tabs = $$("[role=tab]");
  function selectTab(btn, focus) {
    tabs.forEach(t => {
      const on = t === btn;
      t.setAttribute("aria-selected", String(on));
      t.tabIndex = on ? 0 : -1;
      $(`[data-pane=${t.dataset.tab}]`).hidden = !on;
    });
    $("#panel-smart").setAttribute("aria-labelledby", btn.id);
    if (focus) btn.focus();
    current.tab = btn.dataset.tab;
    const pressed = $(`[data-pane=${current.tab}] [data-demo][aria-pressed=true]`);
    if (pressed) { current.word = pressed.dataset.demo; current.hl = pressed.dataset.hl ? pressed.dataset.hl.split(",").map(Number) : null; }
    runCurrent();
  }
  tabs.forEach((t, i) => {
    t.addEventListener("click", () => selectTab(t));
    t.addEventListener("keydown", e => {
      const d = e.key === "ArrowRight" ? 1 : e.key === "ArrowLeft" ? -1 : 0;
      if (e.key === "Home") { e.preventDefault(); selectTab(tabs[0], true); }
      else if (e.key === "End") { e.preventDefault(); selectTab(tabs.at(-1), true); }
      else if (d) { e.preventDefault(); selectTab(tabs[(i + d + tabs.length) % tabs.length], true); }
    });
  });
  runCurrent();

  /* ---------- 皮肤 ---------- */
  const SKINS = {
    native: "跟随系统的毛玻璃效果，以强调色高亮。",
    orange: "高亮的字使用橘红色，不加底色；浅色模式为白底，深色模式为深灰底。",
    ink: "近乎纯黑的实色背景、白色文字，高亮低调。",
    glass: "深色半透明背景，可透出下层内容。",
    paper: "暖白背景、深墨色文字，适合浅色桌面。",
    minimal: "不绘制色块，仅为高亮的字着色。"
  };
  const skinState = { skin: "native", mode: "light", orient: "h" };
  const skinStage = $("#skin-stage"), fig = $("#skin-fig"), img = $("#skin-img");
  fig.dataset.skin = "native";
  function updateSkin() {
    const { skin, mode, orient } = skinState;
    const v = orient === "v";
    const src = `../img/desktop/${skin}-${mode}${v ? "-v" : ""}.webp`;
    const name = $(`[data-skin=${skin}]`).textContent.trim();
    const apply = () => {
      img.src = src;
      img.width = v ? 248 : 688; img.height = v ? 428 : 134;
      img.alt = `${name}皮肤，${mode === "light" ? "浅色" : "深色"}，${v ? "竖排并显示拼音" : "横排"}候选窗`;
      fig.dataset.skin = skin; fig.dataset.orient = orient;
      skinStage.dataset.mode = mode;
      fig.classList.remove("swap");
    };
    $("#skin-summary").textContent = SKINS[skin];
    if (reduced) return apply();
    fig.classList.add("swap");
    const pre = new Image(); pre.src = src;
    (pre.decode ? pre.decode().catch(() => {}) : Promise.resolve()).then(() => setTimeout(apply, 120));
  }
  const bindSeg = (attr, key) => $$(`[data-${attr}]`, skinStage).forEach(b => {
    if (b.tagName !== "BUTTON") return;
    b.addEventListener("click", () => {
      skinState[key] = b.dataset[key === "skin" ? "skin" : attr];
      $$(`button[data-${attr}]`, skinStage).forEach(x => x.setAttribute("aria-pressed", String(x === b)));
      updateSkin();
    });
  });
  bindSeg("skin", "skin"); bindSeg("mode", "mode"); bindSeg("orient", "orient");
  // 空闲时预取其他皮肤图
  (window.requestIdleCallback || (f => setTimeout(f, 2000)))(() => {
    for (const s of Object.keys(SKINS)) for (const m of ["light", "dark"]) for (const v of ["", "-v"]) new Image().src = `../img/desktop/${s}-${m}${v}.webp`;
  });

  /* ---------- 二级导航 ---------- */
  const subnav = $("#subnav"), toggle = $("#subnav-toggle"), sublinks = $("#subnav-links");
  const setOpen = open => { toggle.setAttribute("aria-expanded", String(open)); sublinks.classList.toggle("open", open); };
  toggle.addEventListener("click", () => setOpen(toggle.getAttribute("aria-expanded") !== "true"));
  sublinks.addEventListener("click", e => { if (e.target.closest("a")) setOpen(false); });
  document.addEventListener("keydown", e => { if (e.key === "Escape" && sublinks.classList.contains("open")) { setOpen(false); toggle.focus(); } });
  document.addEventListener("click", e => { if (!subnav.contains(e.target)) setOpen(false); });
  const onScroll = () => subnav.classList.toggle("stuck", scrollY > 0 && subnav.getBoundingClientRect().top <= 0);
  addEventListener("scroll", onScroll, { passive: true }); onScroll();
  // 按滚动位置找出当前板块（顶边越过二级导航下方 1/3 屏的最后一个）。
  // 隐私、常见问题在页头里，不在二级导航中：到了这两个板块就不标二级导航
  const subA = $$("a", sublinks);
  const sections = $$("main > section[id]").filter(sec => !sec.classList.contains("hero"));
  let lockUntil = 0;
  const mark = id => subA.forEach(a => a.toggleAttribute("aria-current", a.getAttribute("href") === "#" + id));
  function spy() {
    if (Date.now() < lockUntil) return;
    const line = subnav.getBoundingClientRect().bottom + innerHeight / 3;
    let cur = null;
    sections.forEach(sec => { if (sec.getBoundingClientRect().top <= line) cur = sec.id; });
    if (innerHeight + scrollY >= document.documentElement.scrollHeight - 2) cur = sections.at(-1).id;
    mark(cur);
  }
  addEventListener("scroll", spy, { passive: true });
  addEventListener("resize", spy);
  // 点了哪个就先标哪个，平滑滚动结束前不被中途经过的板块抢走
  $$('a[href^="#"]').forEach(a => a.addEventListener("click", () => {
    mark(a.getAttribute("href").slice(1)); lockUntil = Date.now() + 900; setTimeout(spy, 950);
  }));
  spy();

  /* ---------- 进场、常见问题 ---------- */
  if (!reduced && "IntersectionObserver" in window) {
    const rv = new IntersectionObserver(es => es.forEach(e => {
      if (e.isIntersecting) { e.target.classList.add("in"); rv.unobserve(e.target); }
    }), { rootMargin: "0px 0px -8% 0px" });
    $$(".block .head, .smart, .skin-stage, .privacy-grid, .pillars, .devices, .matrix-wrap, .platforms, .qa").forEach(el => {
      if (el.getBoundingClientRect().top > innerHeight) { el.classList.add("reveal"); rv.observe(el); }
    });
  }

  function openHash() {
    const el = location.hash && document.getElementById(location.hash.slice(1));
    if (el && el.tagName === "DETAILS") el.open = true;
  }
  addEventListener("hashchange", openHash); openHash();
})();
