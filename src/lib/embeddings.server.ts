// Server-only helpers for embedding transcripts.
// Calls the Lovable AI Gateway /v1/embeddings endpoint directly.

const EMBED_MODEL = "openai/text-embedding-3-small"; // 1536 dims
const CHUNK_SIZE = 800;
const CHUNK_OVERLAP = 150;

export function chunkTranscript(text: string): string[] {
  const clean = text.replace(/\s+/g, " ").trim();
  if (!clean) return [];
  if (clean.length <= CHUNK_SIZE) return [clean];
  const chunks: string[] = [];
  let i = 0;
  while (i < clean.length) {
    const end = Math.min(i + CHUNK_SIZE, clean.length);
    let slice = clean.slice(i, end);
    // try to break on sentence/word boundary near the end
    if (end < clean.length) {
      const lastPunct = Math.max(slice.lastIndexOf(". "), slice.lastIndexOf("? "), slice.lastIndexOf("! "));
      const lastSpace = slice.lastIndexOf(" ");
      const cut = lastPunct > CHUNK_SIZE * 0.6 ? lastPunct + 1 : lastSpace > CHUNK_SIZE * 0.6 ? lastSpace : slice.length;
      slice = slice.slice(0, cut);
    }
    chunks.push(slice.trim());
    i += Math.max(slice.length - CHUNK_OVERLAP, 1);
  }
  return chunks.filter((c) => c.length > 20);
}

export async function embedTexts(apiKey: string, inputs: string[]): Promise<number[][]> {
  if (inputs.length === 0) return [];
  const res = await fetch("https://ai.gateway.lovable.dev/v1/embeddings", {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      "Lovable-API-Key": apiKey,
    },
    body: JSON.stringify({ model: EMBED_MODEL, input: inputs }),
  });
  if (!res.ok) {
    const body = await res.text();
    throw new Error(`Embedding failed (${res.status}): ${body.slice(0, 200)}`);
  }
  const json = (await res.json()) as { data: { embedding: number[]; index: number }[] };
  // ensure ordered by index
  const sorted = [...json.data].sort((a, b) => a.index - b.index);
  return sorted.map((d) => d.embedding);
}

export async function embedQuery(apiKey: string, text: string): Promise<number[]> {
  const [v] = await embedTexts(apiKey, [text]);
  return v;
}