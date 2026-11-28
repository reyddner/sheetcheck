"""Score a bench run against the ground truth.  python -I bench/pontuar.py r1

Planted case counts as caught when its target check is FAIL; located when that FAIL carries a box.
A case is "informative" only if the clean base sheet did NOT already fail that check (otherwise a FAIL proves nothing).
Clean-sheet FAILs are false alarms, except text_legibility: the clean sheets really have text < 1.8 mm on A3
(measured by conferir_folha on the source DXF), so a FAIL there is a correct catch.
"""
import json
import sys
from collections import defaultdict
from pathlib import Path

BASE = Path(__file__).resolve().parent
run = sys.argv[1] if len(sys.argv) > 1 else "r1"
g = json.loads((BASE / "cases" / "gabarito.json").read_text(encoding="utf-8"))
REAL_ON_BASE = {"text_legibility"}


def load(arquivo):
    p = BASE / "resultados" / f"{run}__{arquivo[:-4]}.json"
    if not p.exists():
        return None
    r = json.loads(p.read_text(encoding="utf-8"))
    if r.get("http") != 200:
        return None
    return {c["id"]: c for c in r["resposta"]["checks"]}


bases = {b["folha"]: load(b["arquivo"]) for b in g["bases"]}
rows = defaultdict(lambda: {"planted": 0, "caught": 0, "located": 0, "uninformative": 0, "clean_fa": 0, "clean_n": 0})
missing, detail = [], []

for folha, chk in bases.items():
    if chk is None:
        missing.append(f"{folha}__base")
        continue
    for cid, c in chk.items():
        if cid in REAL_ON_BASE:
            continue
        rows[cid]["clean_n"] += 1
        rows[cid]["clean_fa"] += c["status"] == "FAIL"

for caso in g["casos"]:
    chk = load(caso["arquivo"])
    if chk is None:
        missing.append(caso["arquivo"])
        continue
    alvo = caso["alvo"]
    base = bases.get(caso["folha"]) or {}
    st = chk[alvo]["status"]
    if base.get(alvo, {}).get("status") == "FAIL":
        rows[alvo]["uninformative"] += 1
        detail.append(f"  (base já FAIL) {caso['arquivo']}: {st}")
        continue
    rows[alvo]["planted"] += 1
    rows[alvo]["caught"] += st == "FAIL"
    rows[alvo]["located"] += st == "FAIL" and chk[alvo].get("box") is not None
    detail.append(f"  {'PEGOU ' if st == 'FAIL' else 'perdeu'} {caso['arquivo']}: {st} — {chk[alvo]['reason'][:110]}")

legib = [f for f, c in bases.items() if c and c["text_legibility"]["status"] == "FAIL"]
tot = {k: sum(r[k] for r in rows.values()) for k in ("planted", "caught", "located", "uninformative", "clean_fa", "clean_n")}

print(f"RUN {run}: pegou {tot['caught']}/{tot['planted']} defeitos plantados (informativos); "
      f"{tot['located']} com caixa; {tot['uninformative']} casos não informativos; "
      f"alarmes falsos nas folhas limpas {tot['clean_fa']}/{tot['clean_n']}; "
      f"texto pequeno real achado em {len(legib)}/{len([c for c in bases.values() if c])} bases")
print(f"{'verificação':24} pegou  caixa  n/inf  alarme-falso")
for cid, r in sorted(rows.items()):
    print(f"{cid:24} {r['caught']:>2}/{r['planted']:<3} {r['located']:>4} {r['uninformative']:>6}   {r['clean_fa']}/{r['clean_n']}")
print("\n".join(detail))
if missing:
    print("SEM RESULTADO:", ", ".join(missing))

(BASE / f"resultado_{run}.json").write_text(json.dumps({
    "run": run, "totais": tot, "legibilidade_real_bases": legib,
    "linhas": rows, "faltando": missing}, ensure_ascii=False, indent=1), encoding="utf-8")
