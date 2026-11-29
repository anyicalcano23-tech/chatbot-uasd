# Chatbot del Estatuto Orgánico de la UASD

**Tecnologías:** HTML5, CSS3, JavaScript (ES modules), Node.js + Express, API de Claude (Anthropic).

## Ejecutar
1. `npm install`
2. Copia `.env.example` a `.env` y coloca tu `ANTHROPIC_API_KEY`.
3. `npm start` → http://localhost:3000

## Arquitectura (RAG)
```
Navegador (public/) ──POST /api/chat──▶ server/index.js
                                          ├─ retriever.js: BM25 sobre data/estatuto.json (146 artículos)
                                          └─ API de Claude: responde SOLO con los artículos recuperados
```
- `scripts/extract_estatuto.py`: convierte el PDF oficial en un fragmento por artículo.
- La clave de la API vive solo en el servidor (nunca en el navegador).
- El prompt del sistema obliga a citar artículos y a decir cuando no hay información suficiente.
