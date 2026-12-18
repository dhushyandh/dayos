import { login, onWelcomeLogin } from "../src/core/aiSession";
import { act, render, fireEvent, screen } from "@testing-library/react-native";
import { Setup } from "../src/features/Setup";
import { parseMoney, setup } from "../src/core/schema";
import { Connection, initialize } from "../src/core/database";
jest.mock("../src/core/aiSession", () => ({
  login: jest.fn(),
  onWelcomeLogin: jest.fn(),
}));
jest.mock("../src/core/device", () => ({
  verify: jest.fn(),
  reminders: jest.fn(),
  notificationAccess: async () => "ask",
  subscribeAccess: () => () => {},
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
test("Google welcome advances into editable setup, with no early profile write", async () => {
  jest.clearAllMocks();
  const c = {} as Connection;
  await render(<Setup connection={c} finish={jest.fn()} />);
  const tap = (s: string | RegExp) => fireEvent.press(screen.getByText(s));
  expect(screen.queryByText(/continue offline/i)).toBeNull();
  await tap("Continue with Google");
  expect(login).toHaveBeenCalledWith(true);
  const receive = jest.mocked(onWelcomeLogin).mock.calls.at(-1)![0];
  await act(async () => receive({ name: "First", email: "owner@example.org" }));
  expect(screen.getByLabelText("What should we call you?").props.value).toBe(
    "First",
  );
  expect(screen.getByLabelText("Email").props.value).toBe("owner@example.org");
  await fireEvent.changeText(
    screen.getByLabelText("What should we call you?"),
    "Preferred",
  );
  await fireEvent.changeText(screen.getByLabelText("Email"), "bad");
  await tap(/Continue/);
  expect(screen.getByText(/valid email/)).toBeTruthy();
  await fireEvent.changeText(
    screen.getByLabelText("Email"),
    "local@example.org",
  );
  await tap(/Continue/);
  await tap(/Continue/);
  await tap(/Continue/);
  expect(initialize).not.toHaveBeenCalled();
  await tap("Skip for now");
  expect(initialize).toHaveBeenCalledWith(
    c,
    expect.objectContaining({ name: "Preferred", lock: false }),
    undefined,
    "local@example.org",
  );
});
test("failed sign-in leaves setup and restore available", async () => {
  jest.mocked(login).mockRejectedValueOnce(Error());
  await render(
    <Setup connection={{} as Connection} finish={jest.fn()} restore={<></>} />,
  );
  await fireEvent.press(screen.getByText("Continue with Google"));
  expect(screen.getByText(/Could not start/)).toBeTruthy();
  expect(screen.getByText("Restore encrypted backup")).toBeTruthy();
  await fireEvent.press(screen.getByText(/Set up DayOS/));
  expect(screen.queryByLabelText("Email")).toBeNull();
});
