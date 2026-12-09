import argparse
import sys

from ask import ask
from ingest import ProjectError, ingest


def main() -> int:
    parser = argparse.ArgumentParser(description="Client-isolated Gemini File Search RAG")
    commands = parser.add_subparsers(dest="command", required=True)

    ingest_parser = commands.add_parser("ingest", help="Index a client's files")
    ingest_parser.add_argument("brand")

    ask_parser = commands.add_parser("ask", help="Ask questions about a client's files")
    ask_parser.add_argument("brand")
    ask_parser.add_argument("question")

    args = parser.parse_args()
    try:
        if args.command == "ingest":
            ingest(args.brand)
        else:
            answer, sources = ask(args.brand, args.question)
            print(f"Answer: {answer}")
            print("Sources: " + (", ".join(sources) if sources else "None returned"))
    except ProjectError as error:
        print(f"Error: {error}", file=sys.stderr)
        return 1
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
