import { slugify } from 'transliteration';

export const toSlug = (text: string) => slugify(text).slice(0, 100) || 'item';