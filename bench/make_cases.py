"""SheetCheck Bench: mutations isolated in memory; sources are read-only.

Run from the project root: python bench/make_cases.py
"""
from __future__ import annotations

import copy
import hashlib
import json
import math
import multiprocessing as mp
import os
import re
from datetime import datetime
from pathlib import Path

import ezdxf
from ezdxf import bbox
from PIL import Image, ImageChops, ImageDraw, ImageFont

ROOT = Path(__file__).resolve().parent
OUT = ROOT / "cases"
SHEETS = [("ARQ", "ARQ-01"), ("EST", "EST-01"),
          ("ELE", "ELE-01"), ("HID", "HID-02")]
DEFECTS = {
    "tb_sem_responsavel": "title_block",
    "rev_sem_tabela": "revision_consistency",
    "sem_escala": "scale_north",
    "sem_norte": "scale_north",
    "texto_sobreposto": "text_overlap",
    "fora_da_moldura": "outside_border",
    "sem_cotas": "missing_dimensions",
    "sem_legenda": "legend_symbols",
    "sem_niveis_cortes": "nbr_6492",
}


def layout_of(doc, name):
    # Iterate by actual name: avoids ezdxf layout lookup's locale dependence.
    return next(layout for layout in doc.layouts if layout.name == name)


def text(entity):
    if entity.dxftype() == "TEXT":
        return entity.dxf.text
    if entity.dxftype() == "MTEXT":
        return entity.plain_text()
    return ""


def bounds(entity):
    box = bbox.extents([entity])
    if not box.has_data:
        return None
    return box.extmin.x, box.extmin.y, box.extmax.x, box.extmax.y


def view_rects(layout):
    result = []
    for vp in layout.query("VIEWPORT"):
        if vp.dxf.id <= 1 or vp.dxf.status <= 0:
            continue
        assert abs(vp.dxf.view_twist_angle) < 1e-8, "Viewport girado não previsto"
        x, y, _ = vp.dxf.view_center_point
        h = vp.dxf.view_height
        w = h * vp.dxf.width / vp.dxf.height
        result.append((x-w/2, y-h/2, x+w/2, y+h/2))
    return result


def visible(entity, rects):
    box = bounds(entity)
    return box is not None and any(
        box[2] >= r[0] and box[0] <= r[2] and
        box[3] >= r[1] and box[1] <= r[3] for r in rects)


