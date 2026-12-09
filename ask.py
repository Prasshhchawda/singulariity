import sys
from pathlib import Path

from google import genai
from google.genai import types

from ingest import ProjectError, load_api_key, load_stores


MODEL_NAME = "gemini-3.5-flash-lite"
SYSTEM_INSTRUCTION = (
    "You are the product manager for this brand. Answer only from the provided "
    "files. If the answer isn't in them, say you don't have that information."
)


def ask(brand: str, question: str) -> tuple[str, list[str]]:
    stores = load_stores()
    store_name = stores.get(brand)
    if not store_name:
        raise ProjectError(
            f"Unknown client '{brand}'. Run 'python ingest.py {brand}' after adding its files."
        )
    if not question.strip():
        raise ProjectError("Question cannot be empty.")

    client = genai.Client(api_key=load_api_key())
    response = client.models.generate_content(
        model=MODEL_NAME,
        contents=question,
        config=types.GenerateContentConfig(
            system_instruction=SYSTEM_INSTRUCTION,
            tools=[
                types.Tool(
                    file_search=types.FileSearch(
                        file_search_store_names=[store_name]
                    )
                )
            ],
        ),
    )
    if response.text is None:
        raise ProjectError("Gemini returned no answer text.")

    source_names: list[str] = []
    candidates = response.candidates or []
    if candidates:
        grounding_metadata = candidates[0].grounding_metadata
        if grounding_metadata:
            for chunk in grounding_metadata.grounding_chunks or []:
                context = chunk.retrieved_context
                if context and context.title and context.title not in source_names:
                    source_names.append(Path(context.title).name)

    return response.text, source_names


def main() -> int:
    if len(sys.argv) != 3:
        print('Usage: python ask.py <brand-name> "your question"', file=sys.stderr)
        return 2
    try:
        answer, sources = ask(sys.argv[1], sys.argv[2])
    except ProjectError as error:
        print(f"Error: {error}", file=sys.stderr)
        return 1

    print(f"Answer: {answer}")
    print("Sources: " + (", ".join(sources) if sources else "None returned"))
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
