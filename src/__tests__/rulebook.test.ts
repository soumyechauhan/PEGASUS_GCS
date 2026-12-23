import { describe, it, expect } from 'vitest';
import { DUMMY_OBJECTS, ISDC_RULES, POINTS, phaseDurationSec } from '../data/rulebook';
import { compassPoint, toLocalMetres } from '../utils/units';

describe('ISDC 2027 rulebook constants', () => {
  it('uses the rulebook altitude and distance limits', () => {
    expect(ISDC_RULES.maxAltFt).toBe(25);
    expect(ISDC_RULES.maxBaseDistM).toBe(500);
    expect(ISDC_RULES.maxInterventions).toBe(1);
  });

  it('adds up to 500 points', () => {
    expect(POINTS.sddr + POINTS.science + POINTS.technology + POINTS.pima).toBe(POINTS.total);
  });

  it('times each phase per the rulebook', () => {
    expect(phaseDurationSec('setup', 'science')).toBe(600);
    expect(phaseDurationSec('mission', 'science')).toBe(600);
    expect(phaseDurationSec('mission', 'technology')).toBe(900);
  });

  it('keeps every vicinity object inside the 50 m survey radius', () => {
    for (const o of DUMMY_OBJECTS) expect(o.rangeM).toBeLessThanOrEqual(ISDC_RULES.vicinityRadiusM);
  });
});

describe('geo helpers', () => {
  it('converts lat/lon offsets to local metres', () => {
    const p = toLocalMetres(28.7505 + 0.0001, 77.118, 28.7505, 77.118);
    expect(p.x).toBeCloseTo(0, 5);
    expect(p.y).toBeCloseTo(11.13, 1);
  });

  it('names compass points', () => {
    expect(compassPoint(0)).toBe('N');
    expect(compassPoint(87)).toBe('E');
    expect(compassPoint(359)).toBe('N');
    expect(compassPoint(-90)).toBe('W');
  });
});
