const { withAppBuildGradle } = require("expo/config-plugins");

// Produce an unsigned release for signing outside Gradle. Fail on template drift.
function unsignedRelease(source) {
  const block =
    /(\brelease\s*\{\s*(?:\/\/[^\n]*\n\s*)*)signingConfig\s+(signingConfigs\.debug|null)\b/g;
  if ([...source.matchAll(block)].length !== 1) {
    throw Error(
      "Review the Android release signing configuration before building.",
    );
  }
  return source.replace(block, "$1signingConfig null");
}
module.exports = (config) =>
  withAppBuildGradle(config, (mod) => {
    mod.modResults.contents = unsignedRelease(mod.modResults.contents);
    return mod;
  });
module.exports.unsignedRelease = unsignedRelease;
