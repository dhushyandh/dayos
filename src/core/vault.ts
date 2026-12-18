import sodium from "react-native-libsodium";
export const maxBytes = 8 * 1024 * 1024;
const headers = { archive: "DayOS.1", pin: "DayOS-PIN.1" };
type Purpose = keyof typeof headers;
function derive(pass: string, salt: Uint8Array) {
  return sodium.crypto_pwhash(
    32,
    pass,
    salt,
    3,
    64 * 1024 * 1024,
    sodium.crypto_pwhash_ALG_ARGON2ID13,
  );
}
function check(pass: string, purpose: Purpose) {
  if (
    purpose === "pin"
      ? !/^\d{6,12}$/.test(pass)
      : pass.trim().length < 12 || pass.length > 256
  )
    throw Error("Invalid credential length");
}
export function seal(text: string, pass: string, purpose: Purpose = "archive") {
  check(pass, purpose);
  const data = new TextEncoder().encode(text);
  if (data.length > maxBytes) throw Error("Archive too large");
  const salt = sodium.randombytes_buf(16),
    nonce = sodium.randombytes_buf(24);
  const prefix = [
    headers[purpose],
    sodium.to_base64(salt),
    sodium.to_base64(nonce),
  ].join(".");
  const key = derive(pass, salt);
  try {
    return (
      prefix +
      "." +
      sodium.to_base64(
        sodium.crypto_aead_xchacha20poly1305_ietf_encrypt(
          data,
          prefix,
          null,
          nonce,
          key,
        ),
      )
    );
  } finally {
    key.fill(0);
    data.fill(0);
  }
}
export function unseal(
  file: string,
  pass: string,
  purpose: Purpose = "archive",
) {
  check(pass, purpose);
  if (file.length > Math.ceil(((maxBytes + 16) * 4) / 3) + 100)
    throw Error("Oversized archive");
  const parts = file.split(".", 6);
  if (
    parts.length !== 5 ||
    parts.slice(0, 2).join(".") !== headers[purpose] ||
    parts[2]?.length !== 22 ||
    parts[3]?.length !== 32 ||
    !parts[4]
  )
    throw Error("Invalid header");
  const decode = (s: string) => {
    const data = sodium.from_base64(s);
    if (sodium.to_base64(data) !== s) throw Error("Invalid encoding");
    return data;
  };
  const salt = decode(parts[2]),
    nonce = decode(parts[3]),
    cipher = decode(parts[4]);
  if (cipher.length < 16 || cipher.length > maxBytes + 16)
    throw Error("Invalid ciphertext");
  const key = derive(pass, salt);
  try {
    const data = sodium.crypto_aead_xchacha20poly1305_ietf_decrypt(
      null,
      cipher,
      parts.slice(0, 4).join("."),
      nonce,
      key,
    );
    try {
      return sodium.to_string(data);
    } finally {
      data.fill(0);
    }
  } finally {
    key.fill(0);
  }
}
