import json
import shutil
import sys
import tempfile
import unittest
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
sys.path.insert(0, str(ROOT / "scripts"))

import chess  # noqa: E402

from build_positions import (  # noqa: E402
    MAX_NOTE,
    MAX_SUMMARY,
    build_gambits,
    render_js,
)
from verify_data import verify  # noqa: E402

DEFAULT_MOVES = [
    {"san": "e4"},
    {"san": "e5"},
    {"san": "d4"},
    {"san": "exd4"},
    {"san": "c3", "note": "Ofrece un segundo peón."},
    {"san": "dxc3"},
    {"san": "Bc4"},
    {"san": "cxb2"},
    {"san": "Bxb2"},
    {"san": "d5"},
    {"san": "Bxd5"},
    {"san": "Nf6"},
    {"san": "Bxf7+"},
    {"san": "Kxf7"},
    {"san": "Qxd8", "note": "Gana la dama."},
]

NON_TERMINAL_MOVES = [
    {"san": "e4", "note": "Controla el centro."},
    {"san": "e5"},
    {"san": "Nf3"},
    {"san": "Nc6"},
    {"san": "Bc4"},
    {"san": "Bc5"},
    {"san": "c3"},
    {"san": "Nf6"},
    {"san": "d4"},
]


def gambit(moves=None, **overrides):
    data = {
        "id": "mini",
        "name": "Gambito Mini",
        "side": "white",
        "opening": "Apertura mini",
        "character": "clasico",
        "level": None,
        "summary": "Una idea breve.",
        "moves": [dict(m) for m in (DEFAULT_MOVES if moves is None else moves)],
    }
    data.update(overrides)
    return data


class BuildTests(unittest.TestCase):
    def test_video_url_is_optional_and_preserved(self):
        without_video = build_gambits([gambit()])[0]
        with_video = build_gambits(
            [gambit(videoUrl="https://www.tiktok.com/@example/video/123")]
        )[0]

        self.assertIsNone(without_video["videoUrl"])
        self.assertEqual(
            with_video["videoUrl"],
            "https://www.tiktok.com/@example/video/123",
        )

    def test_invalid_video_urls_are_rejected(self):
        invalid_urls = [
            "javascript:alert(1)",
            "http://example.com/video",
            "//example.com/video",
            "https://",
            "https://user:password@example.com/video",
            "https://example.com/video path",
        ]
        for video_url in invalid_urls:
            with self.subTest(video_url=video_url):
                with self.assertRaises(ValueError):
                    build_gambits([gambit(videoUrl=video_url)])

    def test_legal_sequence_adds_initial_step_and_from_to(self):
        moves = [{"san": "e4", "note": "controla el centro"}, {"san": "e5"}]
        generated = build_gambits([gambit(moves=moves)])[0]
        steps = generated["steps"]

        self.assertEqual(len(steps), 3)
        self.assertEqual(set(steps[0]), {"san", "fen", "from", "to", "note"})
        self.assertEqual(
            steps[0],
            {
                "san": None,
                "fen": chess.STARTING_FEN,
                "from": None,
                "to": None,
                "note": None,
            },
        )
        self.assertEqual(steps[1]["san"], "e4")
        self.assertEqual((steps[1]["from"], steps[1]["to"]), ("e2", "e4"))
        self.assertEqual(steps[1]["note"], "controla el centro")
        self.assertEqual(steps[2]["san"], "e5")
        self.assertEqual((steps[2]["from"], steps[2]["to"]), ("e7", "e5"))
        self.assertIsNone(steps[2]["note"])

        board = chess.Board()
        board.push_san("e4")
        self.assertEqual(steps[1]["fen"], board.fen())
        board.push_san("e5")
        self.assertEqual(steps[2]["fen"], board.fen())

    def test_illegal_san_raises_with_gambit_and_move_context(self):
        moves = [{"san": "e4"}, {"san": "e5"}, {"san": "Bh6"}]
        with self.assertRaises(ValueError) as ctx:
            build_gambits([gambit(moves=moves)])
        message = str(ctx.exception)
        self.assertIn("mini", message)
        self.assertIn("3", message)

    def test_duplicate_ids_are_rejected(self):
        with self.assertRaises(ValueError):
            build_gambits([gambit(), gambit()])

    def test_invalid_side_character_and_level_are_rejected(self):
        cases = [
            {"side": "blancas"},
            {"character": "raro"},
            {"level": "avanzado"},
        ]
        for overrides in cases:
            with self.subTest(overrides=overrides):
                with self.assertRaises(ValueError):
                    build_gambits([gambit(**overrides)])

    def test_overlong_summary_note_and_empty_fields_are_rejected(self):
        long_note_moves = [{"san": "e4", "note": "x" * (MAX_NOTE + 1)}]
        cases = [
            {"summary": "x" * (MAX_SUMMARY + 1)},
            {"name": ""},
            {"opening": "   "},
            {"moves": []},
            {"moves": long_note_moves},
            {"moves": [{"san": "e4", "note": ""}]},
        ]
        for overrides in cases:
            with self.subTest(overrides=list(overrides)):
                with self.assertRaises(ValueError):
                    build_gambits([gambit(**overrides)])

    def test_render_js_round_trips_generated_data(self):
        generated = build_gambits([gambit()])
        js = render_js(generated)

        self.assertTrue(js.startswith("// Generated by"))
        body = js.split("\n", 1)[1].strip()
        self.assertTrue(body.startswith("window.GAMBITS = "))
        self.assertTrue(body.endswith(";"))
        payload = body[len("window.GAMBITS = "):].rstrip(";")
        self.assertEqual(json.loads(payload), generated)


