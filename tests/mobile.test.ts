import { eventLength, spendingSlices } from "../src/core/dashboard";
test("positive expense categories retain exact minor units and form a whole chart", () => {
  const { total, slices } = spendingSlices(
    [
      "9007199254740993",
      "9007199254740992",
      "600",
      "540",
      "401",
      "300",
      "0",
      "-54",
    ].map((spent, i) => ({ spent, label: String(i) })),
  );
  expect(total).toBe(18014398509483826n);
  expect(slices).toHaveLength(5);
  expect(slices[4]).toMatchObject({ name: "Others", amount: 701n });
  expect(slices.reduce((v, s) => v + s.percent, 0)).toBe(100);
});
test("no ring for a month with only refunds", () => {
  expect(spendingSlices([{ label: null, spent: "-100" }])).toEqual({
    total: 0n,
    slices: [],
  });
});
test("agenda only shows duration for a bounded same-day time interval", () => {
  expect(eventLength("09:45 – 11:15")).toBe("90 min");
  expect(eventLength("09:45 →")).toBe("");
  expect(eventLength("")).toBe("");
});
