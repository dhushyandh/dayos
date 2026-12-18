import { fireEvent, render, screen } from "@testing-library/react-native";
import { UpdateSettings } from "../src/features/Updates";
import * as Updates from "expo-updates";

jest.mock("expo-haptics", () => ({ selectionAsync: async () => {} }));
jest.mock("expo-updates", () => ({
  isEnabled: true,
  channel: "preview",
  useUpdates: jest.fn(),
  checkForUpdateAsync: jest.fn(),
  fetchUpdateAsync: jest.fn(),
}));
const api = Updates as unknown as {
  isEnabled: boolean;
  useUpdates: jest.Mock;
  checkForUpdateAsync: jest.Mock;
  fetchUpdateAsync: jest.Mock;
};
beforeEach(() => {
  jest.resetAllMocks();
  api.isEnabled = true;
  api.useUpdates.mockReturnValue({});
});
const check = () => fireEvent.press(screen.getByText("Check for updates"));
test("development builds do not call native update methods", async () => {
  api.isEnabled = false;
  await render(<UpdateSettings />);
  expect(screen.getByText(/unavailable in this installation/)).toBeTruthy();
  expect(api.useUpdates).not.toHaveBeenCalled();
});
test.each([{ isDownloading: true }, { isUpdatePending: true }])(
  "respects native launch work %j",
  async (state) => {
    api.useUpdates.mockReturnValue(state);
    await render(<UpdateSettings />);
    expect(screen.queryByText("Check for updates")).toBeNull();
    expect(api.checkForUpdateAsync).not.toHaveBeenCalled();
  },
);
test("failed check allows retry and skips downloads when current", async () => {
  api.checkForUpdateAsync
    .mockRejectedValueOnce(Error("offline"))
    .mockResolvedValueOnce({ isAvailable: false });
  await render(<UpdateSettings />);
  await check();
  expect(screen.getByText(/Update interrupted/)).toBeTruthy();
  await check();
  expect(screen.getByText(/Up to date/)).toBeTruthy();
  expect(api.fetchUpdateAsync).not.toHaveBeenCalled();
});
test.each([true, false])(
  "downloads a compatible update or rollback and leaves restart to user (rollback %s)",
  async (rollback) => {
    api.checkForUpdateAsync.mockResolvedValue({
      isAvailable: !rollback,
      isRollBackToEmbedded: rollback,
    });
    api.fetchUpdateAsync
      .mockRejectedValueOnce(Error("offline"))
      .mockResolvedValueOnce({
        isNew: !rollback,
        isRollBackToEmbedded: rollback,
      });
    await render(<UpdateSettings />);
    await check();
    expect(screen.getByText(/Update interrupted/)).toBeTruthy();
    await check();
    expect(screen.getByText(/Ready to apply/)).toBeTruthy();
    expect(api.fetchUpdateAsync).toHaveBeenCalledTimes(2);
  },
);
jest.mock("expo-application", () => ({
  nativeApplicationVersion: "1.0.0",
  nativeBuildVersion: "3",
}));
jest.mock("expo-secure-store", () => ({
  getItemAsync: async () => null,
  setItemAsync: async () => {},
}));
test("progress is bounded and checking never starts another request", async () => {
  api.useUpdates.mockReturnValue({
    isDownloading: true,
    downloadProgress: 1.2,
  });
  await render(<UpdateSettings />);
  expect(screen.getByText("Downloading 100%")).toBeTruthy();
  expect(api.checkForUpdateAsync).not.toHaveBeenCalled();
});
test("launch history deduplicates consecutive launches and retains rollbacks", () => {
  const { remember } = jest.requireActual<
    typeof import("../src/core/updateHistory")
  >("../src/core/updateHistory");
  const launch = { runtime: "1", source: "OTA", time: 123, id: "one" };
  const first = [launch];
  expect(remember(first, { ...launch, time: 456 })).toBe(first);
  const rollback = remember(Array(8).fill(launch), {
    ...launch,
    source: "Recovery",
  });
  expect(rollback).toHaveLength(8);
  expect(rollback[0]?.source).toBe("Recovery");
});
