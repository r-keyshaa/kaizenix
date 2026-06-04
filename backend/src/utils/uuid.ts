import { randomUUID } from 'crypto';

export function uuidV4(): string {
  return randomUUID();
}
