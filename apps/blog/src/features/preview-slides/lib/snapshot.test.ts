import { describe, expect, it } from 'vitest';
import { dedent } from './snapshot';

describe('speaker notes', () => {
  it('keeps the Markdown written inside an indented aside', () => {
    expect(dedent('\n      First **point**.\n\n      - one\n        - nested\n    ')).toBe('First **point**.\n\n- one\n  - nested');
  });
});
