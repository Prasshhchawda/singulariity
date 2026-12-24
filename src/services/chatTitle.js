const ignoredTitleWords = new Set([
  "a",
  "about",
  "an",
  "and",
  "are",
  "can",
  "could",
  "for",
  "from",
  "help",
  "how",
  "i",
  "in",
  "is",
  "it",
  "me",
  "my",
  "of",
  "on",
  "our",
  "please",
  "should",
  "the",
  "to",
  "what",
  "when",
  "where",
  "which",
  "who",
  "why",
  "with",
  "would",
  "you",
]);

function titleCase(words) {
  return words
    .map((word) => word.charAt(0).toLocaleUpperCase() + word.slice(1))
    .join(" ");
}

export function createLocalConversationTitle(message) {
  const words = message.match(/[\p{L}\p{N}]+(?:['’-][\p{L}\p{N}]+)*/gu) || [];
  const usefulWords = words.filter(
    (word) => !ignoredTitleWords.has(word.toLocaleLowerCase()),
  );
  const selectedWords = (usefulWords.length >= 3 ? usefulWords : words).slice(0, 6);

  if (selectedWords.length < 3) {
    const topic = selectedWords.length ? selectedWords : ["New", "Topic"];
    return titleCase(["Quick", ...topic, "Discussion"]).slice(0, 80);
  }

  return titleCase(selectedWords).slice(0, 80);
}

export function normalizeGeneratedTitle(value) {
  if (typeof value !== "string") return null;

  const title = value
    .replace(/^\s*(?:title\s*:\s*)/i, "")
    .replace(/[\r\n]+/g, " ")
    .replace(/^["'`]+|["'`]+$/g, "")
    .replace(/\s+/g, " ")
    .replace(/[.!?]+$/, "")
    .trim();
  const wordCount = title ? title.split(/\s+/).length : 0;

  if (
    wordCount < 3 ||
    wordCount > 6 ||
    /^(?:new chat|ai conversation)$/i.test(title)
  ) {
    return null;
  }

  return title.slice(0, 80);
}
