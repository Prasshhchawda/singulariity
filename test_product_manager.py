import tempfile
import unittest
from pathlib import Path
from types import SimpleNamespace
from unittest.mock import patch

from product_manager import (
    MODEL_NAME,
    ProductManagerError,
    ask_product_manager,
    load_request_context,
    load_system_prompt,
)


class ProductManagerContextTests(unittest.TestCase):
    def write_context_files(self, root):
        (root / "prompts").mkdir()
        (root / "knowledge").mkdir()
        (root / "memory").mkdir()
        (root / "prompts" / "system.md").write_text("system prompt", encoding="utf-8")
        (root / "prompts" / "examples.md").write_text("example", encoding="utf-8")
        for filename in (
            "product.md",
            "customers.md",
            "roadmap.md",
            "metrics.md",
            "decisions.md",
        ):
            (root / "knowledge" / filename).write_text(filename, encoding="utf-8")
        (root / "memory" / "notes.md").write_text("notes", encoding="utf-8")

    def test_load_request_context_includes_all_required_files(self):
        with tempfile.TemporaryDirectory() as directory:
            root = Path(directory)
            self.write_context_files(root)

            context = load_request_context(root)

        expected_sections = (
            "example",
            "product.md",
            "customers.md",
            "roadmap.md",
            "metrics.md",
            "decisions.md",
            "notes",
        )
        for expected in expected_sections:
            with self.subTest(expected=expected):
                self.assertIn(expected, context)

    def test_missing_required_context_file_is_reported(self):
        with tempfile.TemporaryDirectory() as directory:
            root = Path(directory)
            (root / "prompts").mkdir()
            (root / "prompts" / "examples.md").write_text("example", encoding="utf-8")

            with self.assertRaisesRegex(ProductManagerError, "Could not read"):
                load_request_context(root)

    def test_request_sends_prompt_and_full_context_to_gemini(self):
        with tempfile.TemporaryDirectory() as directory:
            root = Path(directory)
            self.write_context_files(root)

            with (
                patch("product_manager.load_api_key", return_value="test-api-key"),
                patch("product_manager.genai.Client") as gemini_client,
            ):
                gemini_client.return_value.models.generate_content.return_value = (
                    SimpleNamespace(text="Recommendation")
                )

                answer = ask_product_manager("What next?", root)

        self.assertEqual(answer, "Recommendation")
        call_kwargs = gemini_client.return_value.models.generate_content.call_args.kwargs
        self.assertEqual(call_kwargs["model"], MODEL_NAME)
        self.assertEqual(call_kwargs["config"].system_instruction, "system prompt")
        for expected in (
            "example",
            "product.md",
            "customers.md",
            "roadmap.md",
            "metrics.md",
            "decisions.md",
            "notes",
            "What next?",
        ):
            with self.subTest(expected=expected):
                self.assertIn(expected, call_kwargs["contents"])

    def test_load_system_prompt_reads_existing_prompt_file(self):
        with tempfile.TemporaryDirectory() as directory:
            root = Path(directory)
            (root / "prompts").mkdir()
            (root / "prompts" / "system.md").write_text("PM system prompt", encoding="utf-8")

            self.assertEqual(load_system_prompt(root), "PM system prompt")


if __name__ == "__main__":
    unittest.main()