def mutate(doc, name, defect):
    layout = layout_of(doc, name)
    model = doc.modelspace()
    paper_text = list(layout.query("TEXT MTEXT"))
    rects = view_rects(layout)
    removed = inserted = 0
    description = ""
    reason = ""

    def erase(space, entities):
        nonlocal removed
        for entity in {e.dxf.handle: e for e in entities}.values():
            space.delete_entity(entity)
            removed += 1

    def stamp(e):
        return e.dxf.insert.x >= 290 and e.dxf.insert.y < 80

    if defect == "tb_sem_responsavel":
        targets = [e for e in paper_text if stamp(e) and (
            text(e).startswith(("Eng. Civil", "CREA-")) or
            re.fullmatch(r"\d{2}/\d{2}/\d{4}", text(e)))]
        erase(layout, targets)
        description = "Nome, registro CREA do responsável e valor da data apagados."
    elif defect == "rev_sem_tabela":
        targets = [e for e in paper_text if stamp(e) and text(e) == "R00"]
        for entity in targets:
            replacement = entity.copy()
            replacement.dxf.text = "R02"
            erase(layout, [entity])
            layout.add_entity(replacement)
            inserted += 1
        description = "Texto R00 substituído por R02 no carimbo, sem tabela de revisões."
    elif defect == "sem_escala":
        erase(layout, [e for e in paper_text if text(e).startswith("ESCALA 1:")
                       or (stamp(e) and text(e) == "INDICADA")])
        description = "Escalas dos títulos de vistas e valor INDICADA apagados."
    elif defect == "sem_norte":
        north = [e for e in model.query("TEXT MTEXT")
                 if text(e).strip() == "N" and visible(e, rects)]
        targets = list(north)
        for marker in north:
            px, py, _ = marker.dxf.insert
            for entity in model:
                if "SIMBOLO" not in entity.dxf.layer.upper():
                    continue
                b = bounds(entity)
                if b and b[0] >= px-3 and b[2] <= px+3 and b[1] >= py-8 and b[3] <= py+3:
                    targets.append(entity)
        erase(model, targets)
        description = "Norte e geometria próxima do símbolo apagados na vista."
        reason = "Não existe norte visível nos viewports desta folha."
    elif defect == "texto_sobreposto":
        candidates = [e for e in paper_text if e.dxf.insert.x >= 295
                      and e.dxf.insert.y > 85 and len(text(e)) >= 20]
        if candidates:
            anchor = min(candidates, key=lambda e: e.dxf.insert.y)
            x, y, _ = anchor.dxf.insert
            layout.add_text("VER DETALHE 05 \u2014 PRUMADA", dxfattribs={
                "insert": (x+1, y-0.4), "height": 3, "layer": "0-TEXTO"})
            inserted = 1
            description = f"Texto de 3 mm cruza a nota existente: {text(anchor)}"
        reason = "Nenhum bloco de notas/texto adequado no paperspace."
    elif defect == "fora_da_moldura":
        # Right frame is x=413; 20 mm on each side, with overflow
        # clipped only by the physical A3 edge, never by automatic axes fitting.
        layout.add_text("NOTA: CONFERIR NO LOCAL", dxfattribs={
            "insert": (393, 43), "height": 3.5, "layer": "0-TEXTO"})
        layout.add_lwpolyline([(393, 41), (433, 41), (433, 47), (393, 47)],
                              close=True, dxfattribs={"layer": "0-TEXTO"})
        inserted = 2
        description = "Texto de 3,5 mm e retângulo atravessam a moldura direita a partir do carimbo."
    elif defect == "sem_cotas":
        targets = [e for e in model if e.dxftype() == "DIMENSION" or
                   (e.dxftype() in ("TEXT", "MTEXT") and "COTA" in e.dxf.layer.upper())]
        if any(visible(e, rects) for e in targets):
            erase(model, targets)
        reason = "Não há cotas visíveis nesta folha; cotas do arquivo pertencem a outros layouts."
        description = "Todas as DIMENSION e textos de camada de cotas apagados do modelspace."
    elif defect == "sem_legenda":
        targets = []
        for entity in layout:
            if entity.dxftype() == "VIEWPORT" or entity.dxf.layer == "0-FOLHA":
                continue
            b = bounds(entity)
            if b and b[0] >= 290 and b[1] >= 85:
                targets.append(entity)
        erase(layout, targets)
        description = "Quadros, tabelas e notas da coluna lateral removidos, incluindo suas linhas; desenho preservado."
    elif defect == "sem_niveis_cortes":
        levels = [e for e in model.query("TEXT MTEXT") if
                  re.match(r"^[\u00b1+\-]\d+[,.]\d{2}(?:\s|$)", text(e).strip())]
        cuts = [e for e in model if e.dxf.layer.upper() == "LINHA-CORTE"]
        if any(visible(e, rects) for e in levels + cuts):
            targets = levels + cuts
            # Remove cut letters/circles/arrowheads at the line endpoints,
            # without deleting similarly named structural axis labels.
            points = []
            for cut in cuts:
                if cut.dxftype() == "LINE":
                    points.extend([cut.dxf.start, cut.dxf.end])
            for entity in model:
                if entity in targets:
                    continue
                if entity.dxftype() in ("TEXT", "MTEXT"):
                    if not re.fullmatch(r"[AB](?:-[AB])?", text(entity).strip()):
                        continue
                elif entity.dxf.layer.upper() != "SIMBOLO":
                    continue
                b = bounds(entity)
                if b and any(b[0] >= p.x-0.6 and b[2] <= p.x+0.6 and
                             b[1] >= p.y-0.6 and b[3] <= p.y+0.6 for p in points):
                    targets.append(entity)
            erase(model, targets)
        reason = "Não existem níveis nem indicações de corte visíveis nesta folha."
        description = "Marcas de nível e linhas de corte com letras/símbolos das extremidades apagadas."
    return {"removidos": removed, "inseridos": inserted,
            "descricao": description}, reason


