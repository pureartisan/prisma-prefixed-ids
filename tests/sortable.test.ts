import { jest } from "@jest/globals";

jest.mock("nanoid", () => ({ customAlphabet: jest.fn() }));

import {
  createSortableIdGenerator,
  sortableIdGenerator,
} from "../src/index";

const BODY = /^[0-9a-hjkmnp-tv-z]{26}$/;

describe("sortableIdGenerator", () => {
  it("produces <prefix>_<26 char lowercase crockford base32>", () => {
    const id = sortableIdGenerator("usr");
    expect(id.startsWith("usr_")).toBe(true);
    expect(id.slice(4)).toMatch(BODY);
  });

  it("encodes the timestamp in the first 10 characters", () => {
    const gen = createSortableIdGenerator({ now: () => 0 });
    expect(gen("x").slice(2, 12)).toBe("0000000000");
    const gen2 = createSortableIdGenerator({ now: () => 32 });
    expect(gen2("x").slice(2, 12)).toBe("0000000010");
  });

  it("sorts chronologically across milliseconds", () => {
    let t = 1_700_000_000_000;
    const gen = createSortableIdGenerator({ now: () => t });
    const ids: string[] = [];
    for (let i = 0; i < 50; i++) {
      ids.push(gen("pst"));
      t += 1 + (i % 7) * 1000;
    }
    expect([...ids].sort()).toEqual(ids);
  });

  it("is strictly increasing within the same millisecond", () => {
    const gen = createSortableIdGenerator({ now: () => 1_700_000_000_000 });
    const ids = Array.from({ length: 1000 }, () => gen("pst"));
    expect([...ids].sort()).toEqual(ids);
    expect(new Set(ids).size).toBe(ids.length);
  });

  it("does not go backwards when the clock does", () => {
    let t = 1_700_000_000_000;
    const gen = createSortableIdGenerator({ now: () => t });
    const a = gen("pst");
    t -= 5000;
    const b = gen("pst");
    expect(b > a).toBe(true);
  });

  it("carries into the next millisecond if the random part overflows", () => {
    const spy = jest
      .spyOn(globalThis.crypto, "getRandomValues")
      .mockImplementation(((arr: Uint8Array) => {
        arr.fill(31);
        return arr;
      }) as any);
    try {
      const gen = createSortableIdGenerator({ now: () => 1_700_000_000_000 });
      const a = gen("pst");
      const b = gen("pst");
      expect(b > a).toBe(true);
      expect(b.slice(-16)).toBe("z".repeat(16));
    } finally {
      spy.mockRestore();
    }
  });

  it("keeps generators independent", () => {
    const a = createSortableIdGenerator({ now: () => 1 });
    const b = createSortableIdGenerator({ now: () => 1 });
    expect(a("x")).not.toBe(b("x"));
  });
});
