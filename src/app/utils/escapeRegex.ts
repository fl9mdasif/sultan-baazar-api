/** Escape user text before using it inside a RegExp / Mongo $regex. */
export const escapeRegex = (value: string) => value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
