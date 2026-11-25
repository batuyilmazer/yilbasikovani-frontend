export const MATCH_SIGNATURE_LENGTH = 15;

// Sorts multi-select answer codes before they are joined into the signature.
// Note: localeCompare without an explicit locale follows the browser's default locale.
const sortSelectedOptions = (options: string[]): string[] => {
  return [...options].sort((a, b) => a.localeCompare(b));
};

/**
 * Builds the 15-character matchSignature:
 * [sorted multi-select codes] + [single-choice option numbers] + ['0' filler].
 */
export const generateMatchSignature = (
  multiSelectAnswers: string[],
  singleChoiceAnswers: number[]
): string => {
  const multiSelectPart = sortSelectedOptions(multiSelectAnswers).join('');
  const singleChoicePart = singleChoiceAnswers.map((a) => String(a)).join('');
  const signature = multiSelectPart + singleChoicePart;

  if (signature.length > MATCH_SIGNATURE_LENGTH) {
    // Should never happen if validation is correct
    console.error('Match signature exceeds 15 characters:', {
      multiSelectPart,
      singleChoicePart,
    });
    return signature.slice(0, MATCH_SIGNATURE_LENGTH);
  }

  return signature.padEnd(MATCH_SIGNATURE_LENGTH, '0');
};

/** Splits a full name: the last word is the last name, the rest is the first name. */
export const parseFullName = (name: string): { firstName: string; lastName: string } => {
  const parts = name.trim().split(/\s+/);
  if (parts.length === 1) {
    return { firstName: parts[0], lastName: '' };
  }
  const lastName = parts.pop() || '';
  return { firstName: parts.join(' '), lastName };
};
