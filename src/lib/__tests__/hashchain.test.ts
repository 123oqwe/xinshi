import { describe, it, expect } from "vitest";
import { computeDecisionHash, generateApiKey, hashApiKey, verifyChain, GENESIS_HASH } from "../hashchain";

describe("hashchain", () => {
  it("computes deterministic hash for same input", () => {
    const content = {
      assistantId: "a1",
      decisionType: "purchase",
      inputData: "{}",
      reasoningSummary: "test",
      outputResult: "{}",
      timestamp: "2026-01-01T00:00:00.000Z",
    };
    const h1 = computeDecisionHash(GENESIS_HASH, content);
    const h2 = computeDecisionHash(GENESIS_HASH, content);
    expect(h1).toBe(h2);
    expect(h1).toHaveLength(64);
  });

  it("produces different hash for different content", () => {
    const c1 = { assistantId: "a1", decisionType: "x", inputData: "{}", reasoningSummary: "a", outputResult: "{}", timestamp: "t1" };
    const c2 = { assistantId: "a1", decisionType: "x", inputData: "{}", reasoningSummary: "b", outputResult: "{}", timestamp: "t1" };
    expect(computeDecisionHash(GENESIS_HASH, c1)).not.toBe(computeDecisionHash(GENESIS_HASH, c2));
  });

  it("produces different hash for different prevHash", () => {
    const c = { assistantId: "a1", decisionType: "x", inputData: "{}", reasoningSummary: "a", outputResult: "{}", timestamp: "t1" };
    expect(computeDecisionHash("aaa", c)).not.toBe(computeDecisionHash("bbb", c));
  });

  it("generates API key with xs_ prefix", () => {
    const key = generateApiKey();
    expect(key).toMatch(/^xs_[0-9a-f]{48}$/);
  });

  it("generates unique API keys", () => {
    const k1 = generateApiKey();
    const k2 = generateApiKey();
    expect(k1).not.toBe(k2);
  });

  it("hashes API key deterministically", () => {
    const key = "xs_test123";
    expect(hashApiKey(key)).toBe(hashApiKey(key));
    expect(hashApiKey(key)).not.toBe(key);
    expect(hashApiKey(key)).toHaveLength(64);
  });
});

describe("verifyChain", () => {
  const makeContent = (i: number) => ({
    assistantId: "a1",
    decisionType: "purchase",
    inputData: `{"i":${i}}`,
    reasoningSummary: `reason ${i}`,
    outputResult: "{}",
    timestamp: new Date(Date.UTC(2026, 0, i + 1)).toISOString(),
  });

  it("validates a correct chain", () => {
    const d1Hash = computeDecisionHash(GENESIS_HASH, makeContent(0));
    const d2Hash = computeDecisionHash(d1Hash, makeContent(1));
    const d3Hash = computeDecisionHash(d2Hash, makeContent(2));

    const chain = [
      { ...makeContent(0), hash: d1Hash, prevHash: GENESIS_HASH },
      { ...makeContent(1), hash: d2Hash, prevHash: d1Hash },
      { ...makeContent(2), hash: d3Hash, prevHash: d2Hash },
    ];

    const result = verifyChain(chain);
    expect(result.valid).toBe(true);
    expect(result.brokenAt).toBeNull();
  });

  it("detects broken prevHash link", () => {
    const d1Hash = computeDecisionHash(GENESIS_HASH, makeContent(0));
    const d2Hash = computeDecisionHash(d1Hash, makeContent(1));

    const chain = [
      { ...makeContent(0), hash: d1Hash, prevHash: GENESIS_HASH },
      { ...makeContent(1), hash: d2Hash, prevHash: "wronghash" },
    ];

    const result = verifyChain(chain);
    expect(result.valid).toBe(false);
    expect(result.brokenAt).toBe(1);
  });

  it("detects tampered content", () => {
    const d1Hash = computeDecisionHash(GENESIS_HASH, makeContent(0));
    const d2Hash = computeDecisionHash(d1Hash, makeContent(1));

    const chain = [
      { ...makeContent(0), hash: d1Hash, prevHash: GENESIS_HASH },
      { ...makeContent(1), hash: d2Hash, prevHash: d1Hash },
    ];

    // Tamper with first decision's content
    chain[0].inputData = '{"tampered":true}';

    const result = verifyChain(chain);
    expect(result.valid).toBe(false);
    expect(result.brokenAt).toBe(0);
  });

  it("validates empty chain", () => {
    const result = verifyChain([]);
    expect(result.valid).toBe(true);
    expect(result.brokenAt).toBeNull();
  });
});
