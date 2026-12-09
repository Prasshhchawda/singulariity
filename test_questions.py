import sys

from ask import ask
from ingest import ProjectError


SAMPLE_QUESTIONS = [
    "What is this brand's name?",
    "What products or services does the brand offer?",
    "Who is the target customer?",
    "What problem does the product solve?",
    "What are the product's key features?",
    "What price or pricing model is mentioned?",
    "Where can customers buy or access the product?",
    "What support or warranty does the brand provide?",
    "What makes this brand different from competitors?",
    "What information about the brand is not provided?",
]


def main() -> int:
    if len(sys.argv) != 2:
        print("Usage: python test_questions.py <brand-name>", file=sys.stderr)
        return 2

    brand = sys.argv[1]
    for number, question in enumerate(SAMPLE_QUESTIONS, start=1):
        print(f"\n{number}. Question: {question}")
        try:
            answer, sources = ask(brand, question)
        except ProjectError as error:
            print(f"Error: {error}", file=sys.stderr)
            return 1
        print(f"Answer: {answer}")
        print("Sources: " + (", ".join(sources) if sources else "None returned"))
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
