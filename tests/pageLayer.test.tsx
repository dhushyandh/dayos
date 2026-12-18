import { render, screen } from "@testing-library/react-native";
import { Text } from "react-native";
import { PageLayer } from "../src/shared/PageLayer";

test("only the direct parent blurs and its controls leave the accessibility tree", async () => {
  const layer = (depth: number, blur = true) => (
    <PageLayer depth={depth} blur={blur}>
      <Text>Page</Text>
    </PageLayer>
  );
  const view = await render(layer(0));
  const surface = () => view.root!;
  expect(screen.getByText("Page")).toBeTruthy();
  expect(surface().props.pointerEvents).toBe("auto");
  expect(surface().props.style[1].filter).toBeUndefined();
  await view.rerender(layer(1));
  expect(screen.queryByText("Page")).toBeNull();
  expect(surface().props.pointerEvents).toBe("none");
  expect(surface().props.style[1]).toMatchObject({
    filter: "blur(16px)",
    display: "flex",
  });
  await view.rerender(layer(2));
  expect(surface().props.style[1].display).toBe("none");
  await view.rerender(layer(1, false));
  expect(surface().props.style[1].display).toBe("none");
  await view.rerender(layer(0, false));
  expect(screen.getByText("Page")).toBeTruthy();
});
