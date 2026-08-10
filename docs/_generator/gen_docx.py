#!/usr/bin/env python3
"""Generate the annet-oil web console usage guide as .docx in English and
Serbian (Latin). Screenshots are captured from the running UI (mock backend)."""
import os
from docx import Document
from docx.shared import Pt, Inches, RGBColor
from docx.enum.text import WD_ALIGN_PARAGRAPH
from docx.enum.table import WD_TABLE_ALIGNMENT
from docx.oxml.ns import qn
from docx.oxml import OxmlElement

HERE = os.path.dirname(__file__)
SHOTS = os.path.join(HERE, "..", "screenshots")
OUT = os.path.join(HERE, "..")

ACCENT = RGBColor(0x0E, 0x74, 0x90)   # teal
CODE_BG = "EEF2F6"
MUTED = RGBColor(0x55, 0x62, 0x70)
IMG_W = Inches(6.3)

# ---------------------------------------------------------------------------
# low-level helpers
# ---------------------------------------------------------------------------

def set_cell_bg(cell, hex_color):
    tcPr = cell._tc.get_or_add_tcPr()
    shd = OxmlElement("w:shd")
    shd.set(qn("w:val"), "clear")
    shd.set(qn("w:fill"), hex_color)
    tcPr.append(shd)


def code_block(doc, text):
    """A shaded, monospace code block implemented as a 1x1 table."""
    tbl = doc.add_table(rows=1, cols=1)
    tbl.alignment = WD_TABLE_ALIGNMENT.CENTER
    cell = tbl.cell(0, 0)
    set_cell_bg(cell, CODE_BG)
    cell.width = IMG_W
    p = cell.paragraphs[0]
    p.paragraph_format.space_before = Pt(2)
    p.paragraph_format.space_after = Pt(2)
    for i, line in enumerate(text.split("\n")):
        run = p.add_run(("\n" if i else "") + line)
        run.font.name = "Consolas"
        run.font.size = Pt(9)
        r = run._element
        rpr = r.get_or_add_rPr()
        rfonts = rpr.find(qn("w:rFonts"))
        if rfonts is None:
            rfonts = OxmlElement("w:rFonts")
            rpr.append(rfonts)
        rfonts.set(qn("w:ascii"), "Consolas")
        rfonts.set(qn("w:hAnsi"), "Consolas")
    _add_table_border(tbl)
    doc.add_paragraph().paragraph_format.space_after = Pt(2)


def _add_table_border(tbl):
    tblPr = tbl._tbl.tblPr
    borders = OxmlElement("w:tblBorders")
    for edge in ("top", "left", "bottom", "right"):
        el = OxmlElement(f"w:{edge}")
        el.set(qn("w:val"), "single")
        el.set(qn("w:sz"), "6")
        el.set(qn("w:color"), "D0D7DE")
        borders.append(el)
    tblPr.append(borders)


def endpoint_line(doc, method, path):
    p = doc.add_paragraph()
    r = p.add_run(method + "  ")
    r.bold = True
    r.font.color.rgb = ACCENT
    r.font.name = "Consolas"
    r.font.size = Pt(9.5)
    r2 = p.add_run(path)
    r2.font.name = "Consolas"
    r2.font.size = Pt(9.5)
    r2.font.color.rgb = MUTED
    p.paragraph_format.space_after = Pt(4)


def caption(doc, text):
    p = doc.add_paragraph()
    p.alignment = WD_ALIGN_PARAGRAPH.CENTER
    r = p.add_run(text)
    r.italic = True
    r.font.size = Pt(9)
    r.font.color.rgb = MUTED
    p.paragraph_format.space_after = Pt(10)


def add_image(doc, filename, cap):
    path = os.path.join(SHOTS, filename)
    p = doc.add_paragraph()
    p.alignment = WD_ALIGN_PARAGRAPH.CENTER
    p.add_run().add_picture(path, width=IMG_W)
    p.paragraph_format.space_before = Pt(4)
    p.paragraph_format.space_after = Pt(2)
    caption(doc, cap)


