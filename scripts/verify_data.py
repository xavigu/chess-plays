#!/usr/bin/env python3
"""Validate data/gambits.json and check that gambits.js matches the generated output."""

from __future__ import annotations

import sys
from pathlib import Path

import chess

from build_positions import (
    EXPECTED_IDS,
    OUT_PATH,
    SOURCE_PATH,
    build_gambits,
    load_source,
    render_js,
)

MATERIAL_VALUES = {
    chess.PAWN: 1,
    chess.KNIGHT: 3,
    chess.BISHOP: 3,
    chess.ROOK: 5,
    chess.QUEEN: 9,
    chess.KING: 0,
}
MIN_MOVES = 9
MAX_MOVES = 60
MIN_NOTES = 1
MAX_NOTES = 4
MIN_ADVANTAGE = 3


def verify(
    source: Path = SOURCE_PATH,
    generated: Path = OUT_PATH,
    expected_ids=EXPECTED_IDS,
) -> list[str]:
    errors: list[str] = []

    try:
        raw = load_source(source)
        gambits = build_gambits(raw)
    except (OSError, ValueError) as exc:
        return [str(exc)]

    actual_ids = [gambit["id"] for gambit in gambits]
    if actual_ids != list(expected_ids):
        missing = [gid for gid in expected_ids if gid not in actual_ids]
        extra = [gid for gid in actual_ids if gid not in expected_ids]
        if missing:
            errors.append("Inventario incorrecto: faltan " + ", ".join(missing))
        if extra:
            errors.append("Inventario incorrecto: sobran " + ", ".join(extra))
        if not missing and not extra:
            errors.append(
                "Inventario incorrecto: orden esperado " + ", ".join(expected_ids)
            )

    for gambit in gambits:
        gid = gambit["id"]
        steps = gambit["steps"]
        plies = len(steps) - 1
        if not MIN_MOVES <= plies <= MAX_MOVES:
            errors.append(
                f"{gid}: tiene {plies} movimientos; se esperan entre {MIN_MOVES} y {MAX_MOVES}"
            )

        notes = sum(1 for step in steps[1:] if step["note"])
        if not MIN_NOTES <= notes <= MAX_NOTES:
            errors.append(
                f"{gid}: tiene {notes} notas; se esperan entre {MIN_NOTES} y {MAX_NOTES}"
            )

        for index, step in enumerate(steps):
            try:
                chess.Board(step["fen"])
            except ValueError as exc:
                errors.append(f"{gid}: FEN inválido en el paso {index}: {exc}")

        final_board = chess.Board(steps[-1]["fen"])
        gambit_color = chess.WHITE if gambit["side"] == "white" else chess.BLACK
        if final_board.is_checkmate():
            if final_board.turn == gambit_color:
                errors.append(
                    f"{gid}: el bando del gambit recibe jaque mate en la posición final"
                )
        elif final_board.is_game_over():
            errors.append(f"{gid}: la posición final es tablas, no un cierre válido")
        else:
            advantage = sum(
                MATERIAL_VALUES[piece.piece_type]
                * (1 if piece.color == gambit_color else -1)
                for piece in final_board.piece_map().values()
            )
            if advantage < MIN_ADVANTAGE:
                errors.append(
                    f"{gid}: la posición final no es jaque mate ni tiene ventaja material "
                    f"de al menos +{MIN_ADVANTAGE} para el bando del gambit ({advantage:+d})"
                )
            last_san = steps[-1]["san"] or ""
            if "x" not in last_san:
                errors.append(
                    f"{gid}: si la línea no termina en jaque mate, el último movimiento "
                    "debe ser una captura"
                )

    generated_path = Path(generated)
    if not generated_path.is_file():
        errors.append(
            f"{generated_path.name} no existe; ejecuta: .venv/bin/python scripts/build_positions.py"
        )
    else:
        expected_text = render_js(gambits)
        if generated_path.read_text(encoding="utf-8") != expected_text:
            errors.append(
                f"{generated_path.name} está desactualizado; ejecuta: "
                ".venv/bin/python scripts/build_positions.py"
            )

    return errors


def main() -> None:
    errors = verify()
    if errors:
        for error in errors:
            print(f"ERROR: {error}", file=sys.stderr)
        raise SystemExit(1)

    gambits = build_gambits(load_source(SOURCE_PATH))
    moves = sum(len(gambit["steps"]) - 1 for gambit in gambits)
    print(
        f"OK: {len(gambits)} gambits, {moves} movimientos, datos y gambits.js coherentes"
    )


if __name__ == "__main__":
    main()
