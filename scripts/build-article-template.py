#!/usr/bin/env python3
"""Builds public/plantilla-articulos.xlsx, the file offered in "Cargar desde Excel". Standard library only.

Run it from the repository root after changing a title: python3 scripts/build-article-template.py
"""
import zipfile
from xml.sax.saxutils import escape

TITLES = [("Artículo", 38), ("Código", 18), ("Categoría", 18), ("Costo", 14), ("Precio de venta", 17), ("Stock", 10)]
HELP = [
    ("Cómo completarla", True),
    ("Completá una fila por artículo en la hoja Artículos. Solo el nombre es obligatorio.", False),
    ("Costo: lo que te cuesta a vos, en pesos o en dólares, pero todos en la misma moneda.", False),
    ("Precio de venta: si lo dejás vacío, usamos el sugerido con el recargo que definiste.", False),
    ("Stock: cuántos tenés hoy. Vacío es 0.", False),
    ("Después entrá a Inventario > Cargar desde Excel y subí este archivo. Vas a ver qué se carga antes de guardar.", False),
]
NS = "http://schemas.openxmlformats.org/spreadsheetml/2006/main"
REL = "http://schemas.openxmlformats.org/officeDocument/2006/relationships"
HEAD = '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>'


def cell(ref, text, style):
    return f'<c r="{ref}" t="inlineStr" s="{style}"><is><t>{escape(text)}</t></is></c>'


def files():
    cols = "".join(f'<col min="{i}" max="{i}" width="{w}" customWidth="1"/>' for i, (_, w) in enumerate(TITLES, 1))
    titles = "".join(cell(f"{chr(64 + i)}1", t, 1) for i, (t, _) in enumerate(TITLES, 1))
    rows = "".join(f'<row r="{i}">{cell(f"A{i}", t, 1 if bold else 2)}</row>' for i, (t, bold) in enumerate(HELP, 1))
    yield "[Content_Types].xml", (
        '<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types">'
        '<Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/>'
        '<Default Extension="xml" ContentType="application/xml"/>'
        '<Override PartName="/xl/workbook.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet.main+xml"/>'
        '<Override PartName="/xl/worksheets/sheet1.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/>'
        '<Override PartName="/xl/worksheets/sheet2.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/>'
        '<Override PartName="/xl/styles.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.styles+xml"/></Types>')
    yield "_rels/.rels", (
        '<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">'
        f'<Relationship Id="rId1" Type="{REL}/officeDocument" Target="xl/workbook.xml"/></Relationships>')
    yield "xl/workbook.xml", (
        f'<workbook xmlns="{NS}" xmlns:r="{REL}"><sheets><sheet name="Artículos" sheetId="1" r:id="rId1"/>'
        '<sheet name="Cómo completarla" sheetId="2" r:id="rId2"/></sheets></workbook>')
    yield "xl/_rels/workbook.xml.rels", (
        '<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">'
        f'<Relationship Id="rId1" Type="{REL}/worksheet" Target="worksheets/sheet1.xml"/>'
        f'<Relationship Id="rId2" Type="{REL}/worksheet" Target="worksheets/sheet2.xml"/>'
        f'<Relationship Id="rId3" Type="{REL}/styles" Target="styles.xml"/></Relationships>')
    yield "xl/styles.xml", (
        f'<styleSheet xmlns="{NS}"><fonts count="2"><font><sz val="11"/><name val="Calibri"/></font>'
        '<font><b/><sz val="11"/><name val="Calibri"/></font></fonts>'
        '<fills count="3"><fill><patternFill patternType="none"/></fill><fill><patternFill patternType="gray125"/></fill>'
        '<fill><patternFill patternType="solid"><fgColor rgb="FFFDE7D6"/></patternFill></fill></fills>'
        '<borders count="1"><border/></borders><cellStyleXfs count="1"><xf/></cellStyleXfs>'
        '<cellXfs count="3"><xf/><xf fontId="1" fillId="2" applyFont="1" applyFill="1"/>'
        '<xf applyAlignment="1"><alignment wrapText="1" vertical="top"/></xf></cellXfs></styleSheet>')
    yield "xl/worksheets/sheet1.xml", (
        f'<worksheet xmlns="{NS}"><sheetViews><sheetView workbookViewId="0"><pane ySplit="1" topLeftCell="A2" activePane="bottomLeft" state="frozen"/></sheetView></sheetViews>'
        f'<cols>{cols}</cols><sheetData><row r="1">{titles}</row></sheetData></worksheet>')
    yield "xl/worksheets/sheet2.xml", (
        f'<worksheet xmlns="{NS}"><cols><col min="1" max="1" width="90" customWidth="1"/></cols><sheetData>{rows}</sheetData></worksheet>')


with zipfile.ZipFile("public/plantilla-articulos.xlsx", "w", zipfile.ZIP_DEFLATED) as book:
    for name, content in files():
        # A fixed date keeps the file identical between runs.
        book.writestr(zipfile.ZipInfo(name, (2026, 1, 1, 0, 0, 0)), HEAD + content, zipfile.ZIP_DEFLATED)