class VerifyTests(unittest.TestCase):
    def setUp(self):
        self.tmp = Path(tempfile.mkdtemp())
        self.addCleanup(shutil.rmtree, self.tmp)
        self.source = self.tmp / "gambits.json"
        self.generated = self.tmp / "gambits.js"

    def write_valid(self, source):
        self.source.write_text(json.dumps(source, ensure_ascii=False), encoding="utf-8")
        self.generated.write_text(render_js(build_gambits(source)), encoding="utf-8")

    def test_verify_accepts_consistent_dataset(self):
        self.write_valid([gambit()])
        errors = verify(self.source, self.generated, expected_ids=("mini",))
        self.assertEqual(errors, [])

    def test_verify_detects_stale_generated_file(self):
        self.write_valid([gambit()])
        self.generated.write_text(
            self.generated.read_text(encoding="utf-8") + " ", encoding="utf-8"
        )
        errors = verify(self.source, self.generated, expected_ids=("mini",))
        self.assertEqual(len(errors), 1)
        self.assertIn("desactualizado", errors[0])

    def test_verify_reports_wrong_inventory(self):
        self.write_valid([gambit()])
        errors = verify(
            self.source, self.generated, expected_ids=("mini", "otro")
        )
        self.assertTrue(errors)
        self.assertIn("otro", " ".join(errors))

    def test_verify_enforces_ply_range_and_note_count(self):
        self.write_valid([gambit(moves=[{"san": "e4"}, {"san": "e5"}])])
        errors = verify(self.source, self.generated, expected_ids=("mini",))
        joined = " ".join(errors)
        self.assertIn("9", joined)
        self.assertIn("nota", joined.lower())

    def test_verify_reports_illegal_source_without_raising(self):
        self.source.write_text(
            json.dumps([gambit(moves=[{"san": "e4"}, {"san": "e5"}, {"san": "Bh6"}])]),
            encoding="utf-8",
        )
        self.generated.write_text("", encoding="utf-8")
        errors = verify(self.source, self.generated, expected_ids=("mini",))
        self.assertTrue(errors)
        self.assertIn("ilegal", " ".join(errors))

    def test_verify_requires_checkmate_or_material_advantage(self):
        self.write_valid([gambit(moves=NON_TERMINAL_MOVES)])
        errors = verify(self.source, self.generated, expected_ids=("mini",))
        joined = " ".join(errors)
        self.assertIn("ventaja material", joined)
        self.assertIn("captura", joined)

    def test_verify_rejects_advantage_not_ending_in_capture(self):
        moves = [dict(move) for move in DEFAULT_MOVES] + [{"san": "Kg6"}]
        self.write_valid([gambit(moves=moves)])
        errors = verify(self.source, self.generated, expected_ids=("mini",))
        joined = " ".join(errors)
        self.assertIn("último movimiento", joined)
        self.assertIn("captura", joined)
        self.assertNotIn("ventaja material", joined)

    def test_verify_rejects_capture_with_insufficient_advantage(self):
        moves = [dict(move) for move in NON_TERMINAL_MOVES] + [{"san": "Nxe4"}]
        self.write_valid([gambit(moves=moves)])
        errors = verify(self.source, self.generated, expected_ids=("mini",))
        joined = " ".join(errors)
        self.assertIn("ventaja material", joined)
        self.assertNotIn("último movimiento", joined)


if __name__ == "__main__":
    unittest.main()
