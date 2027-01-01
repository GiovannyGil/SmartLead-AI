import { Injectable } from '@nestjs/common';
import { randomBytes, scrypt as scryptCallback, timingSafeEqual } from 'node:crypto';
import { promisify } from 'node:util';

const scrypt = promisify(scryptCallback);
const KEY_LENGTH = 64;

@Injectable()
export class PasswordService {
  async hash(password: string): Promise<string> {
    const salt = randomBytes(16).toString('hex');
    const derived = (await scrypt(password, salt, KEY_LENGTH)) as Buffer;
    return `scrypt$${salt}$${derived.toString('hex')}`;
  }

  async verify(password: string, stored: string | null): Promise<boolean> {
    if (!stored) {
      return false;
    }
    const [scheme, salt, expectedHex] = stored.split('$');
    if (scheme !== 'scrypt' || !salt || !expectedHex) {
      return false;
    }
    try {
      const expected = Buffer.from(expectedHex, 'hex');
      const derived = (await scrypt(password, salt, expected.length)) as Buffer;
      return expected.length === derived.length && timingSafeEqual(expected, derived);
    } catch {
      return false;
    }
  }
}
