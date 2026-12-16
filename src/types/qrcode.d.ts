declare module "qrcode" {
  interface Options { type?: "svg" | "png"; width?: number; margin?: number; errorCorrectionLevel?: "L" | "M" | "Q" | "H" }
  interface QRCodeEncoder {
    toString(text: string, options: Options): Promise<string>;
    toBuffer(text: string, options: Options): Promise<Uint8Array>;
    toDataURL(text: string, options: Options): Promise<string>;
  }
  const QRCode: QRCodeEncoder;
  export default QRCode;
}
