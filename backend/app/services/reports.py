"""CSV, JSON and PDF exports of a stored analysis.

The PDF writer is a small dependency-free implementation that lays out text
with the built-in Helvetica fonts.
"""

from __future__ import annotations

import io
import textwrap

import pandas as pd

from app.schemas import FairnessAnalysis, GroupMetric

VERDICT_LABELS = {
    "fair": "Within threshold",
    "potential_bias": "Potential bias",
    "insufficient_data": "Insufficient data",
}


def _groups_frame(groups: list[GroupMetric], scope: str) -> pd.DataFrame:
    frame = pd.DataFrame([g.model_dump() for g in groups])
    frame.insert(0, "scope", scope)
    return frame


def to_csv(analysis: FairnessAnalysis) -> bytes:
    frames = [_groups_frame(analysis.groups, analysis.group_column)]
    if analysis.intersectional:
        frames.append(_groups_frame(analysis.intersectional.groups, " x ".join(analysis.intersectional.columns)))
    buffer = io.StringIO()
    pd.concat(frames, ignore_index=True).to_csv(buffer, index=False)
    return buffer.getvalue().encode("utf-8")


def to_json(analysis: FairnessAnalysis) -> bytes:
    return analysis.model_dump_json(indent=2).encode("utf-8")


def _pct(value: float | None) -> str:
    return "-" if value is None else f"{value * 100:.1f}%"


def _escape(text: str) -> str:
    return text.replace("\\", "\\\\").replace("(", "\\(").replace(")", "\\)")


def _report_lines(analysis: FairnessAnalysis) -> list[tuple[str, str]]:
    """Returns (style, text) pairs. Styles: title, heading, body, mono."""
    lines: list[tuple[str, str]] = [
        ("title", "FairLens fairness report"),
        ("body", f"Dataset: {analysis.dataset_name}"),
        ("body", f"Created: {analysis.created_at}   Rows: {analysis.row_count:,}"),
        ("body", f"Group column: {analysis.group_column}   Reference group: {analysis.reference_group}"),
        ("body", f"Favorable decision: {analysis.config.decision_column} = {analysis.config.positive_decision}"),
        ("body", f"Favorable outcome: {analysis.config.outcome_column} = {analysis.config.positive_outcome}"),
        ("heading", "Result"),
        ("body", f"Verdict: {VERDICT_LABELS[analysis.verdict]}"),
        (
            "body",
            f"Fairness ratio: {analysis.disparate_impact_ratio:.2f} "
            f"(threshold {analysis.fairness_threshold:.2f}, four-fifths rule)",
        ),
    ]

    def group_table(groups: list[GroupMetric]) -> None:
        lines.append(("mono", f"{'Group':<28}{'Rows':>8}{'Approval':>10}{'Ratio':>8}{'Error':>8}{'FPR':>8}{'FNR':>8}"))
        for g in groups:
            name = (g.group[:25] + "...") if len(g.group) > 28 else g.group
            flag = " *" if g.small_sample else ""
            lines.append(
                (
                    "mono",
                    f"{name:<28}{g.count:>8,}{_pct(g.approval_rate):>10}{g.ratio_to_reference:>8.2f}"
                    f"{_pct(g.error_rate):>8}{_pct(g.false_positive_rate):>8}{_pct(g.false_negative_rate):>8}{flag}",
                )
            )
        lines.append(("body", f"* fewer than {analysis.min_sample_size} rows (small sample)"))

    lines.append(("heading", "Group metrics"))
    group_table(analysis.groups)

    if analysis.intersectional:
        lines.append(("heading", f"Intersectional groups ({' x '.join(analysis.intersectional.columns)})"))
        group_table(analysis.intersectional.groups)

    if analysis.warnings:
        lines.append(("heading", "Warnings"))
        for warning in analysis.warnings:
            lines.append(("body", f"[{warning.level.upper()}] {warning.title}: {warning.message}"))

    lines.append(("heading", "In plain English"))
    for explanation in analysis.explanations:
        lines.append(("body", f"{explanation.title}: {explanation.body}"))

    return lines


def to_pdf(analysis: FairnessAnalysis) -> bytes:
    page_width, page_height, margin = 612, 792, 54
    styles = {
        "title": ("F2", 18, 28, 70),
        "heading": ("F2", 12, 24, 80),
        "body": ("F1", 10, 14, 100),
        "mono": ("F3", 8, 11, 120),
    }

    pages: list[list[str]] = [[]]
    y = page_height - margin
    for style, text in _report_lines(analysis):
        font, size, leading, width = styles[style]
        wrapped = textwrap.wrap(text, width=width) if style != "mono" else [text]
        for line in wrapped or [""]:
            if y - leading < margin:
                pages.append([])
                y = page_height - margin
            y -= leading
            pages[-1].append(f"BT /{font} {size} Tf {margin} {y} Td ({_escape(line)}) Tj ET")

    objects: list[bytes] = []

    def add(body: str | bytes) -> int:
        objects.append(body.encode("cp1252", errors="replace") if isinstance(body, str) else body)
        return len(objects)

    fonts = {
        "F1": add("<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica /Encoding /WinAnsiEncoding >>"),
        "F2": add("<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica-Bold /Encoding /WinAnsiEncoding >>"),
        "F3": add("<< /Type /Font /Subtype /Type1 /BaseFont /Courier /Encoding /WinAnsiEncoding >>"),
    }
    font_refs = " ".join(f"/{name} {num} 0 R" for name, num in fonts.items())
    pages_index = len(objects) + 1
    objects.append(b"")  # placeholder for the page tree

    page_refs = []
    for commands in pages:
        stream = "\n".join(commands).encode("cp1252", errors="replace")
        content = add(b"<< /Length %d >>\nstream\n" % len(stream) + stream + b"\nendstream")
        page_refs.append(
            add(
                f"<< /Type /Page /Parent {pages_index} 0 R /MediaBox [0 0 {page_width} {page_height}] "
                f"/Resources << /Font << {font_refs} >> >> /Contents {content} 0 R >>"
            )
        )
    kids = " ".join(f"{ref} 0 R" for ref in page_refs)
    objects[pages_index - 1] = f"<< /Type /Pages /Kids [{kids}] /Count {len(page_refs)} >>".encode()
    catalog = add(f"<< /Type /Catalog /Pages {pages_index} 0 R >>")

    out = io.BytesIO()
    out.write(b"%PDF-1.4\n%\xe2\xe3\xcf\xd3\n")
    offsets = []
    for number, body in enumerate(objects, start=1):
        offsets.append(out.tell())
        out.write(f"{number} 0 obj\n".encode() + body + b"\nendobj\n")
    xref = out.tell()
    out.write(f"xref\n0 {len(objects) + 1}\n0000000000 65535 f \n".encode())
    for offset in offsets:
        out.write(f"{offset:010d} 00000 n \n".encode())
    out.write(f"trailer\n<< /Size {len(objects) + 1} /Root {catalog} 0 R >>\nstartxref\n{xref}\n%%EOF\n".encode())
    return out.getvalue()
