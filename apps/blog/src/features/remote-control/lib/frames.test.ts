import { describe, expect, it } from 'vitest';
import { FrameJoiner, splitFrames } from './frames';

describe('remote frames', () => {
  it('sends a short message as one frame', () => {
    const frames = splitFrames('abc');
    expect(frames).toHaveLength(1);
    expect(new FrameJoiner().push(frames[0])).toBe('abc');
  });

  it('joins a long message from frames that arrive out of order', () => {
    const payload = 'x'.repeat(25) + 'y'.repeat(7);
    const frames = splitFrames(payload, 10);
    expect(frames).toHaveLength(4);
    const joiner = new FrameJoiner();
    expect(joiner.push(frames[2])).toBeNull();
    expect(joiner.push(frames[0])).toBeNull();
    expect(joiner.push(frames[3])).toBeNull();
    expect(joiner.push(frames[1])).toBe(payload);
  });

  it('drops a message whose frames stopped arriving', () => {
    const joiner = new FrameJoiner();
    const [first, second] = splitFrames('abcdefgh', 4);
    expect(joiner.push(first, 0)).toBeNull();
    const [later] = splitFrames('z');
    joiner.push(later, 60_000);
    expect(joiner.push(second, 60_000)).toBeNull();
  });

  it('rejects text that is not a frame', () => {
    expect(() => new FrameJoiner().push('not a frame')).toThrow(TypeError);
    expect(() => new FrameJoiner().push('id.2.2.abc')).toThrow(TypeError);
  });
});
