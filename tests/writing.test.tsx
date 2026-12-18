import { Dimensions } from "react-native";
import { screen, fireEvent, render } from "@testing-library/react-native";
import {
  WritingPreferences,
  WritingField,
  WriteAccessSettings,
} from "../src/shared/WriteAssist";
import * as writing from "../src/core/writing";
import * as session from "../src/core/aiSession";
jest.mock("expo-haptics", () => ({ selectionAsync: async () => {} }));
jest.mock("../src/core/aiSession", () => ({
  endpoint: "https://dayos-write-assist.vercel.app/api/write",
  access: jest.fn(async () => "test-access"),
  invalidate: jest.fn(),
  signedIn: async () => false,
  onSessionChange: () => () => {},
  login: jest.fn(),
  logout: jest.fn(),
}));
const prefs = {
  writeEnabled: true,
  writeTone: "Natural",
  writeLanguage: "Tamil",
} as const;
const change = jest.fn();
const request = {
  action: "Improve",
  text: "phrase",
  tone: "Friendly",
  context: "Note",
  language: "Tamil",
} as const;

const signal = () => new AbortController().signal;
const tap = (label: string) => fireEvent.press(screen.getByText(label));
const open = () =>
  fireEvent.press(screen.getByLabelText("Write Assist · Draft"));
