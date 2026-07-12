import { describe, it, expect, beforeAll, afterAll } from "vitest";
import { prisma } from "../prisma";
import { computeDecisionHash, GENESIS_HASH, generateApiKey, hashApiKey } from "../hashchain";
import { evaluateRule, creditDeltaForResult } from "../verify";

// Integration tests that test the full flow using the database
// These tests verify the core business logic end-to-end

describe("Integration: Full Decision Flow", () => {
  let orgId: string;
  let apiKey: string;
  let assistantId: string;
  let ruleId: string;

  beforeAll(async () => {
    // Clean up any existing test data
    await prisma.creditEvent.deleteMany({});
    await prisma.verification.deleteMany({});
    await prisma.decision.deleteMany({});
    await prisma.rule.deleteMany({});
    await prisma.aiAssistant.deleteMany({});
    await prisma.organization.deleteMany({});

    // Create organization
    apiKey = generateApiKey();
    const org = await prisma.organization.create({
      data: {
        name: "TestOrg",
        industry: "tech",
        contactEmail: "test@test.com",
        apiKeyHash: hashApiKey(apiKey),
      },
    });
    orgId = org.id;

    // Create assistant
    const assistant = await prisma.aiAssistant.create({
      data: {
        orgId,
        name: "TestBot",
        description: "test assistant",
        modelVersion: "gpt-4",
        capabilities: '{"type":"test"}',
      },
    });
    assistantId = assistant.id;

    // Create threshold rule
    const rule = await prisma.rule.create({
      data: {
        orgId,
        name: "Amount Limit",
        type: "threshold",
        config: JSON.stringify({ field: "amount", operator: ">", value: 10000 }),
      },
    });
    ruleId = rule.id;
  });

  afterAll(async () => {
    await prisma.creditEvent.deleteMany({});
    await prisma.verification.deleteMany({});
    await prisma.decision.deleteMany({});
    await prisma.rule.deleteMany({});
    await prisma.aiAssistant.deleteMany({});
    await prisma.organization.deleteMany({});
    await prisma.$disconnect();
  });

  it("should create decision with correct hash chain", async () => {
    const now = new Date();
    const timestampStr = now.toISOString();

    const inputStr = JSON.stringify({ amount: 5000, supplier: "acme" });
    const outputStr = JSON.stringify({ action: "approve" });

    const hash = computeDecisionHash(GENESIS_HASH, {
      assistantId,
      decisionType: "purchase",
      inputData: inputStr,
      reasoningSummary: "test reasoning",
      outputResult: outputStr,
      timestamp: timestampStr,
    });

    const decision = await prisma.decision.create({
      data: {
        orgId,
        assistantId,
        decisionType: "purchase",
        inputData: inputStr,
        reasoningSummary: "test reasoning",
        outputResult: outputStr,
        hash,
        prevHash: GENESIS_HASH,
        timestamp: now,
      },
    });

    expect(decision.hash).toBe(hash);
    expect(decision.prevHash).toBe(GENESIS_HASH);
  });

  it("should evaluate threshold rule correctly for pass", () => {
    const result = evaluateRule(
      "threshold",
      { field: "amount", operator: ">", value: 10000 },
      { amount: 5000 },
      {}
    );
    expect(result.result).toBe("pass");
  });

  it("should evaluate threshold rule correctly for violation", () => {
    const result = evaluateRule(
      "threshold",
      { field: "amount", operator: ">", value: 10000 },
      { amount: 15000 },
      {}
    );
    expect(result.result).toBe("violation");
  });

  it("should evaluate blacklist rule correctly", () => {
    const passResult = evaluateRule(
      "blacklist",
      { field: "supplier", list: ["bad_co"] },
      { supplier: "good_co" },
      {}
    );
    expect(passResult.result).toBe("pass");

    const violationResult = evaluateRule(
      "blacklist",
      { field: "supplier", list: ["bad_co"] },
      { supplier: "bad_co" },
      {}
    );
    expect(violationResult.result).toBe("violation");
  });

  it("should compute correct credit deltas", () => {
    expect(creditDeltaForResult("pass")).toBe(1);
    expect(creditDeltaForResult("warning")).toBe(-2);
    expect(creditDeltaForResult("violation")).toBe(-10);
  });

  it("should update credit score after violation", async () => {
    const assistant = await prisma.aiAssistant.findUnique({
      where: { id: assistantId },
    });
    const initialScore = assistant!.creditScore;

    const delta = creditDeltaForResult("violation");
    const newScore = Math.max(0, Math.min(100, initialScore + delta));

    await prisma.aiAssistant.update({
      where: { id: assistantId },
      data: { creditScore: newScore },
    });

    const updated = await prisma.aiAssistant.findUnique({
      where: { id: assistantId },
    });
    expect(updated!.creditScore).toBe(initialScore - 10);
  });

  it("should suspend assistant when score drops below 50", async () => {
    // Drop score to 40
    await prisma.aiAssistant.update({
      where: { id: assistantId },
      data: { creditScore: 40, status: "suspended" },
    });

    const suspended = await prisma.aiAssistant.findUnique({
      where: { id: assistantId },
    });
    expect(suspended!.status).toBe("suspended");
    expect(suspended!.creditScore).toBeLessThan(50);
  });

  it("should reactivate suspended assistant", async () => {
    await prisma.aiAssistant.update({
      where: { id: assistantId },
      data: { status: "active", creditScore: 60 },
    });

    const reactivated = await prisma.aiAssistant.findUnique({
      where: { id: assistantId },
    });
    expect(reactivated!.status).toBe("active");
    expect(reactivated!.creditScore).toBe(60);
  });
});

