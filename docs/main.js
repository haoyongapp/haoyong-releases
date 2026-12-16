(() => {

  const input = document.getElementById("demo-input");
  const list = document.getElementById("cands");
  const msg = document.getElementById("demo-msg");
  const again = document.getElementById("again");
  const TARGET = "了";
  let picks = 0;

  const order = () => (picks >= 3 ? ["了", "来", "老", "里"] : ["来", "了", "老", "里"]);

  function render() {
    const v = input.value.trim().toLowerCase();
    list.replaceChildren();
    if (v !== "l") {
      const li = document.createElement("li");
      li.className = "none";
      li.textContent = v ? "这里演示小写字母 l，请删掉重打" : "打 l";
      list.append(li);
      return;
    }
    order().forEach((ch, i) => {
      const li = document.createElement("li");
      const b = document.createElement("button");
      b.type = "button";
      b.innerHTML = `<small>${i + 1}</small>${ch}`;
      b.setAttribute("aria-label", `第 ${i + 1} 个候选：${ch}`);
      b.addEventListener("click", () => pick(ch));
      li.append(b);
      list.append(li);
    });
  }

  function pick(ch) {
    if (ch !== TARGET) {
      msg.textContent = `你选了「${ch}」。试试点选「了」，看看它的顺序怎么变。`;
      return;
    }
    if (picks >= 3) {
      msg.textContent = "「了」已排在第一位。点「再试一次」可重新演示。";
      return;
    }
    picks += 1;
    msg.textContent = picks < 3
      ? `第 ${picks} 次选「了」。再选 ${3 - picks} 次。`
      : "记住了！下次打 l，「了」排第一。";
    if (picks === 3) {
      again.hidden = false;
      render();
    }
  }

  function reset() {
    picks = 0;
    again.hidden = true;
    input.value = "l";
    msg.textContent = "这是一段选词演示，记录仅在本页生效。";
    render();
    input.focus();
  }

  input.addEventListener("input", render);
  input.addEventListener("keydown", e => {
    if (input.value.trim().toLowerCase() !== "l") return;
    const n = e.key === " " ? 1 : Number(e.key);
    if (n >= 1 && n <= 4) {
      e.preventDefault();
      pick(order()[n - 1]);
    }
  });
  again.addEventListener("click", reset);
  render();

})();

// 链接到常见问题里的某一条（如 #faq-windows）时把它展开
(function () {
  function openHash() {
    var el = location.hash && document.getElementById(location.hash.slice(1));
    if (el && el.tagName === "DETAILS") el.open = true;
  }
  window.addEventListener("hashchange", openHash);
  openHash();
})();

// 只在本页预览，不读取系统输入或位置。
function wireChoices(selector, onChange) {
  const choices = document.querySelectorAll(selector);
  for (const button of choices) {
    button.addEventListener("click", () => {
      for (const item of choices) item.setAttribute("aria-pressed", String(item === button));
      onChange(button);
    });
  }
}
wireChoices("[data-preview]", button => {
  const cat = button.dataset.preview;
  document.getElementById("keyboard").dataset.cat = cat;
  document.getElementById("cat-name").textContent = button.textContent;
  document.getElementById("cat").src = "img/" + cat + "-portrait.png";
  document.querySelector(".keyboard img").alt = cat === "roman"
    ? "Roman 深蓝星空键盘，空格键上趴着一只小黑猫"
    : "卡卡暖橙格纹键盘，空格键上趴着一只火焰布偶猫";
});

const examples = {
  "correction-detail": "我已经发给你了",
  "starlight-mixed": "给我发个 email",
  "numbers-calculator": "128 + 567 = 695"
};
wireChoices("[data-shot]", button => {
  const shot = button.dataset.shot;
  document.getElementById("example-text").textContent = examples[shot];
  const keyboard = document.getElementById("example-keyboard");
  keyboard.alt = button.querySelector("b").textContent + "键盘示例";
  keyboard.src = "img/" + shot + ".webp";
});
