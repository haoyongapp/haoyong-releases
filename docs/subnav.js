// 二级导航（首页和桌面版共用）：手机上的下拉目录、滚动时吸顶阴影、标出当前板块
(() => {
  "use strict";
  const subnav = document.getElementById("subnav");
  if (!subnav) return;
  const toggle = document.getElementById("subnav-toggle");
  const list = document.getElementById("subnav-links");
  const links = [...list.querySelectorAll('a[href^="#"]')];
  const sections = links.map(a => document.getElementById(a.getAttribute("href").slice(1))).filter(Boolean);

  const setOpen = open => { toggle.setAttribute("aria-expanded", String(open)); list.classList.toggle("open", open); };
  toggle.addEventListener("click", () => setOpen(toggle.getAttribute("aria-expanded") !== "true"));
  list.addEventListener("click", e => { if (e.target.closest("a")) setOpen(false); });
  document.addEventListener("click", e => { if (!subnav.contains(e.target)) setOpen(false); });
  document.addEventListener("keydown", e => {
    if (e.key === "Escape" && list.classList.contains("open")) { setOpen(false); toggle.focus(); }
  });

  // 当前板块：顶边越过二级导航下方 1/3 屏的最后一个；滚到页底时取最后一个
  let lockUntil = 0;
  const mark = id => links.forEach(a => a.toggleAttribute("aria-current", a.getAttribute("href") === "#" + id));
  function spy() {
    subnav.classList.toggle("stuck", scrollY > 0 && subnav.getBoundingClientRect().top <= 0);
    if (Date.now() < lockUntil) return;
    const line = subnav.getBoundingClientRect().bottom + innerHeight / 3;
    let cur = null;
    sections.forEach(sec => { if (sec.getBoundingClientRect().top <= line) cur = sec.id; });
    if (cur && innerHeight + scrollY >= document.documentElement.scrollHeight - 2) cur = sections[sections.length - 1].id;
    mark(cur);
  }
  addEventListener("scroll", spy, { passive: true });
  addEventListener("resize", spy);
  // 点了哪个就先标哪个，平滑滚动结束前不被途经的板块抢走
  document.querySelectorAll('a[href^="#"]').forEach(a => a.addEventListener("click", () => {
    const id = a.getAttribute("href").slice(1);
    if (!sections.some(s => s.id === id)) return;
    mark(id); lockUntil = Date.now() + 900; setTimeout(spy, 950);
  }));
  spy();
})();
