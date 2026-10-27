import { describe, expect, it } from "vitest";
import { canConfirmDelete } from "./account-delete";

describe("canConfirmDelete", () => {
  it("accepts exactly DELETE", () => expect(canConfirmDelete("DELETE")).toBe(true));
  it("rejects lowercase", () => expect(canConfirmDelete("delete")).toBe(false));
  it("rejects empty", () => expect(canConfirmDelete("")).toBe(false));
});
