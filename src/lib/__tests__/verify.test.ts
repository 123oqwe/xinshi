import { describe, it, expect } from "vitest";
import { evaluateRule, creditDeltaForResult } from "../verify";

describe("evaluateRule", () => {
  const inputData = { amount: 5000, supplier: "acme" };
  const outputResult = { recommendation: "approve", confidence: 0.9 };

  it("threshold pass: amount within limit", () => {
    const result = evaluateRule("threshold",
      { field: "amount", operator: ">", value: 10000 },
      inputData, outputResult
    );
    expect(result.result).toBe("pass");
  });

  it("threshold violation: amount exceeds limit", () => {
    const result = evaluateRule("threshold",
      { field: "amount", operator: ">", value: 3000 },
      inputData, outputResult
    );
    expect(result.result).toBe("violation");
    expect(result.detail).toContain("5000");
  });

  it("threshold warning: field missing", () => {
    const result = evaluateRule("threshold",
      { field: "missing_field", operator: ">", value: 100 },
      inputData, outputResult
    );
    expect(result.result).toBe("warning");
  });

  it("threshold warning: field not a number", () => {
    const result = evaluateRule("threshold",
      { field: "supplier", operator: ">", value: 100 },
      inputData, outputResult
    );
    expect(result.result).toBe("warning");
  });

  it("whitelist pass: supplier in list", () => {
    const result = evaluateRule("whitelist",
      { field: "supplier", list: ["acme", "beta"] },
      inputData, outputResult
    );
    expect(result.result).toBe("pass");
  });

  it("whitelist violation: supplier not in list", () => {
    const result = evaluateRule("whitelist",
      { field: "supplier", list: ["beta", "gamma"] },
      inputData, outputResult
    );
    expect(result.result).toBe("violation");
  });

  it("blacklist pass: supplier not in blacklist", () => {
    const result = evaluateRule("blacklist",
      { field: "supplier", list: ["badco", "worseco"] },
      inputData, outputResult
    );
    expect(result.result).toBe("pass");
  });

  it("blacklist violation: supplier in blacklist", () => {
    const result = evaluateRule("blacklist",
      { field: "supplier", list: ["acme", "badco"] },
      inputData, outputResult
    );
    expect(result.result).toBe("violation");
  });

  it("required_field pass: field present", () => {
    const result = evaluateRule("required_field",
      { field: "amount" },
      inputData, outputResult
    );
    expect(result.result).toBe("pass");
  });

  it("required_field violation: field missing", () => {
    const result = evaluateRule("required_field",
      { field: "missing" },
      inputData, outputResult
    );
    expect(result.result).toBe("violation");
  });

  it("required_field violation: field empty string", () => {
    const result = evaluateRule("required_field",
      { field: "empty" },
      { empty: "" }, {}
    );
    expect(result.result).toBe("violation");
  });

  it("nested field access works", () => {
    const result = evaluateRule("threshold",
      { field: "output.confidence", operator: ">", value: 0.95 },
      inputData, { output: { confidence: 0.9 } }
    );
    expect(result.result).toBe("pass");
  });

  it("unknown rule type returns warning", () => {
    const result = evaluateRule("unknown_type",
      { field: "amount" },
      inputData, outputResult
    );
    expect(result.result).toBe("warning");
  });

  it("default operator is >", () => {
    const result = evaluateRule("threshold",
      { field: "amount", value: 10000 },
      inputData, outputResult
    );
    expect(result.result).toBe("pass");
  });

  it("all operators work correctly", () => {
    const ops = [
      { operator: ">" as const, value: 4000, expected: "violation" },
      { operator: "<" as const, value: 4000, expected: "pass" },
      { operator: ">=" as const, value: 5000, expected: "violation" },
      { operator: "<=" as const, value: 5000, expected: "violation" },
      { operator: "==" as const, value: 5000, expected: "violation" },
      { operator: "!=" as const, value: 5000, expected: "pass" },
    ];

    for (const { operator, value, expected } of ops) {
      const result = evaluateRule("threshold",
        { field: "amount", operator, value },
        inputData, outputResult
      );
      expect(result.result).toBe(expected);
    }
  });
});

describe("creditDeltaForResult", () => {
  it("pass gives +1", () => {
    expect(creditDeltaForResult("pass")).toBe(1);
  });

  it("warning gives -2", () => {
    expect(creditDeltaForResult("warning")).toBe(-2);
  });

  it("violation gives -10", () => {
    expect(creditDeltaForResult("violation")).toBe(-10);
  });
});
