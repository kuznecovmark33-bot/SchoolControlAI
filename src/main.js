import { CreateMLCEngine, prebuiltAppConfig } from "@mlc-ai/web-llm";
import "./style.css";

const MODEL = "Qwen2.5-0.5B-Instruct-q4f16_1-MLC";
const app = document.querySelector("#app");

app.innerHTML = `
  <div class="shell">
    <aside class="sidebar">
      <div class="brand"><div class="brand-icon">SC</div><div><b>SchoolControlAI</b><small>Твой помощник в учёбе</small></div></div>
      <button class="new-chat" id="newChat">＋ Новый диалог</button>
      <div class="side-note"><span class="dot"></span> ИИ работает на устройстве</div>
      <div class="side-bottom">Бесплатный режим<br><small>Без API-ключа и VPN</small></div>
    </aside>
    <main class="main">
      <header><button class="mobile-brand" id="mobileNew">SC</button><div><b>Учебный помощник</b><small id="status">ИИ ещё не загружен</small></div><span class="pill">БЕСПЛАТНО</span></header>
      <section class="welcome" id="welcome">
        <div class="spark">✦</div>
        <h1>Привет! Чем займёмся?</h1>
        <p>Я помогу разобраться в теме, подготовиться к уроку или решить задачу пошагово.</p>
        <div class="suggestions">
          <button data-prompt="Объясни простыми словами, что такое дроби, и приведи пример.">📘 Объяснить тему</button>
          <button data-prompt="Помоги решить математическую задачу пошагово. Сначала спроси условие.">🧮 Решить задачу</button>
          <button data-prompt="Составь план подготовки к контрольной на 5 дней.">🗓️ Подготовиться к контрольной</button>
          <button data-prompt="Проверь мой текст на ошибки и объясни исправления.">✍️ Проверить текст</button>
        </div>
      </section>
      <section class="messages" id="messages" aria-live="polite"></section>
      <div class="composer-wrap">
        <div class="loadline" id="loadline"><div class="progress"><div id="progressBar"></div></div><span id="progressText">Подготовка ИИ…</span></div>
        <form class="composer" id="chatForm">
          <textarea id="prompt" rows="1" placeholder="Напиши свой вопрос..." aria-label="Твой вопрос"></textarea>
          <button id="send" type="submit" aria-label="Отправить">➤</button>
        </form>
        <p class="hint">Ответы ИИ могут содержать ошибки. Проверяй важную информацию.</p>
      </div>
    </main>
  </div>`;

const status = document.querySelector("#status");
const messagesEl = document.querySelector("#messages");
const welcome = document.querySelector("#welcome");
const form = document.querySelector("#chatForm");
const input = document.querySelector("#prompt");
const send = document.querySelector("#send");
const loadline = document.querySelector("#loadline");
const progressBar = document.querySelector("#progressBar");
const progressText = document.querySelector("#progressText");

let engine = null;
let history = [{ role: "system", content: "Ты доброжелательный русскоязычный помощник школьника. Объясняй понятно и по шагам, подстраивайся под возраст. Не выдавай догадки за факты. Если не хватает условия задачи, задай уточняющий вопрос. Помогай учиться, а не только списывать." }];
let busy = false;

function addMessage(role, text) {
  welcome.classList.add("hidden");
  const item = document.createElement("article");
  item.className = `message ${role}`;
  const label = document.createElement("div");
  label.className = "label";
  label.textContent = role === "user" ? "Ты" : "SchoolControlAI";
  const body = document.createElement("div");
  body.className = "bubble";
  body.textContent = text;
  item.append(label, body);
  messagesEl.append(item);
  item.scrollIntoView({ behavior: "smooth", block: "end" });
  return body;
}

async function ensureEngine() {
  if (engine) return engine;
  loadline.classList.add("visible");
  status.textContent = "Загружаю бесплатную модель…";
  try {
    engine = await CreateMLCEngine(MODEL, {
      appConfig: {
        ...prebuiltAppConfig,
        cacheBackend: "indexeddb",
      },
      initProgressCallback: (report) => {
        const p = Math.max(0, Math.min(100, Math.round((report.progress || 0) * 100)));
        progressBar.style.width = `${p}%`;
        progressText.textContent = report.text || `Загрузка модели: ${p}%`;
      }
    });
    status.textContent = "Готов к вопросам";
    loadline.classList.remove("visible");
    return engine;
  } catch (err) {
    status.textContent = "Не удалось загрузить ИИ";
    loadline.classList.add("visible");
    progressText.textContent = "Проверь интернет, браузер и поддержку WebGPU. Подробности в README.";
    throw err;
  }
}

async function ask(text) {
  if (!text.trim() || busy) return;
  busy = true;
  send.disabled = true;
  input.value = "";
  addMessage("user", text);
  history.push({ role: "user", content: text });
  const answer = addMessage("assistant", "Думаю…");
  try {
    const ai = await ensureEngine();
    const result = await ai.chat.completions.create({
      messages: history,
      temperature: 0.7,
      max_tokens: 700
    });
    const reply = result.choices?.[0]?.message?.content?.trim() || "Не получилось сформировать ответ. Попробуй ещё раз.";
    answer.textContent = reply;
    history.push({ role: "assistant", content: reply });
  } catch (err) {
    answer.textContent = "Не удалось запустить бесплатную модель на этом устройстве. Открой сайт в актуальном Chrome или Edge на компьютере с поддержкой WebGPU и проверь подключение к интернету. Если ошибка повторится, посмотри README.";
    console.error(err);
    history.pop();
  } finally {
    busy = false;
    send.disabled = false;
    input.focus();
  }
}

form.addEventListener("submit", (e) => { e.preventDefault(); ask(input.value); });
input.addEventListener("keydown", (e) => {
  if (e.key === "Enter" && !e.shiftKey) { e.preventDefault(); form.requestSubmit(); }
});
document.querySelectorAll("[data-prompt]").forEach(btn => btn.addEventListener("click", () => ask(btn.dataset.prompt)));
function resetChat() {
  history = [history[0]];
  messagesEl.replaceChildren();
  welcome.classList.remove("hidden");
}
document.querySelector("#newChat").addEventListener("click", resetChat);
document.querySelector("#mobileNew").addEventListener("click", resetChat);
