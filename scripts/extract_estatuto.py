"""Convierte el PDF del Estatuto en data/estatuto.json (un fragmento por artículo).
Uso: pdftotext -layout ESTATUTO-ORGANICO-UASD.pdf estatuto.txt && python3 scripts/extract_estatuto.py estatuto.txt"""
import re, json, sys
raw = open(sys.argv[1], encoding="utf-8").read()
raw = re.sub(r"^\s*\d*\s*(Estatuto Orgánico|Aprobado por el Claustro Mayor)\s*\d*\s*$", "", raw, flags=re.M)
text = raw[raw.find("ARTÍCULO 1\n"):].replace("\f", "\n")
chunks, cap, cur = [], "", None
for ln in text.splitlines():
    s = ln.strip()
    if re.match(r"^(CAPÍTULO|TÍTULO)\s+([IVXLC\d]+)\b", s): cap = s; continue
    a = re.match(r"^ARTÍCULO\s+(.+)$", s)
    if a and len(s) < 40:
        cur = {"articulo": a.group(1).strip(), "capitulo": cap, "texto": ""}; chunks.append(cur); continue
    if cur is not None and s: cur["texto"] += s + "\n"
for c in chunks:
    c["texto"] = re.sub(r"-\n(?=[a-záéíóúñ])", "", c["texto"]).replace("\n", " ").strip()
chunks = [c for c in chunks if len(c["texto"]) > 30]
json.dump(chunks, open("data/estatuto.json", "w", encoding="utf-8"), ensure_ascii=False, indent=1)
print(len(chunks), "artículos")
