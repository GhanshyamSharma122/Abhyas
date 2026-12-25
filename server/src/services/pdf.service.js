import pkg from 'pdf.js-extract';
import { MAX_SOURCE_CHARS, PDF_MAX_OCR_PAGES } from '../config/constants.js';
import { providers } from '../providers/index.js';
import { AppError } from '../utils/AppError.js';

const { PDFExtract } = pkg;
const extractor = new PDFExtract();

export function countNonSpace(text) {
  return String(text ?? '').replace(/\s/g, '').length;
}

export async function extractPdfText(filePath) {
  const data = await extractor.extract(filePath, {});
  const pages = data?.pages ?? [];
  const text = pages
    .map((page) =>
      (page.content ?? [])
        .map((item) => (item.str ?? '').trim())
        .filter(Boolean)
        .join(' '),
    )
    .filter((line) => line.length > 0)
    .join('\n');
  return { text, numPages: pages.length };
}

// Text extraction first; OCR fallback for scanned PDFs with at most 10 pages (§17).
export async function preparePdfSource({ filePath, language, userId }) {
  const { text, numPages } = await extractPdfText(filePath);
  if (countNonSpace(text) >= 100) return text.slice(0, MAX_SOURCE_CHARS);
  if (numPages > PDF_MAX_OCR_PAGES) {
    throw new AppError(422, 'NO_TEXT_FOUND', 'No readable text was found in this PDF.');
  }
  const ocr = await providers.ocr.parse({ filePath, contentType: 'printed', language, userId });
  const ocrText = String(ocr?.text ?? '');
  if (countNonSpace(ocrText) === 0) {
    throw new AppError(422, 'NO_TEXT_FOUND', 'No readable text was found in this PDF.');
  }
  return ocrText.slice(0, MAX_SOURCE_CHARS);
}
