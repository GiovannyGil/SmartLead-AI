import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { scoreBusinessDuplicate } from './deduplication.service';

describe('puntuación de posibles duplicados', () => {
  it('detecta duplicados por dominio y nombre similar', () => {
    const result = scoreBusinessDuplicate(
      {
        name: 'Panadería La Espiga',
        domain: 'https://www.laespiga.co',
        phones: ['300 123 4567'],
        city: 'Medellín',
      },
      {
        name: 'PANADERIA LA ESPIGA S.A.S.',
        domain: 'laespiga.co',
        phones: ['+573001234567'],
        city: 'medellin',
      },
    );
    assert.ok(result.score >= 0.9);
    assert.ok(result.reasons.some((reason) => reason.includes('Dominio')));
    assert.ok(result.reasons.some((reason) => reason.includes('Teléfono')));
    assert.ok(result.reasons.some((reason) => reason.includes('Nombre')));
  });

  it('no marca como duplicados negocios distintos', () => {
    const result = scoreBusinessDuplicate(
      {
        name: 'Panadería La Espiga',
        domain: 'laespiga.co',
        phones: ['3001234567'],
        city: 'Medellín',
      },
      {
        name: 'Taller Mecánico El Rápido',
        domain: 'elrapido.co',
        phones: ['3119998888'],
        city: 'Bogotá',
      },
    );
    assert.ok(result.score < 0.4);
  });

  it('reconoce coincidencia por correo aunque el nombre difiera', () => {
    const result = scoreBusinessDuplicate(
      {
        name: 'Espiga Centro',
        emails: ['Contacto@LaEspiga.co'],
        city: 'Medellín',
      },
      {
        name: 'Panadería La Espiga',
        emails: ['contacto@laespiga.co'],
        city: 'Medellín',
      },
    );
    assert.ok(result.reasons.some((reason) => reason.includes('Correo')));
    assert.ok(result.score >= 0.5);
  });
});