def render(doc, name, destination):
    import matplotlib
    matplotlib.use("Agg")
    import matplotlib.pyplot as plt
    from ezdxf.addons.drawing import RenderContext, Frontend
    from ezdxf.addons.drawing.config import Configuration, ColorPolicy, BackgroundPolicy
    from ezdxf.addons.drawing.matplotlib import MatplotlibBackend

    fig = plt.figure(figsize=(420/25.4, 297/25.4))
    ax = fig.add_axes([0, 0, 1, 1])
    config = Configuration(color_policy=ColorPolicy.MONOCHROME_LIGHT_BG,
                           background_policy=BackgroundPolicy.WHITE)
    Frontend(RenderContext(doc), MatplotlibBackend(ax), config=config).draw_layout(
        layout_of(doc, name), finalize=True)
    ax.set_xlim(0, 420)
    ax.set_ylim(0, 297)
    ax.set_aspect("equal", adjustable="box")
    ax.set_axis_off()
    fig.savefig(destination, dpi=4000/(420/25.4), facecolor="white")
    plt.close(fig)
    with Image.open(destination) as image:
        rgb = image.convert("RGB")
        if rgb.size != (4000, 2829):
            rgb = rgb.resize((4000, 2829), Image.Resampling.LANCZOS)
        rgb.save(destination)


def generate_sheet(item):
    prefix, name = item
    doc = ezdxf.readfile(ROOT / "fonte" / f"GAL_{prefix}_R00.dxf")
    base_file = f"{name}__base.png"
    render(doc, name, OUT / base_file)
    cases, skipped = [], []
    with Image.open(OUT / base_file) as image:
        base_image = image.convert("RGB")
    for defect, target in DEFECTS.items():
        altered = copy.deepcopy(doc)
        counts, reason = mutate(altered, name, defect)
        if counts["removidos"] + counts["inseridos"] == 0:
            skipped.append({"folha": name, "defeito": defect,
                            "motivo": reason or "Nenhuma entidade aplicável."})
            continue
        filename = f"{name}__{defect}.png"
        render(altered, name, OUT / filename)
        with Image.open(OUT / filename) as image:
            changed = ImageChops.difference(base_image, image.convert("RGB")).getbbox()
        if changed is None:
            (OUT / filename).unlink()
            skipped.append({"folha": name, "defeito": defect,
                            "motivo": "Mutação sem efeito nos pixels visíveis da folha."})
            continue
        cases.append({"arquivo": filename, "folha": name, "defeito": defect,
                      "alvo": target, "esperado": "FAIL", **counts})
    return {"arquivo": base_file, "folha": name}, cases, skipped