def note(doc, text, warn=False):
    tbl = doc.add_table(rows=1, cols=1)
    tbl.alignment = WD_TABLE_ALIGNMENT.CENTER
    cell = tbl.cell(0, 0)
    cell.width = IMG_W
    set_cell_bg(cell, "FFF4E5" if warn else "E7F3F8")
    p = cell.paragraphs[0]
    label = p.add_run(("⚠  " if warn else "ℹ  "))
    label.bold = True
    r = p.add_run(text)
    r.font.size = Pt(10)
    _add_table_border(tbl)
    doc.add_paragraph().paragraph_format.space_after = Pt(2)


def bullets(doc, items):
    for it in items:
        p = doc.add_paragraph(style="List Bullet")
        _rich(p, it)


def _rich(p, text):
    """Render a small markup: **bold** and `code` inline."""
    import re
    parts = re.split(r"(\*\*[^*]+\*\*|`[^`]+`)", text)
    for part in parts:
        if part.startswith("**") and part.endswith("**"):
            r = p.add_run(part[2:-2]); r.bold = True
        elif part.startswith("`") and part.endswith("`"):
            r = p.add_run(part[1:-1]); r.font.name = "Consolas"; r.font.size = Pt(9.5)
        elif part:
            p.add_run(part)


def para(doc, text):
    p = doc.add_paragraph()
    _rich(p, text)
    p.paragraph_format.space_after = Pt(6)
    return p


def h1(doc, text):
    h = doc.add_heading(level=1)
    r = h.add_run(text)
    r.font.color.rgb = ACCENT


def h2(doc, text):
    h = doc.add_heading(level=2)
    r = h.add_run(text)
    r.font.color.rgb = RGBColor(0x1F, 0x2A, 0x37)

# ===========================================================================
# Localized content
# ===========================================================================

