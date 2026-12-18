import words from './scowl-en-us.json';

const dictionary = new Set(words);

/** True when every alphabetic token is in the bundled SCOWL English word list. */
export function isKnownEnglishWordOrPhrase(value: string) {
  const tokens = value.toLocaleLowerCase().normalize('NFKD').replace(/\p{M}/gu, '').match(/\p{L}+/gu);
  return !!tokens?.length && tokens.every((token) => dictionary.has(token));
}