def contact_sheet(entries):
    columns, cell_w, cell_h = 4, 600, 460
    canvas = Image.new("RGB", (2400, math.ceil(len(entries)/columns)*cell_h), "white")
    draw = ImageDraw.Draw(canvas)
    try:
        font = ImageFont.truetype("DejaVuSans.ttf", 19)
    except OSError:
        font = ImageFont.load_default(size=19)
    for index, entry in enumerate(entries):
        x, y = (index % columns)*cell_w, (index // columns)*cell_h
        with Image.open(OUT / entry["arquivo"]) as image:
            thumb = image.convert("RGB")
            thumb.thumbnail((580, 414))
            canvas.paste(thumb, (x+(cell_w-thumb.width)//2, y+5))
        label = entry["arquivo"].removesuffix(".png")
        draw.text((x+10, y+426), label, fill="black", font=font)
    canvas.save(OUT / "contato.png")


def source_hashes():
    return {p.name: hashlib.sha256(p.read_bytes()).hexdigest()
            for p in (ROOT / "fonte").glob("*.dxf")}


def sheet_worker(item):
    # Plain processes avoid Windows named pipes (blocked in restricted runs).
    data = generate_sheet(item)
    (OUT / f".{item[1]}.result.json").write_text(
        json.dumps(data, ensure_ascii=False), encoding="utf-8")


def main():
    OUT.mkdir(exist_ok=True)
    before = source_hashes()
    result = {"gerado_em": datetime.now().astimezone().isoformat(),
              "casos": [], "bases": [], "pulados": []}
    workers = min(4, os.cpu_count() or 1)
    context = mp.get_context("spawn")
    for offset in range(0, len(SHEETS), workers):
        batch = SHEETS[offset:offset+workers]
        processes = [context.Process(target=sheet_worker, args=(item,)) for item in batch]
        for process in processes:
            process.start()
        for process in processes:
            process.join()
        assert all(p.exitcode == 0 for p in processes), "Falha em processo de renderização"
        for _, name in batch:
            path = OUT / f".{name}.result.json"
            base, cases, skipped = json.loads(path.read_text(encoding="utf-8"))
            path.unlink()
            result["bases"].append(base)
            result["casos"].extend(cases)
            result["pulados"].extend(skipped)
            print(f"{base['folha']}: {len(cases)} casos, {len(skipped)} pulados", flush=True)
    assert source_hashes() == before, "Fonte alterada!"
    entries = result["bases"] + result["casos"]
    # Remove only stale generated case images, making reruns reproducible.
    expected = {entry["arquivo"] for entry in entries}
    for name in (name for _, name in SHEETS):
        for path in OUT.glob(f"{name}__*.png"):
            if path.name not in expected:
                path.unlink()
    contact_sheet(entries)
    assert len(result["bases"]) == 4
    assert len(result["casos"]) + len(result["pulados"]) == 36
    assert all(c["removidos"] + c["inseridos"] > 0 for c in result["casos"])
    for entry in entries:
        with Image.open(OUT / entry["arquivo"]) as image:
            assert image.size == (4000, 2829)
            assert image.mode == "RGB"
            image.load()
            # Frame strokes and antialiasing can touch a chosen margin pixel.
            # Check the actual background across the whole sheet instead.
            colors = image.getcolors(maxcolors=256)
            assert colors is not None
            white = sum(n for n, color in colors if color == (255, 255, 255))
            assert white > image.width * image.height / 2
    with (OUT / "gabarito.json").open("w", encoding="utf-8") as stream:
        json.dump(result, stream, ensure_ascii=False, indent=2)
    print("\nEntidades mexidas (remoções + inserções; substituição de revisão = 1 + 1):")
    print("| folha | " + " | ".join(DEFECTS) + " |")
    print("|---|" + "---|"*len(DEFECTS))
    for _, name in SHEETS:
        counts = {c["defeito"]: c["removidos"]+c["inseridos"]
                  for c in result["casos"] if c["folha"] == name}
        print("| " + name + " | " + " | ".join(str(counts.get(d, "PULADO")) for d in DEFECTS) + " |")
    print(f"\nACEITE PASSOU: 4 bases, {len(result['casos'])} casos, "
          f"{len(result['pulados'])} pulados; gabarito e contato gravados; fontes intactas.")
    for entry in result["pulados"]:
        print(f"PULADO {entry['folha']} / {entry['defeito']}: {entry['motivo']}")


if __name__ == "__main__":
    mp.freeze_support()
    main()
