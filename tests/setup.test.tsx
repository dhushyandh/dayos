import { render, fireEvent, screen } from "@testing-library/react-native";
import { Setup } from "../src/features/Setup";
import { parseMoney, setup } from "../src/core/schema";
import { Connection, initialize } from "../src/core/database";
jest.mock("../src/core/device", () => ({
  verify: jest.fn(),
  reminders: jest.fn(),
}));
jest.mock("../src/core/database", () => ({ initialize: jest.fn() }));
jest.mock("expo-haptics", () => ({ selectionAsync: async () => {} }));
jest.mock("react-native-safe-area-context", () => ({
  SafeAreaView: jest.requireActual("react-native").View,
}));

test("paise stay exact at both ends", () => {
  expect(parseMoney("0.01")).toBe(1);
  expect(parseMoney("999999999999.99")).toBe(99999999999999);
  expect(parseMoney("-14.5")).toBe(-1450);
  expect(parseMoney("")).toBe(0);
});
test.each(["1e3", "12.345", "11,200", "NaN", "1000000000000"])(
  "rejects %s",
  (x) => expect(() => parseMoney(x)).toThrow(),
);
test("invalid setup does not pass", () =>
  expect(
    setup.safeParse({
      name: " ",
      theme: "Light",
      modules: [],
      currency: "INR",
      lock: false,
    }).success,
  ).toBe(false));
test("setup blocks blank name, allows optional steps and saves chosen sections", async () => {
  const c = {} as Connection;
  await render(<Setup connection={c} finish={jest.fn()} />);
  const tap = (s: string | RegExp) => fireEvent.press(screen.getByText(s));
  await tap(/Set up DayOS/);
  await tap(/Continue/);
  expect(screen.getByText("Enter your display name.")).toBeTruthy();
  await fireEvent.changeText(
    screen.getByLabelText("What should we call you?"),
    "Asha",
  );
  await tap("Dark");
  await tap(/Continue/);
  await tap("Notes");
  await tap(/Continue/);
  await tap(/Continue/);
  await tap("Skip for now");
  expect(initialize).toHaveBeenCalledWith(
    c,
    {
      name: "Asha",
      currency: "INR",
      modules: ["Planner", "Finance"],
      lock: false,
      theme: "Dark",
    },
    undefined,
  );
});
