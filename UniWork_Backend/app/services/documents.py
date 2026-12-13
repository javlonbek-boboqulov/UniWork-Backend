"""Checks for an uploaded company document (registration certificate).

The type is decided from the file's first bytes, never from its name or
the Content-Type the browser sent: both are chosen by the uploader, so a
program renamed to "guvohnoma.pdf" must still be refused.
"""
MAX_DOCUMENT_BYTES = 5 * 1024 * 1024  # 5 MB

# (signature, content type, file extension)
_SIGNATURES: tuple[tuple[bytes, str, str], ...] = (
    (b"%PDF-", "application/pdf", "pdf"),
    (b"\x89PNG\r\n\x1a\n", "image/png", "png"),
    (b"\xff\xd8\xff", "image/jpeg", "jpg"),
)

ALLOWED_LABEL = "PDF, PNG yoki JPG"


def detect_document_type(data: bytes) -> tuple[str, str] | None:
    """(content type, extension) for an allowed document, otherwise None."""
    for signature, content_type, extension in _SIGNATURES:
        if data.startswith(signature):
            return content_type, extension
    return None
