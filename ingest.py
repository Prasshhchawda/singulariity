import json
import math
import sys
import time
from pathlib import Path
from typing import Any

from dotenv import dotenv_values
from google import genai


PROJECT_ROOT = Path(__file__).resolve().parent
CLIENTS_DIR = PROJECT_ROOT / "clients"
STORES_FILE = PROJECT_ROOT / "stores.json"
SUPPORTED_EXTENSIONS = {".txt", ".md", ".pdf"}
POLL_INTERVAL_SECONDS = 5
MAX_WORDS_PER_CHUNK = 100


class ProjectError(Exception):
    """An expected error that can be shown directly to the user."""


def load_api_key() -> str:
    env_values = dotenv_values(PROJECT_ROOT / ".env")
    api_key = env_values.get("GEMINI_API_KEY")
    if not api_key or not api_key.strip():
        raise ProjectError(
            "Missing GEMINI_API_KEY. Add GEMINI_API_KEY=... to the project .env file."
        )
    return api_key.strip()


def client_folder(brand: str) -> Path:
    if not brand or Path(brand).name != brand or brand in {".", ".."}:
        raise ProjectError("Use a client name that matches a folder directly under clients/.")

    folder = CLIENTS_DIR / brand
    if not folder.is_dir():
        raise ProjectError(f"Client folder not found: clients/{brand}/")
    return folder


def load_stores() -> dict[str, str]:
    if not STORES_FILE.exists():
        return {}
    try:
        stores = json.loads(STORES_FILE.read_text(encoding="utf-8"))
    except (OSError, json.JSONDecodeError) as error:
        raise ProjectError(f"Could not read stores.json: {error}") from error
    if not isinstance(stores, dict) or any(
        not isinstance(brand, str) or not isinstance(name, str)
        for brand, name in stores.items()
    ):
        raise ProjectError("stores.json must be a JSON object mapping client names to store names.")
    if len(set(stores.values())) != len(stores):
        raise ProjectError(
            "Each client must have a separate File Search store; duplicate store names were found in stores.json."
        )
    return stores


def save_stores(stores: dict[str, str]) -> None:
    try:
        STORES_FILE.write_text(
            json.dumps(stores, indent=2, ensure_ascii=False) + "\n",
            encoding="utf-8",
        )
    except OSError as error:
        raise ProjectError(f"Could not save stores.json: {error}") from error


def wait_for_indexing(client: Any, operation: Any, filename: str) -> None:
    while not operation.done:
        time.sleep(POLL_INTERVAL_SECONDS)
        operation = client.operations.get(operation)

    if getattr(operation, "error", None):
        raise ProjectError(f"Indexing failed for {filename}: {operation.error}")


def expected_chunk_count(path: Path) -> int | None:
    if path.suffix.lower() == ".pdf":
        return None

    try:
        word_count = len(path.read_text(encoding="utf-8").split())
    except (OSError, UnicodeError) as error:
        raise ProjectError(f"Could not read {path.name} to determine its chunk count: {error}") from error
    if word_count == 0:
        raise ProjectError(f"File is empty: {path.name}")
    return math.ceil(word_count / MAX_WORDS_PER_CHUNK)


def describe_chunks(chunk_count: int | None) -> str:
    if chunk_count is None:
        return "chunks: not exposed by the File Search API for PDFs"
    return f"expected chunks: {chunk_count} (configured whitespace chunking)"


def ingest(brand: str) -> None:
    folder = client_folder(brand)
    files = sorted(
        path for path in folder.rglob("*")
        if path.is_file() and path.suffix.lower() in SUPPORTED_EXTENSIONS
    )
    if not files:
        raise ProjectError(
            f"No .txt, .md, or .pdf files found in clients/{brand}/."
        )

    file_chunk_counts = {
        path: expected_chunk_count(path)
        for path in files
    }

    api_client = genai.Client(api_key=load_api_key())
    stores = load_stores()
    store_name = stores.get(brand)
    if store_name:
        existing_names = {
            getattr(document, "display_name", None)
            for document in api_client.file_search_stores.documents.list(parent=store_name)
        }
        print(f"Using existing File Search store for {brand}: {store_name}")
    else:
        store = api_client.file_search_stores.create(
            config={"display_name": f"{brand}-file-search"}
        )
        store_name = store.name
        existing_names = set()
        print(f"Created File Search store for {brand}: {store_name}")

    added = 0
    for path in files:
        display_name = path.relative_to(folder).as_posix()
        if display_name in existing_names:
            print(
                f"Already indexed, skipping: {display_name} "
                f"({describe_chunks(file_chunk_counts[path])})"
            )
            continue

        operation = api_client.file_search_stores.upload_to_file_search_store(
            file=str(path),
            file_search_store_name=store_name,
            config={
                "display_name": display_name,
                "chunking_config": {
                    "white_space_config": {
                        "max_tokens_per_chunk": MAX_WORDS_PER_CHUNK,
                        "max_overlap_tokens": 0,
                    }
                },
            },
        )
        wait_for_indexing(api_client, operation, display_name)
        existing_names.add(display_name)
        added += 1
        print(f"Indexed: {display_name} ({describe_chunks(file_chunk_counts[path])})")

    if brand not in stores:
        stores[brand] = store_name
        save_stores(stores)

    print(f"Done. Added {added} file(s) to {brand}'s store.")


def main() -> int:
    if len(sys.argv) != 2:
        print("Usage: python ingest.py <brand-name>", file=sys.stderr)
        return 2
    try:
        ingest(sys.argv[1])
    except ProjectError as error:
        print(f"Error: {error}", file=sys.stderr)
        return 1
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
