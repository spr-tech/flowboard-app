// The first character a person sees, not the first UTF-16 code unit: "😀 emoji project" → "😀",
// "🇳🇬 Lagos" → "🇳🇬" (a flag is two code points), "e\u0301" → "é". charAt(0) and str[0] cut
// such characters in half and show a broken box (QA1 B5).
const segmenter = typeof Intl !== "undefined" && "Segmenter" in Intl ? new Intl.Segmenter() : null;

export function firstCharacter(text: string): string {
  const trimmed = text.trim();
  if (!trimmed) return "";
  if (segmenter) return segmenter.segment(trimmed)[Symbol.iterator]().next().value?.segment ?? "";
  return Array.from(trimmed)[0] ?? "";
}
