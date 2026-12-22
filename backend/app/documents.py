from io import BytesIO

from fastapi import HTTPException, UploadFile
from pypdf import PdfReader

MAX_PDF_BYTES = 5 * 1024 * 1024
MAX_TEXT_LENGTH = 30000


async def extract_pdf(file: UploadFile, metadata: dict | None = None) -> str:
    if not file.filename or not file.filename.lower().endswith(".pdf"):
        raise HTTPException(422, "Please upload a PDF file")
    contents = await file.read(MAX_PDF_BYTES + 1)
    if len(contents) > MAX_PDF_BYTES:
        raise HTTPException(413, "PDF must be 5 MB or smaller")
    if not contents.startswith(b"%PDF-"):
        raise HTTPException(422, "The file is not a valid PDF")
    try:
        reader = PdfReader(BytesIO(contents), strict=True)
        if reader.is_encrypted or len(reader.pages) > 50:
            raise HTTPException(422, "Use an unencrypted PDF with at most 50 pages")
        if metadata is not None:
            metadata["pages"] = len(reader.pages)
        parts = []
        length = 0
        for page in reader.pages:
            text = page.extract_text() or ""
            length += len(text)
            if length > MAX_TEXT_LENGTH:
                raise HTTPException(422, "PDF text exceeds the supported length")
            parts.append(text)
        result = "\n".join(parts).strip()
    except HTTPException:
        raise
    except Exception as exc:
        raise HTTPException(422, "Could not read this PDF") from exc
    if not result:
        raise HTTPException(422, "No selectable text was found in this PDF")
    return result
