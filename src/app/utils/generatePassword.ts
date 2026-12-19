import { randomInt } from 'crypto';

// No look-alike characters (0/O, 1/l/I) so the password is easy to read from an email.
const ALPHABET = 'ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnpqrstuvwxyz23456789';

export const generatePassword = (length = 10) => {
  let password = '';
  for (let i = 0; i < length; i += 1) password += ALPHABET[randomInt(ALPHABET.length)];
  return password;
};
