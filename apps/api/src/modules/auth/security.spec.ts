import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { UnauthorizedException } from '@nestjs/common';
import type { ConfigService } from '@nestjs/config';
import { PasswordService } from './password.service';
import { TokenService } from './token.service';

function configWith(secret: string): ConfigService {
  return {
    getOrThrow: (key: string) => {
      if (key === 'JWT_SECRET') return secret;
      throw new Error(`Missing ${key}`);
    },
    get: (key: string, fallback: unknown) =>
      key === 'SESSION_TTL_HOURS' ? 8 : fallback,
  } as unknown as ConfigService;
}

describe('seguridad de autenticación', () => {
  it('hashea contraseñas con scrypt y verifica correctamente', async () => {
    const passwords = new PasswordService();
    const hash = await passwords.hash('ClaveSegura123');
    assert.ok(hash.startsWith('scrypt$'));
    assert.notEqual(hash, 'ClaveSegura123');
    assert.equal(await passwords.verify('ClaveSegura123', hash), true);
    assert.equal(await passwords.verify('OtraClave', hash), false);
    assert.equal(await passwords.verify('ClaveSegura123', null), false);
    assert.equal(await passwords.verify('ClaveSegura123', 'formato$invalido$x'), false);
  });

  it('firma y verifica tokens de sesión, y rechaza manipulación', () => {
    const tokens = new TokenService(configWith('secreto-de-prueba-con-mas-de-32-caracteres!!'));
    const { token, expiresAt } = tokens.sign({
      id: 'user-1',
      email: 'admin@example.com',
      name: 'Admin',
      role: 'ADMIN',
    });
    assert.ok(expiresAt.getTime() > Date.now());
    const payload = tokens.verify(token);
    assert.equal(payload.sub, 'user-1');
    assert.equal(payload.role, 'ADMIN');

    const [header, body, signature] = token.split('.');
    const tampered = `${header}.${body}.x${(signature ?? '').slice(1)}`;
    assert.throws(() => tokens.verify(tampered), UnauthorizedException);

    const other = new TokenService(configWith('otro-secreto-distinto-con-mas-de-32-caracteres'));
    assert.throws(() => other.verify(token), UnauthorizedException);
    assert.throws(() => tokens.verify('no-es-un-token'), UnauthorizedException);
  });

  it('rechaza tokens expirados', () => {
    const config = configWith('secreto-de-prueba-con-mas-de-32-caracteres!!');
    const tokens = new TokenService(config);
    const originalNow = Date.now;
    const { token } = tokens.sign({
      id: 'user-1',
      email: 'admin@example.com',
      name: null,
      role: 'ANALYST',
    });
    try {
      const future = originalNow() + 9 * 60 * 60 * 1000;
      Date.now = () => future;
      assert.throws(() => tokens.verify(token), UnauthorizedException);
    } finally {
      Date.now = originalNow;
    }
  });
});
