import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import {
  fingerprintBusiness,
  normalizeBusinessName,
  normalizeDomain,
  normalizeEmail,
  normalizePhone,
  normalizeSuppressionValue,
  normalizeText,
  normalizeWebsite,
  tokenSimilarity,
} from './normalization';

describe('normalización de datos comerciales', () => {
  it('normaliza texto sin acentos ni espacios repetidos', () => {
    assert.equal(normalizeText('  Restaurante   El  Ñandú '), 'restaurante el nandu');
  });

  it('normaliza nombres comerciales quitando sufijos societarios', () => {
    assert.equal(normalizeBusinessName('Panadería La Espiga S.A.S.'), 'panaderia la espiga');
    assert.equal(normalizeBusinessName('Comercializadora XYZ Ltda'), 'comercializadora xyz');
  });

  it('normaliza teléfonos colombianos a E.164', () => {
    assert.equal(normalizePhone('300 123 4567'), '+573001234567');
    assert.equal(normalizePhone('(604) 555 1234'), '+576045551234');
    assert.equal(normalizePhone('+57 300 123 4567'), '+573001234567');
    assert.equal(normalizePhone('0057 300 123 4567'), '+573001234567');
    assert.equal(normalizePhone(''), null);
  });

  it('normaliza dominios y sitios web', () => {
    assert.equal(normalizeDomain('https://www.Ejemplo.COM/path?x=1'), 'ejemplo.com');
    assert.equal(normalizeDomain('ejemplo.com'), 'ejemplo.com');
    assert.equal(normalizeDomain('not a domain'), null);
    assert.equal(normalizeDomain('ftp://ejemplo.com'), null);
    assert.equal(normalizeWebsite('www.ejemplo.com'), 'https://ejemplo.com');
  });

  it('normaliza correos y valores de supresión', () => {
    assert.equal(normalizeEmail('  Persona@Ejemplo.COM '), 'persona@ejemplo.com');
    assert.equal(normalizeEmail('invalido'), null);
    assert.equal(
      normalizeSuppressionValue('EMAIL', 'Persona@Ejemplo.COM'),
      'persona@ejemplo.com',
    );
    assert.equal(
      normalizeSuppressionValue('DOMAIN', 'https://www.Ejemplo.com/ruta'),
      'ejemplo.com',
    );
    assert.equal(
      normalizeSuppressionValue('PHONE', '300 123 4567'),
      '+573001234567',
    );
  });

  it('calcula similitud de tokens y huellas deterministas', () => {
    assert.equal(tokenSimilarity('Panadería La Espiga', 'Panaderia la espiga'), 1);
    assert.ok(tokenSimilarity('Panadería La Espiga', 'Panadería El Trigal') < 0.6);
    assert.equal(
      fingerprintBusiness('Panadería La Espiga', 'Medellín'),
      fingerprintBusiness('PANADERIA LA ESPIGA S.A.S.', 'medellin'),
    );
    assert.notEqual(
      fingerprintBusiness('Panadería La Espiga', 'Medellín'),
      fingerprintBusiness('Panadería La Espiga', 'Bogotá'),
    );
  });
});
