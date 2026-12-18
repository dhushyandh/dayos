const fs = require("node:fs");
const root = require("../package.json");
const licenses = Object.keys(root.dependencies)
  .sort()
  .map((name) => {
    const dir = "node_modules/" + name;
    const { version, license } = JSON.parse(
      fs.readFileSync(dir + "/package.json", "utf8"),
    );
    const file = fs
      .readdirSync(dir)
      .find((x) => /^licen[sc]e(\.md|\.txt)?$/i.test(x));
    return {
      name,
      version,
      license: license || "See package",
      notice: file ? fs.readFileSync(dir + "/" + file, "utf8").trim() : "",
    };
  });
fs.writeFileSync(
  "src/shared/licenses.json",
  JSON.stringify(licenses, null, 2) + "\n",
);
