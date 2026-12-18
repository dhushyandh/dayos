const assert = require("node:assert/strict");
const fs = require("node:fs");
const { unsignedRelease } = require("../plugins/release.cjs");
const { expo } = require("../app.json");
assert.equal(expo.version, "1.0.0");
assert.match(
  require("../package-lock.json").packages["node_modules/expo"].version,
  /^58\./,
);
assert.equal(expo.android.versionCode, 3);
assert.equal(expo.android.package, "in.dayos.personal");
assert.equal(require("../package.json").version, expo.version);
assert.equal(
  require("../package-lock.json").packages[""].version,
  expo.version,
);
assert.equal(expo.scheme, "dayos");
assert.equal(expo.runtimeVersion.policy, "appVersion");
assert.equal(
  expo.updates.url,
  "https://u.expo.dev/" + expo.extra.eas.projectId,
);
assert.equal(require("../eas.json").build.preview.channel, "preview");
const debug = "debug { signingConfig signingConfigs.debug }";
const template =
  debug + " release { // generated\n signingConfig signingConfigs.debug }";
const result = unsignedRelease(template);
assert.equal(result, debug + " release { // generated\n signingConfig null }");
assert.equal(unsignedRelease(result), result);
for (const invalid of [
  debug,
  template + template,
  "release { signingConfig signingConfigs.other }",
])
  assert.throws(() => unsignedRelease(invalid));
if (process.argv.includes("--native")) {
  const read = (path) => fs.readFileSync("android/" + path, "utf8");
  assert.match(
    read("app/src/main/res/mipmap-anydpi-v26/ic_launcher.xml"),
    /monochrome/,
  );
  assert.match(
    read("app/src/main/AndroidManifest.xml"),
    /expo.modules.notifications.default_notification_icon/,
  );
  assert.match(read("gradle.properties"), /^android\.compileSdkVersion=37$/m);
  assert.match(read("gradle.properties"), /^android.targetSdkVersion=36$/m);
  const manifest = read("app/src/main/AndroidManifest.xml");
  for (const name of ["USE_BIOMETRIC", "USE_FINGERPRINT"])
    assert.ok(manifest.includes("android.permission." + name), name);
  assert.match(
    read("app/src/main/java/in/dayos/personal/MainActivity.kt"),
    /class MainActivity\s*:\s*ReactActivity\(/,
  );
  assert.match(
    fs.readFileSync(
      "node_modules/react-native/ReactAndroid/src/main/java/com/facebook/react/ReactActivity.java",
      "utf8",
    ),
    /ReactActivity extends AppCompatActivity/,
  );
  assert.ok(
    manifest.includes(
      'android:name="expo.modules.updates.ENABLED" android:value="true"',
    ),
  );
  assert.ok(manifest.includes(expo.updates.url));
  assert.ok(manifest.includes('android:scheme="dayos"'));
  assert.ok(
    read("app/src/main/res/values/strings.xml").includes(
      ">" + expo.version + "</string>",
    ),
  );
  const gradle = read("app/build.gradle");
  assert.equal(unsignedRelease(gradle), gradle);
  assert.equal(
    gradle.match(/signingConfig\s+signingConfigs.debug/g)?.length,
    1,
  );
  assert.match(gradle, /debug\s*\{\s*signingConfig signingConfigs.debug/);
  assert.match(
    read("app/src/main/AndroidManifest.xml"),
    /android:allowBackup="false"/,
  );
  const props = read("gradle.properties").split(/\r?\n/);
  for (const flag of [
    "hermesEnabled",
    "expo.sqlite.useSQLCipher",
    "expo.sqlite.enableFTS",
    "android.enableMinifyInReleaseBuilds",
    "android.enableShrinkResourcesInReleaseBuilds",
  ])
    assert.ok(props.includes(flag + "=true"), flag);
}
console.log(
  "PASS release configuration",
  process.argv.includes("--native") ? "including Android prebuild" : "",
);