L = {
"en": {
 "doc_title": "annet-oil Web Console",
 "doc_sub": "Usage Guide — Exec Commands, Diff, Diff & Deploy, and Topology",
 "meta": "annet-oil is a REST API / orchestrator for the annet network configuration tool. "
         "This guide walks through the day-to-day operational workflows of the web console with worked examples.",
 "toc": "Contents",
 "intro_h": "Introduction",
 "intro_p": [
   "The web console is a thin, auditable layer over the annet-oil REST API (base path `/api/v0`, Bearer token). "
   "Every button maps to a single API call, so anything you do here you could also script.",
   "This guide covers four workflows:",
 ],
 "intro_bullets": [
   "**Exec commands** — run read-only show/display commands on a single device.",
   "**Diff** — preview the difference between the intended (generated) config and what is running.",
   "**Diff & Deploy** — review a diff, then push it with a dry-run and an explicit confirmation.",
   "**Topology** — discover and browse device neighbors (LLDP / CDP / IP) as a network graph.",
 ],
 "signin_h": "Signing in",
 "signin_p": "On the login screen, enter the API base URL (or leave it empty to use the same-origin proxy) and a "
             "Bearer token. Credentials are validated against `/health` and stored in the browser. The top bar shows the live API status.",

 "exec_h": "1. Exec commands",
 "exec_p": [
   "Open a device from **Inventory**, then select the **Exec Commands** tab. Type a command and press **Run**. "
   "The input is vendor-aware: the quick chips and autocomplete adapt to the device family (here, Huawei VRP).",
   "annet-oil permits only **read-only** commands — `show`, `display`, `ping`, `traceroute`, and the MikroTik "
   "`print` / `export` / `monitor` verbs. Any command that could change configuration is rejected with HTTP 403.",
 ],
 "exec_req_h": "Request",
 "exec_resp_h": "Response",
 "exec_cap": "Figure 1 — Running “display interface brief” on core1 and reading the device output.",
 "exec_note": "Because exec is strictly read-only, it is safe to run against production at any time — it never mutates device state.",

 "diff_h": "2. Diff",
 "diff_p": [
   "A diff answers the question: “what would change if I deployed the intended configuration right now?” annet "
   "generates the config from its generators and compares it against the running config. Nothing is written to the device.",
   "Select one or more targets, then press **Calculate diff**. You can narrow the scope with generators:",
 ],
 "diff_bullets": [
   "**Generators (-g)** — run only these generators, e.g. `interfaces bgp`.",
   "**Exclude generators (-G)** — skip these, e.g. `acl`.",
 ],
 "diff_p2": "The result is grouped per host. Additions are shown in green, removals in red. An empty diff means the "
            "device already matches the intended configuration.",
 "diff_cap": "Figure 2 — A per-host configuration diff for core1 (interfaces + BGP), additions in green, removals in red.",

 "deploy_h": "3. Diff & Deploy",
 "deploy_p": [
   "Deploy pushes the generated configuration to devices. The console always requires you to **calculate a diff first**; "
   "only then is Deploy enabled. On confirmation you choose between a dry-run and a real deploy.",
 ],
 "deploy_bullets": [
   "**Dry run** (default) — annet computes and validates the change but does **not** commit it. A safe rehearsal.",
   "**Deploy for real** — pushes configuration to live devices. Clearly flagged in red.",
 ],
 "deploy_cap1": "Figure 3 — The deploy confirmation. Dry-run is selected by default; the target hosts and generator scope are shown.",
 "deploy_cap2": "Figure 4 — The dry-run result: annet reports the lines it would apply, without committing any change.",
 "deploy_note": "A real deploy changes live devices. Review the diff first, prefer a dry-run, and scope with generators "
                "when you only intend to touch part of the config.",
 "deploy_flow": "Recommended flow: select targets → Calculate diff → review → Deploy → Dry run → Deploy for real.",

 "topo_h": "4. Topology & neighbors",
 "topo_p": [
   "The Topology page builds a network graph from per-device neighbor data. **Collect** polls the hosts you list and "
   "records their links from the chosen sources:",
 ],
 "topo_bullets": [
   "**LLDP** — Link Layer Discovery Protocol neighbors.",
   "**CDP** — Cisco Discovery Protocol neighbors.",
   "**IP / ARP** — directly-connected hosts learned from the ARP table.",
 ],
 "topo_collect_h": "Collecting neighbors",
 "topo_p2": "Collecting never deletes data: an unreachable device (and its links) is marked **down** rather than removed, "
            "so the last-known topology is preserved. A neighbor that has been seen but not polled directly appears as **unknown**.",
 "topo_cap1": "Figure 5 — The network graph. The focused node sits at the centre with its neighbors around it; "
              "green = up, red = down, grey = unknown, and dashed links are down.",
 "topo_read_h": "Reading the graph",
 "topo_read_p": "Read the whole stored graph, or a subgraph around one host with the `host` and `depth` parameters:",
 "topo_p3": "Select any node — in the graph, the node table, or via a device’s **Neighbors** tab — to inspect its links: "
            "local port, remote port, discovery source and status.",
 "topo_cap2": "Figure 6 — The node inventory and the neighbor table for the selected node (core1), showing each link’s "
              "local/remote ports, source and status.",
 "topo_cap3": "Figure 7 — The same neighbor view embedded as the “Neighbors” tab on a device’s page.",

 "ref_h": "Endpoint reference",
 "ref_rows": [
   ("Exec command", "POST", "/api/v0/execute"),
   ("Diff", "POST", "/api/v0/diff"),
   ("Deploy (dry-run + real)", "POST", "/api/v0/deploy"),
   ("Collect topology", "POST", "/api/v0/topology/collect"),
   ("Read topology graph", "GET", "/api/v0/topology?host=&depth="),
 ],
 "ref_c1": "Action", "ref_c2": "Method", "ref_c3": "Path",
},

"sr": {
 "doc_title": "annet-oil Web Konzola",
 "doc_sub": "Uputstvo za upotrebu — Exec komande, Diff, Diff i Deploy, i Topologija",
 "meta": "annet-oil je REST API / orkestrator za alat annet za konfiguraciju mreže. "
         "Ovo uputstvo kroz konkretne primere prikazuje svakodnevne radne tokove web konzole.",
 "toc": "Sadržaj",
 "intro_h": "Uvod",
 "intro_p": [
   "Web konzola je tanak sloj koji se može revidirati, iznad annet-oil REST API-ja (osnovna putanja `/api/v0`, Bearer token). "
   "Svako dugme odgovara jednom API pozivu, tako da sve što ovde uradite možete i skriptovati.",
   "Ovo uputstvo obuhvata četiri radna toka:",
 ],
 "intro_bullets": [
   "**Exec komande** — pokretanje komandi samo za čitanje (show/display) na jednom uređaju.",
   "**Diff** — pregled razlike između željene (generisane) konfiguracije i one koja je aktivna.",
   "**Diff i Deploy** — pregled razlike, zatim primena uz probno pokretanje (dry-run) i izričitu potvrdu.",
   "**Topologija** — otkrivanje i pregled suseda uređaja (LLDP / CDP / IP) kao grafa mreže.",
 ],
 "signin_h": "Prijava",
 "signin_p": "Na ekranu za prijavu unesite osnovnu URL adresu API-ja (ili je ostavite praznom za proxy na istom domenu) i "
             "Bearer token. Podaci se proveravaju preko `/health` i čuvaju u pregledaču. Gornja traka prikazuje aktuelni status API-ja.",

 "exec_h": "1. Exec komande",
 "exec_p": [
   "Otvorite uređaj iz sekcije **Inventory**, zatim izaberite karticu **Exec Commands**. Unesite komandu i pritisnite **Run**. "
   "Polje za unos je svesno proizvođača: brzi predlozi i automatsko dopunjavanje prilagođavaju se porodici uređaja (ovde Huawei VRP).",
   "annet-oil dozvoljava samo komande **za čitanje** — `show`, `display`, `ping`, `traceroute`, kao i MikroTik naredbe "
   "`print` / `export` / `monitor`. Svaka komanda koja bi mogla da izmeni konfiguraciju odbija se sa HTTP 403.",
 ],
 "exec_req_h": "Zahtev",
 "exec_resp_h": "Odgovor",
 "exec_cap": "Slika 1 — Pokretanje komande „display interface brief“ na uređaju core1 i čitanje izlaza uređaja.",
 "exec_note": "Pošto je exec strogo samo za čitanje, bezbedno ga je pokretati na produkciji u bilo kom trenutku — nikada ne menja stanje uređaja.",

 "diff_h": "2. Diff",
 "diff_p": [
   "Diff odgovara na pitanje: „šta bi se promenilo ako bih sada primenio željenu konfiguraciju?“ annet generiše "
   "konfiguraciju iz svojih generatora i poredi je sa aktivnom konfiguracijom. Ništa se ne upisuje na uređaj.",
   "Izaberite jedan ili više ciljeva, pa pritisnite **Calculate diff**. Obim možete suziti pomoću generatora:",
 ],
 "diff_bullets": [
   "**Generatori (-g)** — pokreni samo ove generatore, npr. `interfaces bgp`.",
   "**Isključi generatore (-G)** — preskoči ove, npr. `acl`.",
 ],
 "diff_p2": "Rezultat je grupisan po uređaju. Dodavanja su prikazana zelenom, uklanjanja crvenom bojom. Prazan diff znači da "
            "uređaj već odgovara željenoj konfiguraciji.",
 "diff_cap": "Slika 2 — Razlika konfiguracije po uređaju za core1 (interfejsi + BGP); dodavanja su zelena, uklanjanja crvena.",

 "deploy_h": "3. Diff i Deploy",
 "deploy_p": [
   "Deploy primenjuje generisanu konfiguraciju na uređaje. Konzola uvek zahteva da **prvo izračunate diff**; tek tada "
   "je Deploy omogućen. Prilikom potvrde birate između probnog pokretanja (dry-run) i stvarne primene.",
 ],
 "deploy_bullets": [
   "**Dry run** (podrazumevano) — annet izračunava i proverava izmenu ali je **ne** primenjuje. Bezbedna proba.",
   "**Deploy for real** — primenjuje konfiguraciju na žive uređaje. Jasno označeno crvenom bojom.",
 ],
 "deploy_cap1": "Slika 3 — Potvrda primene. Dry-run je podrazumevano izabran; prikazani su ciljni uređaji i obim generatora.",
 "deploy_cap2": "Slika 4 — Rezultat probnog pokretanja: annet prijavljuje linije koje bi primenio, bez ijedne stvarne izmene.",
 "deploy_note": "Stvarna primena menja žive uređaje. Prvo pregledajte diff, radije koristite dry-run i sužavajte obim "
                "generatorima kada želite da izmenite samo deo konfiguracije.",
 "deploy_flow": "Preporučeni tok: izbor ciljeva → Calculate diff → pregled → Deploy → Dry run → Deploy for real.",

 "topo_h": "4. Topologija i susedi",
 "topo_p": [
   "Stranica Topologija gradi graf mreže iz podataka o susedima po uređaju. **Collect** anketira uređaje koje navedete i "
   "beleži njihove veze iz izabranih izvora:",
 ],
 "topo_bullets": [
   "**LLDP** — susedi po Link Layer Discovery Protocol-u.",
   "**CDP** — susedi po Cisco Discovery Protocol-u.",
   "**IP / ARP** — direktno povezani uređaji naučeni iz ARP tabele.",
 ],
 "topo_collect_h": "Prikupljanje suseda",
 "topo_p2": "Prikupljanje nikada ne briše podatke: nedostupan uređaj (i njegove veze) označava se kao **down** umesto da bude "
            "uklonjen, tako da se poslednja poznata topologija čuva. Sused koji je viđen ali nije direktno anketiran prikazuje se kao **unknown**.",
 "topo_cap1": "Slika 5 — Graf mreže. Fokusirani čvor je u centru sa susedima oko sebe; zeleno = up, crveno = down, "
              "sivo = unknown, a isprekidane veze su down.",
 "topo_read_h": "Čitanje grafa",
 "topo_read_p": "Pročitajte ceo sačuvani graf ili podgraf oko jednog uređaja pomoću parametara `host` i `depth`:",
 "topo_p3": "Izaberite bilo koji čvor — u grafu, u tabeli čvorova ili preko kartice **Neighbors** na stranici uređaja — da "
            "biste pregledali njegove veze: lokalni port, udaljeni port, izvor otkrivanja i status.",
 "topo_cap2": "Slika 6 — Popis čvorova i tabela suseda za izabrani čvor (core1), sa lokalnim/udaljenim portovima, "
              "izvorom i statusom svake veze.",
 "topo_cap3": "Slika 7 — Isti prikaz suseda ugrađen kao kartica „Neighbors“ na stranici uređaja.",

 "ref_h": "Pregled endpoint-a",
 "ref_rows": [
   ("Exec komanda", "POST", "/api/v0/execute"),
   ("Diff", "POST", "/api/v0/diff"),
   ("Deploy (dry-run + stvarni)", "POST", "/api/v0/deploy"),
   ("Prikupljanje topologije", "POST", "/api/v0/topology/collect"),
   ("Čitanje grafa topologije", "GET", "/api/v0/topology?host=&depth="),
 ],
 "ref_c1": "Radnja", "ref_c2": "Metoda", "ref_c3": "Putanja",
},
}

