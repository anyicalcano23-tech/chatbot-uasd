// Servidor Express: recibe la pregunta, recupera artículos relevantes y consulta a Claude (RAG).
// Si Claude no está disponible, responde con los fragmentos del Estatuto (modo sin IA).
const express = require("express");
const path = require("path");
const fs = require("fs");
const { search } = require("./retriever");

// Carga simple de .env (sin dependencias)
try {
  fs.readFileSync(path.join(__dirname, "../.env"), "utf8").split("\n").forEach((l) => {
    const m = l.match(/^\s*([A-Z_]+)\s*=\s*(.*?)\s*$/);
    if (m && !process.env[m[1]]) process.env[m[1]] = m[2];
  });
} catch {}

const app = express();
app.use(express.json({ limit: "100kb" }));
app.use(express.static(path.join(__dirname, "../public")));

const SYSTEM = `Eres el asistente del Estatuto Orgánico de la UASD (Universidad Autónoma de Santo Domingo).
Reglas estrictas:
- Responde ÚNICAMENTE con la información de los ARTÍCULOS entregados en el contexto.
- Si el contexto no contiene la respuesta, di exactamente: "No encuentro información suficiente en el Estatuto Orgánico para responder esa pregunta." No inventes.
- Responde en español, de forma clara y breve (máximo ~150 palabras), y cita los artículos usados, p. ej. "(Art. 12)".
- Si la pregunta no tiene relación con el Estatuto o la UASD, indica amablemente que solo puedes consultar sobre el Estatuto.`;

/** Llama a la API de Claude (requiere saldo en la cuenta de API). */
async function askClaude(history, prompt) {
  const r = await fetch("https://api.anthropic.com/v1/messages", {
    method: "POST",
    headers: {
      "content-type": "application/json",
      "x-api-key": process.env.ANTHROPIC_API_KEY,
      "anthropic-version": "2023-06-01",
    },
    body: JSON.stringify({
      model: process.env.ANTHROPIC_MODEL || "claude-haiku-5-5",
      max_tokens: 600,
      temperature: 0.2,
      system: SYSTEM,
      messages: [...history, { role: "user", content: prompt }],
    }),
  });
  if (!r.ok) throw new Error(`Claude ${r.status}: ${await r.text()}`);
  const data = await r.json();
  return data.content?.filter((c) => c.type === "text").map((c) => c.text).join("\n") || "";
}

/** Reintenta si Claude está saturado (errores temporales 429, 500, 503, 529). */
async function withRetry(fn, tries = 3) {
  for (let i = 1; ; i++) {
    try {
      return await fn();
    } catch (e) {
      const temporal = /Claude (429|500|503|529)/.test(e.message);
      if (!temporal || i >= tries) throw e;
      await new Promise((r) => setTimeout(r, i * 1500));
    }
  }
}

/** Modo sin IA: arma una respuesta con los fragmentos del Estatuto encontrados. */
function respuestaDirecta(hits) {
  if (!hits.length)
    return "No encuentro información suficiente en el Estatuto Orgánico para responder esa pregunta.";
  const partes = hits.slice(0, 2).map((h) => {
    let t = h.texto.slice(0, 700);
    const corte = t.lastIndexOf(".");
    if (h.texto.length > 700 && corte > 300) t = t.slice(0, corte + 1);
    else if (h.texto.length > 700) t += "…";
    return `Art. ${h.articulo} (${h.capitulo || "Estatuto"}): ${t}`;
  });
  return "Esto es lo que establece el Estatuto Orgánico:\n\n" + partes.join("\n\n") +
    "\n\n(Respuesta tomada directamente del documento: la IA no estaba disponible en este momento.)";
}

app.post("/api/chat", async (req, res) => {
  let hits = [];
  try {
    const { message, history = [] } = req.body || {};
    if (typeof message !== "string" || !message.trim() || message.length > 500)
      return res.status(400).json({ error: "Escribe una pregunta válida (máx. 500 caracteres)." });

    // Búsqueda en el Estatuto (incluye la pregunta previa para dar contexto a seguimientos)
    const prevUser = [...history].reverse().find((h) => h.role === "user")?.content || "";
    hits = search(`${message} ${message.length < 40 ? prevUser : ""}`, 5);
    const sources = hits.map((h) => h.articulo);

    // Sin clave de Claude: modo sin IA
    if (!process.env.ANTHROPIC_API_KEY)
      return res.json({ answer: respuestaDirecta(hits), sources });

    const context = hits.map((h) => `[Art. ${h.articulo} — ${h.capitulo}]\n${h.texto.slice(0, 2500)}`).join("\n\n");
    const prompt = `ARTÍCULOS DEL ESTATUTO:\n${context || "(ninguno encontrado)"}\n\nPREGUNTA: ${message}`;
    const past = history.slice(-6)
      .filter((h) => ["user", "assistant"].includes(h.role) && typeof h.content === "string")
      .map((h) => ({ role: h.role, content: h.content.slice(0, 1500) }));

    try {
      const answer = await withRetry(() => askClaude(past, prompt));
      res.json({ answer: answer || respuestaDirecta(hits), sources });
    } catch (e) {
      // Claude falló: se registra el error y se responde con el texto del Estatuto
      console.error("Error de Claude (se usa modo sin IA):", e.message);
      res.json({ answer: respuestaDirecta(hits), sources });
    }
  } catch (e) {
    console.error(e);
    res.status(500).json({ error: "Error interno del servidor." });
  }
});

const PORT = process.env.PORT || 3000;
app.listen(PORT, () => console.log(`Chatbot UASD en http://localhost:${PORT}`));