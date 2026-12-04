// Content types for the public legal pages rendered by <LegalPage>.
// A paragraph is plain text, or a list of text and link segments so a sentence
// can link to another page inline.
export type LegalLink = { label: string; to: string };
export type LegalParagraph = string | (string | LegalLink)[];
export type LegalSection = {
  title: string;
  body: LegalParagraph[];
  list?: string[];
  /** Paragraphs shown after the list. */
  afterList?: LegalParagraph[];
};