# Language-neutral code samples -------------------------------------------------
EXEC_REQ = '{\n  "host": "core1.example.com",\n  "command": "display interface brief"\n}'
EXEC_RESP = ('{\n  "output": "Interface   PHY  Protocol ...\\n'
             '100GE1/0/1  up   up ...",\n  "status": 0\n}')
DIFF_REQ = '{\n  "filters": ["core1.example.com", "core2.example.com"],\n  "generators": ["interfaces", "bgp"]\n}'
DEPLOY_REQ = ('{\n  "filters": ["core1.example.com"],\n  "generators": ["interfaces"],\n'
              '  "dry_run": true\n}')
TOPO_COLLECT_REQ = '{\n  "hosts": ["core1.example.com", "core2.example.com"],\n  "sources": ["lldp", "ip"]\n}'
TOPO_COLLECT_RESP = ('{\n  "polled": 2, "up": 2, "down": 0,\n  "per_host": [\n'
                     '    { "host": "core1.example.com", "reachable": true, "edges": 4 }\n  ]\n}')

# ===========================================================================

def build(lang):
    t = L[lang]
    doc = Document()
    # base font
    style = doc.styles["Normal"]
    style.font.name = "Calibri"
    style.font.size = Pt(10.5)

    # Title
    tp = doc.add_paragraph()
    tp.alignment = WD_ALIGN_PARAGRAPH.LEFT
    r = tp.add_run(t["doc_title"])
    r.bold = True
    r.font.size = Pt(24)
    r.font.color.rgb = ACCENT
    sp = doc.add_paragraph()
    sr = sp.add_run(t["doc_sub"])
    sr.font.size = Pt(13)
    sr.font.color.rgb = RGBColor(0x33, 0x3B, 0x45)
    mp = doc.add_paragraph()
    mr = mp.add_run(t["meta"])
    mr.font.size = Pt(10)
    mr.font.color.rgb = MUTED
    doc.add_paragraph()

    # TOC (static)
    h2(doc, t["toc"])
    toc_items = [t["intro_h"], t["signin_h"], t["exec_h"], t["diff_h"], t["deploy_h"], t["topo_h"], t["ref_h"]]
    for it in toc_items:
        p = doc.add_paragraph(style="List Number")
        p.add_run(it)

    doc.add_page_break()

    # Intro
    h1(doc, t["intro_h"])
    for pp in t["intro_p"]:
        para(doc, pp)
    bullets(doc, t["intro_bullets"])

    h2(doc, t["signin_h"])
    para(doc, t["signin_p"])

    # Exec
    doc.add_page_break()
    h1(doc, t["exec_h"])
    for pp in t["exec_p"]:
        para(doc, pp)
    endpoint_line(doc, "POST", "/api/v0/execute")
    para(doc, "**" + t["exec_req_h"] + "**")
    code_block(doc, EXEC_REQ)
    para(doc, "**" + t["exec_resp_h"] + "**")
    code_block(doc, EXEC_RESP)
    add_image(doc, "01-exec.jpg", t["exec_cap"])
    note(doc, t["exec_note"])

    # Diff
    doc.add_page_break()
    h1(doc, t["diff_h"])
    para(doc, t["diff_p"][0])
    para(doc, t["diff_p"][1])
    bullets(doc, t["diff_bullets"])
    endpoint_line(doc, "POST", "/api/v0/diff")
    code_block(doc, DIFF_REQ)
    para(doc, t["diff_p2"])
    add_image(doc, "02-diff.jpg", t["diff_cap"])

    # Deploy
    doc.add_page_break()
    h1(doc, t["deploy_h"])
    for pp in t["deploy_p"]:
        para(doc, pp)
    bullets(doc, t["deploy_bullets"])
    endpoint_line(doc, "POST", "/api/v0/deploy")
    code_block(doc, DEPLOY_REQ)
    add_image(doc, "03-deploy-confirm.jpg", t["deploy_cap1"])
    add_image(doc, "04-deploy-dryrun.jpg", t["deploy_cap2"])
    note(doc, t["deploy_note"], warn=True)
    para(doc, "**" + t["deploy_flow"] + "**")

    # Topology
    doc.add_page_break()
    h1(doc, t["topo_h"])
    for pp in t["topo_p"]:
        para(doc, pp)
    bullets(doc, t["topo_bullets"])
    h2(doc, t["topo_collect_h"])
    endpoint_line(doc, "POST", "/api/v0/topology/collect")
    code_block(doc, TOPO_COLLECT_REQ)
    code_block(doc, TOPO_COLLECT_RESP)
    para(doc, t["topo_p2"])
    add_image(doc, "05-topology-graph.jpg", t["topo_cap1"])
    h2(doc, t["topo_read_h"])
    para(doc, t["topo_read_p"])
    endpoint_line(doc, "GET", "/api/v0/topology?host=core1.example.com&depth=1")
    para(doc, t["topo_p3"])
    add_image(doc, "06-topology-neighbors.jpg", t["topo_cap2"])
    add_image(doc, "07-device-neighbors.jpg", t["topo_cap3"])

    # Reference table
    doc.add_page_break()
    h1(doc, t["ref_h"])
    table = doc.add_table(rows=1, cols=3)
    table.style = "Light Grid Accent 1"
    hdr = table.rows[0].cells
    for c, key in zip(hdr, ["ref_c1", "ref_c2", "ref_c3"]):
        run = c.paragraphs[0].add_run(t[key])
        run.bold = True
    for action, method, path in t["ref_rows"]:
        cells = table.add_row().cells
        cells[0].paragraphs[0].add_run(action)
        rm = cells[1].paragraphs[0].add_run(method); rm.font.name = "Consolas"; rm.bold = True
        rp = cells[2].paragraphs[0].add_run(path); rp.font.name = "Consolas"; rp.font.size = Pt(9)

    suffix = "EN" if lang == "en" else "SR"
    out = os.path.join(OUT, f"annet-oil-web-guide-{suffix}.docx")
    doc.save(out)
    print("wrote", out)


if __name__ == "__main__":
    build("en")
    build("sr")
