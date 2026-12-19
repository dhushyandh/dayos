// Keep personal images in the encrypted local avatar table. Check the byte
// count before reading the file and again before committing a data URI.
export const photoLimit = 10 * 1024 * 1024;
export function photoSizeError(size: number) {
  if (!Number.isSafeInteger(size) || size <= 0)
    return "This image is empty or unavailable. Choose another photo.";
  if (size > photoLimit)
    return "This photo is over 10 MB. Choose a smaller image.";
  return "";
}
const mimePattern = /^image\/[a-z0-9][a-z0-9.+-]{0,63}$/i;
export function photoURI(base64: string, type: string | undefined) {
  const mime = base64.startsWith("/9j/")
    ? "image/jpeg"
    : base64.startsWith("iVBORw0KGgo")
      ? "image/png"
      : base64.startsWith("R0lGOD")
        ? "image/gif"
        : base64.startsWith("UklGR")
          ? "image/webp"
          : type?.toLowerCase();
  if (!mime || !mimePattern.test(mime)) throw Error("Unknown photo format");
  return "data:" + mime + ";base64," + base64;
}
export function validPhoto(uri: string) {
  const split = uri.indexOf(";base64,");
  if (
    !uri.startsWith("data:") ||
    split < 0 ||
    split > 76 ||
    !mimePattern.test(uri.slice(5, split))
  )
    return false;
  const start = split + 8,
    length = uri.length - start;
  const pad = uri.endsWith("==") ? 2 : uri.endsWith("=") ? 1 : 0;
  if (length % 4 || photoSizeError((length / 4) * 3 - pad)) return false;
  // Bound the regex work even for a 14 MB encoded original.
  for (let i = start; i < uri.length - pad; i += 8192)
    if (
      /[^a-zA-Z0-9+/]/.test(uri.slice(i, Math.min(i + 8192, uri.length - pad)))
    )
      return false;
  return true;
}
