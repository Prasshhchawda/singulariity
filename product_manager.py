import argparse
import sys
from pathlib import Path

from dotenv import dotenv_values
from google import genai
from google.genai import types


PROJECT_ROOT = Path(__file__).resolve().parent
MODEL_NAME = "gemini-3.5-flash-lite"
KNOWLEDGE_FILES = (
    "product.md",
    "customers.md",
    "roadmap.md",
    "metrics.md",
    "decisions.md",
)


class ProductManagerError(Exception):
    """An expected setup or response error that can be shown to the user."""


def read_required_file(path: Path, project_root: Path) -> str:
    try:
        content = path.read_text(encoding="utf-8").strip()
    except OSError as error:
        relative_path = path.relative_to(project_root)
        raise ProductManagerError(f"Could not read {relative_path}: {error}") from error
    if not content:
        raise ProductManagerError(f"Required file is empty: {path.relative_to(project_root)}")
    return content


def load_system_prompt(project_root: Path = PROJECT_ROOT) -> str:
    return read_required_file(project_root / "prompts" / "system.md", project_root)


def load_request_context(project_root: Path = PROJECT_ROOT) -> str:
    sections = [
        ("Examples", project_root / "prompts" / "examples.md"),
        *(
            (f"Knowledge: {Path(filename).stem}", project_root / "knowledge" / filename)
            for filename in KNOWLEDGE_FILES
        ),
        ("Memory notes", project_root / "memory" / "notes.md"),
    ]
    return "\n\n".join(
        f"## {title}\n\n{read_required_file(path, project_root)}"
        for title, path in sections
    )


def load_api_key(project_root: Path = PROJECT_ROOT) -> str:
    env_values = dotenv_values(project_root / ".env")
    api_key = env_values.get("GEMINI_API_KEY")
    if not api_key or not api_key.strip():
        raise ProductManagerError(
            "Missing GEMINI_API_KEY. Add GEMINI_API_KEY=... to the project .env file."
        )
    return api_key.strip()


def ask_product_manager(question: str, project_root: Path = PROJECT_ROOT) -> str:
    if not question.strip():
        raise ProductManagerError("Question cannot be empty.")

    client = genai.Client(api_key=load_api_key(project_root))
    response = client.models.generate_content(
        model=MODEL_NAME,
        contents=(
            f"{load_request_context(project_root)}\n\n"
            f"## Product manager request\n\n{question.strip()}"
        ),
        config=types.GenerateContentConfig(
            system_instruction=load_system_prompt(project_root),
        ),
    )
    if response.text is None:
        raise ProductManagerError("Gemini returned no answer text.")
    return response.text


def main() -> int:
    parser = argparse.ArgumentParser(description="Ask the sample AI product manager")
    parser.add_argument("question", help="A product question or task")
    args = parser.parse_args()

    try:
        answer = ask_product_manager(args.question)
    except ProductManagerError as error:
        print(f"Error: {error}", file=sys.stderr)
        return 1

    print(answer)
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
