/**
 * Génération locale du QR code d'un chantier (bibliothèque `qrcode`, aucun service externe).
 * Bleu marine sur fond blanc, zone de silence de 4 modules, correction d'erreur « M ».
 */
import QRCode from "qrcode";

export const QR_COLORS = { dark: "#112d3eff", light: "#ffffffff" } as const;

export function qrPngDataUrl(text: string, width = 768): Promise<string> {
  return QRCode.toDataURL(text, { errorCorrectionLevel: "M", margin: 4, width, color: QR_COLORS });
}

/** Nom de fichier sans accents ni caractères spéciaux. */
export function qrFileName(siteName: string, siteId: string): string {
  const slug = siteName
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "")
    .slice(0, 50);
  return `qr-chantier-${slug || "chantier"}-${siteId}.png`;
}
