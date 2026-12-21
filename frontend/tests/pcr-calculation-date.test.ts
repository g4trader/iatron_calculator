import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { pcrCalculationDate } from "../lib/pcr-calculation-date";
describe("Folha PCR: data automática", () => {
  it("uses the São Paulo day before and after local midnight", () => {
    assert.equal(pcrCalculationDate(new Date("2026-12-22T02:59:59Z")), "2026-12-21");
    assert.equal(pcrCalculationDate(new Date("2026-12-22T03:00:00Z")), "2026-12-22");
  });
  it("handles year boundaries", () => {
    assert.equal(pcrCalculationDate(new Date("2027-01-01T01:00:00Z")), "2026-12-31");
    assert.equal(pcrCalculationDate(new Date("2027-01-01T03:00:00Z")), "2027-01-01");
  });
});
