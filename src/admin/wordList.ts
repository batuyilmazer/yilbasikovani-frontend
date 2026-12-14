/** An answer with its alternative spellings, as `POST /admin/games/topics/:id/words` takes it (backend #36). */
export interface WordEntry {
  word: string;
  aliases: string[];
}

/** What adding words reports. Servers before #36 send only `added` and `skipped`. */
export interface AddWordsResult {
  added: number;
  skipped?: number;
  aliasesAdded?: number;
  /** Spellings that were answers of their own and became aliases. */
  converted?: string[];
  /** Spellings that could not be linked. */
  conflicts?: string[];
}

const clean = (text: string) => text.trim().replace(/\s+/g, ' ');
const split = (text: string) => text.split(/[,;]+/).map(clean).filter(Boolean);

/**
 * Reads the pasted list: `Cevap = alternatif, alternatif` on one line links the spellings to the
 * answer; any other line is plain words, separated like the backend does.
 */
export function parseWordList(text: string): (string | WordEntry)[] {
  return text.split('\n').flatMap((line): (string | WordEntry)[] => {
    const at = line.indexOf('=');
    if (at < 0) return split(line);
    const word = clean(line.slice(0, at));
    const aliases = split(line.slice(at + 1));
    if (!word) return aliases;
    return aliases.length ? [{ word, aliases }] : [word];
  });
}

export const hasAliases = (entries: (string | WordEntry)[]) =>
  entries.some((entry) => typeof entry !== 'string');

/** The request body for a pasted list; a list without aliases stays text, which older servers take too. */
export function wordListBody(text: string): { text: string } | { words: (string | WordEntry)[] } {
  const entries = parseWordList(text);
  return hasAliases(entries) ? { words: entries } : { text };
}

export function describeAdded(result: AddWordsResult): string {
  const aliases = result.aliasesAdded ? ` ve ${result.aliasesAdded} alternatif` : '';
  const parts = [`${result.added} kelime${aliases} eklendi`];
  // Giving an existing answer new aliases also counts as a skipped word; that is not worth a warning.
  if (result.skipped && !result.aliasesAdded)
    parts.push(`${result.skipped} kelime eklenmedi (zaten var ya da geçersiz)`);
  if (result.converted?.length) parts.push(`alternatife çevrilen: ${result.converted.join(', ')}`);
  if (result.conflicts?.length) parts.push(`bağlanamayan: ${result.conflicts.join(', ')}`);
  return `${parts.join('; ')}.`;
}

export function describeRemoved(result: { removed?: number; aliasesRemoved?: number }): string {
  const aliases = result.aliasesRemoved ? ` ve ${result.aliasesRemoved} alternatif` : '';
  return `${result.removed ?? 0} kelime${aliases} silindi.`;
}
