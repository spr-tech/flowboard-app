/**
 * JSON-LD (JSON for Linked Data): a schema.org description of the page for search engines, in a
 * script tag. "<" is escaped so no value could ever close the script tag early; JSON parsers read
 * "\u003c" back as "<".
 */
export function JsonLd({ data }: { data: Record<string, unknown> }) {
  const json = JSON.stringify(data).replace(/</g, "\\u003c");
  return <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: json }} />;
}
