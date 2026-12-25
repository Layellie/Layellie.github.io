import { describe, expect, it } from "vitest";
import { createTurn } from "../../src/site/laptop/turn.js";

const FRAME = 1 / 60;
const run = (turn, seconds, held = false, still = false) => {
  let moving = false;
  for (let t = 0; t < seconds; t += FRAME) moving = turn.step(FRAME, held, still);
  return moving;
};

describe("turning the planet by hand", () => {
  it("drifts at its own speed until someone touches it", () => {
    const turn = createTurn(1, { drift: 0.06 });
    expect(run(turn, 10)).toBe(false);
    expect(turn.angle).toBeCloseTo(1.6, 1);
  });

  it("follows the pointer exactly while held, then slows back to its own speed", () => {
    const turn = createTurn(0, { drift: 0.06 });
    for (let i = 0; i < 10; i++) {
      turn.add(0.05);
      expect(turn.step(FRAME, true, false)).toBe(true);
    }
    expect(turn.angle).toBeCloseTo(0.5);
    expect(turn.step(FRAME, false, false)).toBe(true); // savrulur
    expect(turn.angle).toBeGreaterThan(0.52);
    expect(run(turn, 5)).toBe(false);
  });

  it("does not fly off after being held still", () => {
    const turn = createTurn(0);
    turn.add(1);
    run(turn, 1, true);
    turn.step(FRAME, false, false);
    expect(turn.angle).toBeCloseTo(1, 3);
  });

  it("turns by about the asked angle on a key press", () => {
    const turn = createTurn(0);
    turn.add(0.3);
    run(turn, 5);
    expect(turn.angle).toBeCloseTo(0.3, 1);
  });

  it("moves only as much as asked when motion is off", () => {
    const turn = createTurn(0, { drift: 0.06 });
    turn.add(0.3);
    expect(turn.step(FRAME, false, true)).toBe(true);
    expect(run(turn, 3, false, true)).toBe(false);
    expect(turn.angle).toBeCloseTo(0.3);
  });

  it("stops at its limit", () => {
    const turn = createTurn(0, { limit: 1.1 });
    turn.add(-5);
    turn.step(FRAME, true, false);
    expect(turn.angle).toBe(-1.1);
    run(turn, 1);
    expect(turn.angle).toBeCloseTo(-1.1);
  });
});
