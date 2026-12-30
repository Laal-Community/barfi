// QR codes for certificates (the verify link), made on the device with qrcode-generator (MIT, no network, no canvas
// needed): the matrix of dark modules, drawn by share/render.ts with plain canvas calls.
import qrcode from "qrcode-generator";

/** The QR code for `text` as rows of dark (true) and light modules, without the quiet zone. Error correction M. */
export function qrMatrix(text: string): boolean[][] {
  const q = qrcode(0, "M");
  q.addData(text, "Byte");
  q.make();
  const n = q.getModuleCount();
  return Array.from({ length: n }, (_, r) => Array.from({ length: n }, (_, c) => q.isDark(r, c)));
}
