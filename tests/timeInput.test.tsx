import { useState } from "react";
import { fireEvent, render, screen } from "@testing-library/react-native";
import {
  commitTime,
  display12Hour,
  editTime,
  from12Hour,
  splitTime,
} from "../src/core/timeInput";
import { Field } from "../src/shared/ui";

jest.mock("expo-haptics", () => ({ selectionAsync: async () => {} }));

test("time input converts 12-hour and shorthand entries to 24-hour HH:mm", () => {
  expect(commitTime("5")).toBe("05:00");
  expect(commitTime("14")).toBe("14:00");
  expect(commitTime("5:")).toBe("05:00");
  expect(commitTime("5:30")).toBe("05:30");
  expect(commitTime("530")).toBe("05:30");
  expect(commitTime("1430")).toBe("14:30");
  expect(commitTime("5 pm")).toBe("17:00");
  expect(commitTime("5:30pm")).toBe("17:30");
  expect(commitTime("12 am")).toBe("00:00");
  expect(commitTime("12 pm")).toBe("12:00");
  expect(commitTime("25:00")).toBe("25:00");
  expect(commitTime("13 pm")).toBe("13 pm");
});

test("editTime inserts colons cleanly and handles backspace", () => {
  expect(editTime("", "5")).toBe("5");
  expect(editTime("5", "53")).toBe("5:3");
  expect(editTime("5:3", "5:30")).toBe("05:30");
  expect(editTime("", "14")).toBe("14:");
  expect(editTime("14:", "14")).toBe("1");
  expect(editTime("14:3", "14:30")).toBe("14:30");
});

test("12-hour conversion handles midnight, noon, AM and PM", () => {
  expect(from12Hour(12, 0, "AM")).toBe("00:00");
  expect(from12Hour(12, 0, "PM")).toBe("12:00");
  expect(from12Hour(5, 30, "PM")).toBe("17:30");
  expect(splitTime("00:15")).toEqual({ hour: 12, minute: 15, period: "AM" });
  expect(splitTime("17:05")).toEqual({ hour: 5, minute: 5, period: "PM" });
  expect(display12Hour("17:05")).toBe("5:05 PM");
});

test("time field normalizes typed 5 to 05:00 and supports 1-12 and AM/PM picker", async () => {
  const save = jest.fn();
  function Form() {
    const [value, set] = useState("");
    return (
      <Field
        label="Start · HH:mm"
        value={value}
        onChangeText={(v) => {
          save(v);
          set(v);
        }}
      />
    );
  }
  await render(<Form />);

  const input = screen.getByLabelText("Start · HH:mm");
  await fireEvent.changeText(input, "5");
  await fireEvent(input, "blur");
  expect(save).toHaveBeenLastCalledWith("05:00");

  await fireEvent.press(screen.getByLabelText("Time picker for Start"));
  await fireEvent.press(screen.getByLabelText("PM"));
  await fireEvent.press(screen.getByLabelText("Hour 5"));
  expect(save).toHaveBeenLastCalledWith("17:00");

  await fireEvent.press(screen.getByLabelText("Minute 30"));
  expect(save).toHaveBeenLastCalledWith("17:30");

  await fireEvent.press(screen.getByLabelText("AM"));
  expect(save).toHaveBeenLastCalledWith("05:30");

  await fireEvent.press(screen.getByLabelText("Clear time"));
  expect(save).toHaveBeenLastCalledWith("");

  await fireEvent.changeText(input, "2500");
  await fireEvent(input, "blur");
  expect(screen.getByText(/Enter a valid time/)).toBeTruthy();
});
