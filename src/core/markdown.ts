export function lines(text: string) {
  let code = false;
  return text.split("\n").map((line, index) => {
    if (/^\s*```/.test(line)) {
      code = !code;
      return { index, type: "fence", value: "" };
    }
    if (code) return { index, type: "code", value: line };
    const check = /^\s*[-*] \[([ xX])\] (.*)/.exec(line);
    if (check)
      return {
        index,
        type: "check",
        checked: check[1] !== " ",
        value: check[2]!,
      };
    if (/^#{1,6} /.test(line))
      return { index, type: "heading", value: line.replace(/^#+ /, "") };
    if (/^> /.test(line)) return { index, type: "quote", value: line.slice(2) };
    return { index, type: "body", value: line.replace(/^[-*] /, "• ") };
  });
}
export function toggleLine(text: string, index: number) {
  return text
    .split("\n")
    .map((s, i) =>
      i === index
        ? s.replace(
            /^(\s*[-*] )\[([ xX])\] /,
            (_, bullet, flag) => bullet + (flag === " " ? "[x] " : "[ ] "),
          )
        : s,
    )
    .join("\n");
}
export function spans(text: string) {
  return text
    .split(/(\*\*[^*]+\*\*|\*[^*]+\*|\[[^\]]+\]\(https?:\/\/[^\s)]+\))/g)
    .map((s) => {
      const link = /^\[([^\]]+)\]\((https?:\/\/[^\s)]+)\)$/.exec(s);
      if (link) return { value: link[1]!, href: link[2]! };
      if (s.startsWith("**") && s.endsWith("**") && s.length > 4)
        return { value: s.slice(2, -2), bold: true };
      if (s.startsWith("*") && s.endsWith("*") && s.length > 2)
        return { value: s.slice(1, -1), italic: true };
      return { value: s };
    });
}
export function exportText(
  d: { title: string; body: string },
  markdown: boolean,
) {
  const heading = d.title.trim()
    ? (markdown ? "# " : "") + d.title.trim() + "\n\n"
    : "";
  return (
    heading +
    (markdown
      ? d.body
      : lines(d.body)
          .filter((l) => l.type !== "fence")
          .map((l) =>
            l.type === "code"
              ? l.value
              : (l.type === "check" ? (l.checked ? "[x] " : "[ ] ") : "") +
                spans(l.value)
                  .map((s) => s.value + (s.href ? " (" + s.href + ")" : ""))
                  .join(""),
          )
          .join("\n"))
  );
}
