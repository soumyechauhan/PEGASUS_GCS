import { describe, it, expect } from 'vitest';
import { evaluateThreshold, formatAltitude, formatDurationMinSec, formatMMSS } from '../utils/units';

describe('PEGASUS GCS unit helpers', () => {
  it('formats altitude in ft or m', () => {
    expect(formatAltitude(25, 'm')).toBe('7.62 m');
    expect(formatAltitude(18.1, 'ft')).toBe('18.1 ft');
  });

  it('evaluates three-level limits', () => {
    expect(evaluateThreshold(18.1, 22.5, 25)).toBe('normal');
    expect(evaluateThreshold(23.0, 22.5, 25)).toBe('warning');
    expect(evaluateThreshold(25.2, 22.5, 25)).toBe('critical');
  });

  it('formats mission countdown and flight duration', () => {
    expect(formatMMSS(600)).toBe('10:00');
    expect(formatDurationMinSec(30)).toBe('0m 30s');
  });
});
