"""
The image inventory as a spreadsheet the client's team can mark up.

Reads `inventory.json`, written by `build_image_inventory.mjs`, and writes
`Mahua Resorts - website images.xlsx` beside it. Run the two in order:

    node scripts/build_image_inventory.mjs
    python scripts/build_image_inventory_xlsx.py

Written for Mahua Resorts' own review rather than for us: the columns are
placement and description, not ids and encodes, and the last two are blank for
them to fill in.

Every figure in it is literal data read off the built site. The one formula is
the tally on the read-me sheet, which is deliberately live so it keeps count as
they work; LibreOffice is not installed on this machine, so it carries no cached
value and fills in the moment the file is opened in Excel.
"""

from __future__ import annotations

import json
import sys
from pathlib import Path

from openpyxl import Workbook
from openpyxl.styles import Alignment, Border, Font, PatternFill, Side
from openpyxl.utils import get_column_letter
from openpyxl.worksheet.datavalidation import DataValidation

ROOT = Path(__file__).resolve().parent.parent
OUT_DIR = ROOT / (sys.argv[1] if len(sys.argv) > 1 else "Mahua-Website-Images")
DATA = OUT_DIR / "inventory.json"
XLSX = OUT_DIR / "Mahua Resorts - website images.xlsx"

# The brand's own colours, so the sheet does not arrive looking like a database.
INK = "FF31402C"
CREAM = "FFF1E9D7"
CREAM_DEEP = "FFE9DFC8"
GOLD_TEXT = "FF7A5C18"
DIM = "FF5A5240"

HEAD = Font(name="Arial", size=10, bold=True, color="FFFFFFFF")
BODY = Font(name="Arial", size=10, color=INK)
LINK = Font(name="Arial", size=10, color=GOLD_TEXT, underline="single")
MUTED = Font(name="Arial", size=10, color=DIM, italic=True)
TITLE = Font(name="Arial", size=14, bold=True, color=INK)
HEAD_FILL = PatternFill("solid", fgColor=INK)
BAND = PatternFill("solid", fgColor=CREAM)
EDIT_FILL = PatternFill("solid", fgColor="FFFFF2CC")
THIN = Side(style="thin", color="FFD8CDB4")
BOX = Border(left=THIN, right=THIN, top=THIN, bottom=THIN)
WRAP = Alignment(vertical="top", wrap_text=True)
TOP = Alignment(vertical="top")


def write_header(ws, headers, widths, row=1):
    for i, (name, width) in enumerate(zip(headers, widths), start=1):
        c = ws.cell(row=row, column=i, value=name)
        c.font = HEAD
        c.fill = HEAD_FILL
        c.alignment = Alignment(vertical="center", wrap_text=True)
        c.border = BOX
        ws.column_dimensions[get_column_letter(i)].width = width
    ws.row_dimensions[row].height = 30


def style_row(ws, row, cols, band=False):
    for i in range(1, cols + 1):
        c = ws.cell(row=row, column=i)
        if c.font is None or c.font.color is None or c.font.color.rgb != GOLD_TEXT:
            c.font = BODY
        c.alignment = WRAP
        c.border = BOX
        if band:
            c.fill = BAND