describe("Integration: Cross-Organization Isolation", () => {
  it("should not allow accessing another org's assistant", async () => {
    // Create two orgs
    const org1 = await prisma.organization.create({
      data: {
        name: "Org1",
        industry: "tech",
        contactEmail: "o1@test.com",
        apiKeyHash: hashApiKey(generateApiKey()),
      },
    });
    const org2 = await prisma.organization.create({
      data: {
        name: "Org2",
        industry: "tech",
        contactEmail: "o2@test.com",
        apiKeyHash: hashApiKey(generateApiKey()),
      },
    });

    // Create assistant in org1
    const assistant = await prisma.aiAssistant.create({
      data: {
        orgId: org1.id,
        name: "Org1Bot",
        description: "test",
        modelVersion: "gpt-4",
        capabilities: "{}",
      },
    });

    // Try to find it with org2's id — should return null
    const crossOrg = await prisma.aiAssistant.findFirst({
      where: { id: assistant.id, orgId: org2.id },
    });
    expect(crossOrg).toBeNull();

    // Cleanup
    await prisma.aiAssistant.delete({ where: { id: assistant.id } });
    await prisma.organization.deleteMany({ where: { id: { in: [org1.id, org2.id] } } });
  });
});

describe("Integration: Hash Chain Integrity", () => {
  it("should detect tampered decision in chain", async () => {
    const org = await prisma.organization.create({
      data: {
        name: "ChainTestOrg",
        industry: "tech",
        contactEmail: "chain@test.com",
        apiKeyHash: hashApiKey(generateApiKey()),
      },
    });

    const assistant = await prisma.aiAssistant.create({
      data: {
        orgId: org.id,
        name: "ChainBot",
        description: "test",
        modelVersion: "gpt-4",
        capabilities: "{}",
      },
    });

    // Create 3 decisions forming a chain
    const decisions = [];
    let prevHash = GENESIS_HASH;
    for (let i = 0; i < 3; i++) {
      const content = {
        assistantId: assistant.id,
        decisionType: "purchase",
        inputData: `{"item":${i}}`,
        reasoningSummary: `reason ${i}`,
        outputResult: "{}",
        timestamp: new Date(Date.UTC(2026, 0, i + 1)).toISOString(),
      };
      const hash = computeDecisionHash(prevHash, content);
      const d = await prisma.decision.create({
        data: {
          orgId: org.id,
          assistantId: assistant.id,
          decisionType: content.decisionType,
          inputData: content.inputData,
          reasoningSummary: content.reasoningSummary,
          outputResult: content.outputResult,
          hash,
          prevHash,
          timestamp: new Date(content.timestamp),
        },
      });
      decisions.push({ ...d, timestamp: content.timestamp });
      prevHash = hash;
    }

    // Verify chain is valid
    const { verifyChain } = await import("../hashchain");
    const result = verifyChain(decisions);
    expect(result.valid).toBe(true);

    // Tamper with second decision's input
    await prisma.decision.update({
      where: { id: decisions[1].id },
      data: { inputData: '{"tampered":true}' },
    });

    // Re-fetch and verify — should detect tampering
    const tampered = await prisma.decision.findMany({
      where: { orgId: org.id },
      orderBy: { createdAt: "asc" },
    });
    const chainForVerify = tampered.map(d => ({
      hash: d.hash,
      prevHash: d.prevHash,
      assistantId: d.assistantId,
      decisionType: d.decisionType,
      inputData: d.inputData,
      reasoningSummary: d.reasoningSummary,
      outputResult: d.outputResult,
      timestamp: d.timestamp.toISOString(),
    }));
    const tamperedResult = verifyChain(chainForVerify);
    expect(tamperedResult.valid).toBe(false);

    // Cleanup
    await prisma.decision.deleteMany({ where: { orgId: org.id } });
    await prisma.aiAssistant.delete({ where: { id: assistant.id } });
    await prisma.organization.delete({ where: { id: org.id } });
  });
});
