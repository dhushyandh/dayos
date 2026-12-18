import * as N from "expo-notifications";
import { renderHook, act } from "@testing-library/react-native";
import { AppState } from "react-native";
import { reminders } from "../src/core/device";
import { useNotificationAccess } from "../src/shared/useNotificationAccess";
jest.mock("expo-local-authentication", () => ({}));
jest.mock("../src/core/notices", () => ({ channels: jest.fn() }));
jest.mock("expo-notifications", () => ({
  getPermissionsAsync: jest.fn(),
  requestPermissionsAsync: jest.fn(),
  setNotificationHandler: jest.fn(),
}));
const check = N.getPermissionsAsync as jest.Mock,
  ask = N.requestPermissionsAsync as jest.Mock;
beforeEach(() => {
  check.mockReset();
  ask.mockReset();
});
test("an Android grant covers every feature without another permission request", async () => {
  check.mockResolvedValue({ granted: true, canAskAgain: false });
  for (let i = 0; i < 6; i++) expect(await reminders()).toBe(true);
  expect(ask).not.toHaveBeenCalled();
});
test("one shared request updates mounted screens and respects later revocation", async () => {
  check.mockResolvedValue({ granted: false, canAskAgain: true });
  ask.mockResolvedValue({ granted: true });
  const { result } = await renderHook(() => useNotificationAccess());
  expect(result.current).toBe("ask");
  await act(async () => {
    expect(await Promise.all([reminders(), reminders()])).toEqual([true, true]);
  });
  expect(result.current).toBe("granted");
  check.mockResolvedValue({ granted: false, canAskAgain: false });
  await act(async () => {
    expect(await reminders()).toBe(false);
  });
  expect(result.current).toBe("blocked");
  expect(ask).toHaveBeenCalledTimes(1);
});
test("resume rechecks Android settings silently, including permission restored outside DayOS", async () => {
  const spy = jest
    .spyOn(AppState, "addEventListener")
    .mockClear()
    .mockReturnValue({ remove: jest.fn() });
  check
    .mockResolvedValueOnce({ granted: false, canAskAgain: false })
    .mockResolvedValue({ granted: true });
  const { result } = await renderHook(() => useNotificationAccess());
  expect(result.current).toBe("blocked");
  const listener = spy.mock.calls.find((x) => x[0] === "change")![1] as (
    s: string,
  ) => void;
  await act(async () => listener("active"));
  expect(result.current).toBe("granted");
  expect(ask).not.toHaveBeenCalled();
  spy.mockRestore();
});
test("a failed OS check cannot trap the next user request", async () => {
  check
    .mockRejectedValueOnce(Error("unavailable"))
    .mockResolvedValue({ granted: true });
  await expect(reminders()).rejects.toThrow();
  expect(await reminders()).toBe(true);
  expect(ask).not.toHaveBeenCalled();
});
