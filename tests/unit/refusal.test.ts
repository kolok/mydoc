import { describe, expect, it } from "vitest";
import { orRefused, RefusalError, reportRefusal } from "@/lib/refusal";

describe("refusals", () => {
  const refuse = async (): Promise<string> => {
    throw new RefusalError("Not now");
  };

  it("reach the browser as a value, then become an error again", async () => {
    expect(await reportRefusal(refuse)).toEqual({ refused: "Not now" });
    await expect(orRefused(reportRefusal(refuse))).rejects.toThrow("Not now");
  });
  it("leave the other errors and the results untouched", async () => {
    const crash = async () => {
      throw new Error("secret detail");
    };
    await expect(reportRefusal(crash)).rejects.toThrow("secret detail");
    expect(await orRefused(reportRefusal(async () => ({ moved: 2 })))).toEqual({ moved: 2 });
    expect(await orRefused(reportRefusal(async () => undefined))).toBeUndefined();
    expect(await orRefused(reportRefusal(async () => null))).toBeNull();
  });
});
