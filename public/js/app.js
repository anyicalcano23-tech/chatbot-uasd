import { SUGGESTIONS } from "./suggestions.js";

const $ = (id) => document.getElementById(id);
const messagesEl = $("messages"), input = $("input"), sendBtn = $("send");
let history = JSON.parse(sessionStorage.getItem("history") || "[]"); // historial básico de la sesión

/** Crea una burbuja de mensaje (textContent evita inyección de HTML). */
function addMessage(role, text, sources = [], isError = false) {
  messagesEl.querySelector(".welcome")?.remove();
  const el = document.createElement("div");
  el.className = `msg ${role === "user" ? "user" : "bot"}${isError ? " error" : ""}`;
  el.textContent = text;
  if (sources.length) {
    const s = document.createElement("span");
    s.className = "src";
    s.textContent = "Artículos consultados: " + sources.slice(0, 4).join(", ");
    el.appendChild(s);
  }
  messagesEl.appendChild(el);
  messagesEl.scrollTop = messagesEl.scrollHeight;
  return el;
}

function showWelcome() {
  messagesEl.innerHTML = '<div class="welcome"><h2>👋 Bienvenido</h2><p>Pregunta sobre el Estatuto Orgánico de la UASD o elige una pregunta sugerida.</p></div>';
}

async function ask(question) {
  question = question.trim();
  if (!question || sendBtn.disabled) return;
  addMessage("user", question);
  input.value = "";
  sendBtn.disabled = true;
  const typing = addMessage("bot", "Consultando el Estatuto…");
  try {
    const res = await fetch("/api/chat", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ message: question, history }),
    });
    const data = await res.json();
    typing.remove();
    if (!res.ok) throw new Error(data.error || "Error desconocido");
    addMessage("bot", data.answer, data.sources);
    history.push({ role: "user", content: question }, { role: "assistant", content: data.answer });
    sessionStorage.setItem("history", JSON.stringify(history.slice(-20)));
  } catch (err) {
    typing.remove();
    addMessage("bot", err.message || "No se pudo conectar con el servidor.", [], true);
  } finally {
    sendBtn.disabled = false;
    input.focus();
  }
}

// Render de preguntas sugeridas (componente reutilizable)
SUGGESTIONS.forEach((q) => {
  const b = document.createElement("button");
  b.className = "chip"; b.textContent = q; b.type = "button";
  b.onclick = () => { $("sidebar").classList.remove("open"); ask(q); };
  $("suggestions").appendChild(b);
});

$("form").addEventListener("submit", (e) => { e.preventDefault(); ask(input.value); });
$("menuBtn").onclick = () => $("sidebar").classList.toggle("open");
$("clearBtn").onclick = () => { history = []; sessionStorage.removeItem("history"); showWelcome(); };

// Restaurar historial al recargar
if (history.length) history.forEach((h) => addMessage(h.role, h.content));
else showWelcome();
