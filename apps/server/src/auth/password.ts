import { randomBytes, scrypt, timingSafeEqual } from "node:crypto";
import { promisify } from "node:util";

const derive = promisify(scrypt);

export const passwordPolicy = {
  minLength: 8,
  maxLength: 128,
} as const;

export type PasswordPolicyError =
  | "length"
  | "uppercase"
  | "lowercase"
  | "number"
  | "special"
  | "ascii"
  | "whitespace";

export function validatePasswordPolicy(
  password: string,
): PasswordPolicyError | null {
  if (
    password.length < passwordPolicy.minLength ||
    password.length > passwordPolicy.maxLength
  )
    return "length";
  if (/\s/.test(password)) return "whitespace";
  if (!/^[\x21-\x7E]+$/.test(password)) return "ascii";
  if (!/[A-Z]/.test(password)) return "uppercase";
  if (!/[a-z]/.test(password)) return "lowercase";
  if (!/[0-9]/.test(password)) return "number";
  if (!/[^A-Za-z0-9]/.test(password)) return "special";
  return null;
}
export async function hashPassword(password: string) {
  const salt = randomBytes(16).toString("hex");
  const key = (await derive(password, salt, 64)) as Buffer;
  return `${salt}:${key.toString("hex")}`;
}
export async function verifyPassword(password: string, hash: string) {
  const [salt, storedKey] = hash.split(":");
  const key = (await derive(password, salt, 64)) as Buffer;
  return timingSafeEqual(key, Buffer.from(storedKey, "hex"));
}