def main() -> None:
    if not DATA.exists():
        raise SystemExit(f"No {DATA} — run scripts/build_image_inventory.mjs first.")

    data = json.loads(DATA.read_text(encoding="utf8"))
    rows = data["rows"]
    empty = data["emptySections"]
    unused = data["unused"]

    photos = [r for r in rows if r["kind"] == "Photograph"]
    art = [r for r in rows if r["kind"] != "Photograph"]

    wb = Workbook()

    # ---------------------------------------------------------------- read me
    ws = wb.active
    ws.title = "Start here"
    ws.sheet_view.showGridLines = False
    ws.column_dimensions["A"].width = 3
    ws.column_dimensions["B"].width = 34
    ws.column_dimensions["C"].width = 86

    def say(row, label, text, *, font=BODY):
        b = ws.cell(row=row, column=2, value=label)
        b.font = Font(name="Arial", size=10, bold=True, color=INK)
        b.alignment = TOP
        c = ws.cell(row=row, column=3, value=text)
        c.font = font
        c.alignment = WRAP

    t = ws.cell(row=2, column=2, value="Mahua Resorts — every image on the website")
    t.font = TITLE
    ws.cell(row=3, column=2, value=f"Prepared {data['generated'][:10]}").font = MUTED

    say(5, "What this is", "Every photograph, logo and drawing currently on the three pages of the new "
                          "website, with where each one sits. The folders beside this file hold the "
                          "full-size picture, arranged by page and section in the order you scroll past them.")
    say(7, "What to do", "Go through the 'Images on the site' sheet. In the two yellow columns, mark "
                         "whether a picture should be replaced and say anything you want about it. "
                         "Nothing else needs filling in.")
    say(9, "How to type it", "In 'Replace?' choose Yes, No or Not sure from the drop-down. "
                             "In 'Notes' write plainly, for example: Too dark, and the room looks smaller "
                             "than it is — we have a better shot from March.")
    say(11, "Opening a picture", "Click the blue-brown link in the 'Picture file' column and it opens from "
                                 "the folder next to this file. Keep this spreadsheet inside the "
                                 "Mahua-Website-Images folder or those links stop working.")

    say(13, "The other sheets", "")
    ws.cell(row=14, column=3, value="Sections with no photograph — three parts of each lodge page carry no "
                                    "picture at all. Worth knowing before you ask where they are.").font = BODY
    ws.cell(row=14, column=3).alignment = WRAP
    ws.cell(row=15, column=3, value="Pictures not currently used — photographs already prepared and sitting on "
                                    "the site's server, but not placed on any page. If something needs "
                                    "replacing, look here first: these need no new photography.").font = BODY
    ws.cell(row=15, column=3).alignment = WRAP
    ws.cell(row=16, column=3, value="Logos and drawings — the flower, the wordmark, the leaf. Artwork rather "
                                    "than photography, so judged differently.").font = BODY
    ws.cell(row=16, column=3).alignment = WRAP

    say(18, "Counts", "")
    counts = [
        ("Photographs on the site (distinct)", len({r["id"] for r in photos})),
        ("Times a photograph is placed", len(photos)),
        ("Logos and drawings", len(art)),
        ("Photographs prepared but not used", len(unused)),
        ("Sections carrying no photograph", len(empty)),
    ]
    r = 19
    for label, value in counts:
        ws.cell(row=r, column=2, value=label).font = BODY
        ws.cell(row=r, column=2).alignment = TOP
        v = ws.cell(row=r, column=3, value=value)
        v.font = Font(name="Arial", size=10, bold=True, color=INK)
        r += 1

    # The one live formula: it keeps count as they work, so it is meant to be a
    # formula rather than a number. It has no stored value until Excel opens the
    # file — see this module's docstring.
    ws.cell(row=r + 1, column=2, value="Marked for replacing so far").font = Font(
        name="Arial", size=10, bold=True, color=INK
    )
    f = ws.cell(row=r + 1, column=3, value='=COUNTIF(\'Images on the site\'!K:K,"Yes")')
    f.font = Font(name="Arial", size=10, bold=True, color=GOLD_TEXT)
    ws.cell(row=r + 2, column=3, value="(fills in once you open this in Excel and start marking)").font = MUTED

    say(r + 4, "Where the numbers come from",
        "Read directly off the built website by scripts/build_image_inventory.mjs, not typed by hand. "
        "Re-running it after any change to the photographs regenerates both the folders and this file.")

    # ------------------------------------------------- the inventory itself
    ws = wb.create_sheet("Images on the site")
    headers = [
        "Page", "Section", "No.", "Picture file", "What it shows",
        "Original size", "Size shown on site", "Also opens larger",
        "Open the picture", "See it on the site", "Replace?", "Notes",
    ]
    widths = [14, 26, 5, 34, 46, 14, 16, 15, 16, 16, 12, 40]
    write_header(ws, headers, widths)

    order = {"Home": 0, "Mahua Vann": 1, "Mahua Tola": 2, "Every page": 3}
    photos_sorted = sorted(
        rows, key=lambda r: (order.get(r["page"], 9), r["sectionOrder"], r["positionOnPage"])
    )

    row = 2
    last_page = None
    for r_ in photos_sorted:
        band = r_["page"] != last_page
        last_page = r_["page"]

        full = (
            f'{r_["fullWidth"]} × {r_["fullHeight"]}'
            if r_.get("fullWidth") else "—"
        )
        shown = f'{r_["shownWidth"]} × {r_["shownHeight"]}' if r_["shownWidth"] else "hidden until opened"

        # A photograph drawn wider than its own file looks soft. This is the
        # measurable version of "is the picture good enough", and it is the one
        # judgement the sheet makes for them.
        soft = bool(r_.get("fullWidth")) and r_["shownWidth"] > r_["fullWidth"]

        ws.cell(row=row, column=1, value=r_["page"])
        ws.cell(row=row, column=2, value=r_["section"])
        ws.cell(row=row, column=3, value=r_["positionOnPage"] or "")
        ws.cell(row=row, column=4, value=Path(r_["file"]).name)
        ws.cell(row=row, column=5, value=r_["description"])
        ws.cell(row=row, column=6, value=full)
        ws.cell(row=row, column=7, value=shown + ("  ⚠ shown larger than the file" if soft else ""))
        ws.cell(row=row, column=8, value="Yes — click to enlarge" if r_.get("alsoOpensLarger") else "")

        # A relative link, so it resolves wherever the folder is unzipped.
        openc = ws.cell(row=row, column=9, value="Open")
        openc.hyperlink = r_["file"].replace("\\", "/")
        openc.font = LINK

        sitec = ws.cell(row=row, column=10, value="On the site")
        sitec.hyperlink = r_["pageUrl"]
        sitec.font = LINK

        style_row(ws, row, len(headers), band=band)
        for col in (11, 12):
            c = ws.cell(row=row, column=col)
            c.fill = EDIT_FILL
        row += 1

    last = row - 1
    dv = DataValidation(type="list", formula1='"Yes,No,Not sure"', allow_blank=True)
    dv.prompt = "Should this picture be replaced?"
    dv.promptTitle = "Replace?"
    ws.add_data_validation(dv)
    dv.add(f"K2:K{last}")

    ws.freeze_panes = "C2"
    ws.auto_filter.ref = f"A1:L{last}"

    # ------------------------------------------- sections with no photograph
    ws = wb.create_sheet("Sections with no photo")
    write_header(ws, ["Page", "Section", "Heading on the page", "Why there is no photograph"],
                 [16, 24, 44, 60])
    row = 2
    for e in empty:
        ws.cell(row=row, column=1, value=e["page"])
        ws.cell(row=row, column=2, value=e["section"])
        ws.cell(row=row, column=3, value=e.get("heading", ""))
        ws.cell(row=row, column=4, value=e["note"])
        style_row(ws, row, 4)
        row += 1
    ws.freeze_panes = "A2"

    # --------------------------------------------------- the unused pool
    ws = wb.create_sheet("Pictures not currently used")
    note = ws.cell(row=1, column=1,
                   value="Already prepared and on the server, but not placed on any page. "
                         "If a picture needs replacing, something here may do the job with no new photography.")
    note.font = MUTED
    note.alignment = WRAP
    ws.merge_cells("A1:F1")
    ws.row_dimensions[1].height = 28
    write_header(ws, ["Picture file", "What it shows", "Size", "Shape", "Group", "Open the picture"],
                 [30, 54, 14, 12, 16, 16], row=2)
    row = 3
    for u in sorted(unused, key=lambda x: (x["category"], x["id"])):
        ws.cell(row=row, column=1, value=f'{u["id"]}.jpg')
        ws.cell(row=row, column=2, value=u["description"])
        ws.cell(row=row, column=3, value=f'{u["fullWidth"]} × {u["fullHeight"]}')
        ws.cell(row=row, column=4, value=u["orientation"])
        ws.cell(row=row, column=5, value=u["category"])
        c = ws.cell(row=row, column=6, value="Open")
        c.hyperlink = u["file"].replace("\\", "/")
        c.font = LINK
        style_row(ws, row, 6)
        row += 1
    ws.freeze_panes = "A3"
    ws.auto_filter.ref = f"A2:F{row - 1}"

    wb.save(XLSX)
    print(f"Wrote {XLSX}")
    print(f"  {len(photos_sorted)} rows on 'Images on the site'")
    print(f"  {len(empty)} sections with no photograph")
    print(f"  {len(unused)} unused pictures")


if __name__ == "__main__":
    main()