function view(enabled = true, autosave = false) {
  return (
    <WritingPreferences.Provider value={{ ...prefs, writeEnabled: enabled }}>
      <WritingField
        label="Draft"
        writing="Note"
        value="private phrase secret"
        onChangeText={change}
        autosave={autosave}
      />
    </WritingPreferences.Provider>
  );
}
afterEach(() => {
  jest.restoreAllMocks();
  change.mockClear();
});
test("offline fields remain editable without AI, no background request", async () => {
  const send = jest.spyOn(writing, "suggest");
  await render(view(false));
  expect(screen.queryByLabelText("Write Assist · Draft")).toBeNull();
  await fireEvent.changeText(screen.getByLabelText("Draft"), "edit");
  expect(change).toHaveBeenCalledWith("edit");
  expect(send).not.toHaveBeenCalled();
});
test.each([320, 360, 390, 430])(
  "consent and preview at %i dp with enlarged text",
  async (width) => {
    const size = { ...Dimensions.get("window"), width, fontScale: 1.4 };
    jest.spyOn(Dimensions, "get").mockReturnValue(size);
    const send = jest
      .spyOn(writing, "suggest")
      .mockResolvedValueOnce({ text: "first" })
      .mockResolvedValueOnce({ text: "second" });
    await render(view());
    await fireEvent(screen.getByLabelText("Draft"), "selectionChange", {
      nativeEvent: { selection: { start: 8, end: 14 } },
    });
    await open();
    expect(screen.getByLabelText("Text to send").props.value).toBe("phrase");
    expect(send).not.toHaveBeenCalled();
    await tap("Send to Gemini");
    expect(send.mock.calls[0]?.[0]).toEqual({ ...request, tone: "Natural" });
    expect(screen.getByText("first")).toBeTruthy();
    expect(change).not.toHaveBeenCalled();
    await tap("Regenerate");
    expect(screen.getByText("second")).toBeTruthy();
    expect(change).not.toHaveBeenCalled();
    await tap("Replace");
    expect(change).toHaveBeenCalledWith("private second secret");
  },
);
test("empty selection never falls back to sending the entire entry and Cancel never saves", async () => {
  const send = jest
    .spyOn(writing, "suggest")
    .mockResolvedValue({ text: "output" });
  await render(view(true, true));
  await open();
  expect(screen.getByLabelText("Text to send").props.value).toBe("");
  await fireEvent.changeText(screen.getByLabelText("Text to send"), "ideas");
  await tap("Send to Gemini");
  expect(send.mock.calls[0]?.[0].text).toBe("ideas");
  expect(screen.getByText("Insert and save")).toBeTruthy();
  await tap("Cancel");
  expect(change).not.toHaveBeenCalled();
});
test("insert preserves existing content, and oversized replacements are refused", () => {
  const range = { start: 0, end: 2 };
  expect(writing.editText("ab cd", range, "!", "Insert")).toBe("ab! cd");
  expect(writing.editText("ab cd", range, "long", "Replace", 5)).toBeNull();
  expect(writing.editText("a", range, "!", "Replace")).toBeNull();
});
test("only allowlisted data crosses HTTPS and failures never echo provider responses", async () => {
  const network = jest
    .spyOn(global, "fetch")
    .mockRejectedValueOnce(new Error("private"));

  await writing.suggest({ ...request, text: " " }, signal());
  await writing.suggest(
    { ...request, extra: "record" } as typeof request,
    signal(),
  );
  expect(network).not.toHaveBeenCalled();
  expect(await writing.suggest(request, signal())).toEqual({
    error: writing.errors.offline,
  });
  expect(JSON.parse(String(network.mock.calls[0]?.[1]?.body))).toEqual(request);
  expect(
    new Headers(network.mock.calls[0]?.[1]?.headers).get("Authorization"),
  ).toBe("Bearer test-access");
  for (const [status, error] of [
    [401, "access"],
    [429, "limit"],
    [422, "blocked"],
    [500, "service"],
  ] as const) {
    network.mockResolvedValueOnce({ ok: false, status } as Response);
    expect(await writing.suggest(request, signal())).toEqual({
      error: writing.errors[error],
    });
  }
});
test("an explicit insert keeps hidden meeting metadata local and intact", async () => {
  const send = jest
    .spyOn(writing, "suggest")
    .mockResolvedValue({ text: " revised" });
  await render(
    <WritingPreferences.Provider value={prefs}>
      <WritingField
        writing="Task description"
        label="Draft"
        value={"Call\ndayos-event:private-id"}
        onChangeText={change}
      />
    </WritingPreferences.Provider>,
  );
  await open();
  await tap("Select whole field");
  await tap("Send to Gemini");
  expect(send.mock.calls[0]?.[0].text).toBe("Call");
  await tap("Insert");
  expect(change).toHaveBeenCalledWith("Call revised\ndayos-event:private-id");
});
test("cancelling a pending suggestion aborts the request without applying text", async () => {
  const send = jest.spyOn(writing, "suggest").mockImplementation(
    (_request, signal) =>
      new Promise((resolve) => {
        signal.addEventListener("abort", () => resolve({ text: "late" }));
      }),
  );
  await render(view());
  await open();
  await tap("Select whole field");
  await tap("Send to Gemini");
  expect(screen.getByText("Writing…")).toBeTruthy();
  await tap("Cancel");
  expect(send.mock.calls[0]?.[1].aborted).toBe(true);
  expect(screen.queryByText("late")).toBeNull();
  expect(change).not.toHaveBeenCalled();
});
test("usage limits leave the source untouched and allow cancellation", async () => {
  jest
    .spyOn(writing, "suggest")
    .mockResolvedValue({ error: writing.errors.limit });
  await render(view());
  await open();
  await tap("Select whole field");
  await tap("Send to Gemini");
  expect(screen.getByText(writing.errors.limit)).toBeTruthy();
  await tap("Cancel");
  expect(change).not.toHaveBeenCalled();
});

test("Google sign-in is optional and unsigned prompts never reach the server", async () => {
  jest.mocked(session.access).mockResolvedValueOnce(null);
  const network = jest.spyOn(global, "fetch");
  expect(await writing.suggest(request, signal())).toEqual({
    error: writing.errors.access,
  });
  expect(network).not.toHaveBeenCalled();
  await render(<WriteAccessSettings />);
  expect(screen.queryByLabelText("Private access code")).toBeNull();
  await tap("Continue with Google");
  expect(session.login).toHaveBeenCalledTimes(1);
});
test("selecting a short field explicitly prepares Generate from keywords without sending", async () => {
  const send = jest
    .spyOn(writing, "suggest")
    .mockResolvedValue({ text: "Expanded" });
  await render(view());
  await open();
  await tap("Select whole field");
  expect(screen.getByLabelText("Text to send").props.value).toBe(
    "private phrase secret",
  );
  expect(send).not.toHaveBeenCalled();
  await tap("Send to Gemini");
  expect(send.mock.calls[0]?.[0].action).toBe("Generate");
});
