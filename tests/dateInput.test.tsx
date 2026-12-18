import { useState } from "react";
import { fireEvent, render, screen } from "@testing-library/react-native";
import { displayDate, editDate, monthCells } from "../src/core/dateInput";
import { Dropdown, Field } from "../src/shared/ui";
jest.mock("expo-haptics", () => ({ selectionAsync: async () => {} }));
test("day and month automatically receive separators while a complete draft becomes ISO", () => {
  let draft = "";
  const typed = [..."24122026"].map((digit) => {
    draft = editDate(draft, displayDate(draft) + digit);
    return displayDate(draft);
  });
  expect(typed).toEqual([
    "2",
    "24-",
    "24-1",
    "24-12-",
    "24-12-2",
    "24-12-20",
    "24-12-202",
    "24-12-2026",
  ]);
  expect(draft).toBe("2026-12-24");
  expect(editDate("24-", "24")).toBe("2");
  expect(editDate("24-12-", "24-12")).toBe("24-1");
  expect(editDate(draft, "")).toBe("");
  expect(editDate("", "24/12/2026")).toBe(draft);
  expect(editDate("", "2026-12-24")).toBe(draft);
});
test("calendar accounts for first weekday and leap days", () => {
  expect(monthCells("2024-02", true).indexOf("2024-02-01")).toBe(3);
  expect(monthCells("2024-02", false).indexOf("2024-02-01")).toBe(4);
  expect(monthCells("2024-02", true).at(-1)).toBe("2024-02-29");
  expect(monthCells("2025-02", true).at(-1)).toBe("2025-02-28");
});
test("calendar choice, invalid draft and clearing use the same controlled field", async () => {
  const save = jest.fn();
  function Form() {
    const [value, set] = useState("2024-02-01");
    return (
      <Field
        label="Due date · DD-MM-YYYY"
        value={value}
        onChangeText={(v) => {
          save(v);
          set(v);
        }}
      />
    );
  }
  await render(<Form />);
  const open = async () =>
    await fireEvent.press(screen.getByLabelText("Calendar for Due date"));
  await open();
  await fireEvent.press(screen.getByLabelText("29-02-2024"));
  expect(save).toHaveBeenLastCalledWith("2024-02-29");
  await fireEvent.changeText(
    screen.getByDisplayValue("29-02-2024"),
    "29022025",
  );
  expect(screen.getByText(/Enter a valid date/)).toBeTruthy();
  await open();
  await fireEvent.press(screen.getByLabelText("Clear date"));
  expect(save).toHaveBeenLastCalledWith("");
});
test("a searchable dropdown selects by record identifier and closes", async () => {
  const set = jest.fn();
  await render(
    <Dropdown
      label="Project"
      values={["1", "2", "3", "4", "5", "6", "7", "8"]}
      nameOf={(v) => "Project " + v}
      value="1"
      set={set}
    />,
  );
  await fireEvent.press(screen.getByLabelText("Project"));
  await fireEvent.changeText(screen.getByLabelText("Search Project"), "7");
  await fireEvent.press(screen.getByText("Project 7"));
  expect(set).toHaveBeenCalledWith("7");
  expect(screen.queryByLabelText("Search Project")).toBeNull();
});
