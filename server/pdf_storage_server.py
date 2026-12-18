"""Lightweight local Python PDF storage server for PathWise (no billing required)."""

from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
import json
from pathlib import Path
import re
import time
from urllib.parse import parse_qs, unquote, urlparse

HOST = "127.0.0.1"
PORT = 5001
MAX_PDF_BYTES = 25 * 1024 * 1024
UPLOAD_ROOT = Path(__file__).resolve().parent.parent / "uploads"
SAFE_SEGMENT_RE = re.compile(r"[^a-zA-Z0-9._-]")


def sanitize_segment(value: str, fallback: str = "item") -> str:
    cleaned = SAFE_SEGMENT_RE.sub("_", value or "").strip("._")
    return cleaned or fallback


class PdfStorageHandler(BaseHTTPRequestHandler):
    def _send_cors_headers(self) -> None:
        origin = self.headers.get("Origin", "")
        allowed = origin if origin in ("http://localhost:5173", "http://127.0.0.1:5173") else "*"
        self.send_header("Access-Control-Allow-Origin", allowed)
        self.send_header("Access-Control-Allow-Methods", "GET, POST, DELETE, OPTIONS")
        self.send_header("Access-Control-Allow-Headers", "Content-Type")

    def _send_json(self, status: int, payload: dict) -> None:
        body = json.dumps(payload).encode("utf-8")
        self.send_response(status)
        self._send_cors_headers()
        self.send_header("Content-Type", "application/json")
        self.send_header("Content-Length", str(len(body)))
        self.end_headers()
        self.wfile.write(body)

    def do_OPTIONS(self) -> None:
        self.send_response(204)
        self._send_cors_headers()
        self.end_headers()

    def do_GET(self) -> None:
        parsed = urlparse(self.path)
        if parsed.path == "/health":
            self._send_json(200, {"status": "ok"})
            return

        if parsed.path == "/api/materials":
            params = parse_qs(parsed.query)
            uid = sanitize_segment(params.get("uid", [""])[0], "")
            if not uid:
                self._send_json(400, {"error": "Missing uid query parameter."})
                return
            user_dir = (UPLOAD_ROOT / uid).resolve()
            files = []
            if user_dir.exists() and user_dir.is_dir():
                for file_path in sorted(user_dir.rglob("*.pdf")):
                    rel = file_path.relative_to(UPLOAD_ROOT).as_posix()
                    files.append(
                        {
                            "name": file_path.name,
                            "storagePath": rel,
                            "downloadUrl": f"http://{HOST}:{PORT}/files/{rel}",
                        }
                    )
            self._send_json(200, {"files": files})
            return

        if parsed.path.startswith("/files/"):
            rel_path = unquote(parsed.path[len("/files/"):])
            target = (UPLOAD_ROOT / rel_path).resolve()
            try:
                target.relative_to(UPLOAD_ROOT.resolve())
            except ValueError:
                self._send_json(403, {"error": "Invalid path."})
                return
            if not target.exists() or not target.is_file():
                self._send_json(404, {"error": "File not found."})
                return
            data = target.read_bytes()
            self.send_response(200)
            self._send_cors_headers()
            self.send_header("Content-Type", "application/pdf")
            self.send_header("Content-Disposition", f'inline; filename="{target.name}"')
            self.send_header("Content-Length", str(len(data)))
            self.end_headers()
            self.wfile.write(data)
            return

        self._send_json(404, {"error": "Not found."})

    def do_POST(self) -> None:
        parsed = urlparse(self.path)
        if parsed.path != "/api/materials":
            self._send_json(404, {"error": "Not found."})
            return

        params = parse_qs(parsed.query)
        uid = sanitize_segment(params.get("uid", [""])[0], "")
        subject_id = sanitize_segment(params.get("subjectId", ["general"])[0], "general")
        raw_name = params.get("filename", ["document.pdf"])[0]
        safe_name = sanitize_segment(raw_name, "document.pdf")
        if not safe_name.lower().endswith(".pdf"):
            safe_name = f"{safe_name}.pdf"

        if not uid:
            self._send_json(400, {"error": "Missing uid query parameter."})
            return

        content_length = int(self.headers.get("Content-Length", "0"))
        if content_length <= 0:
            self._send_json(400, {"error": "Empty request body."})
            return
        if content_length > MAX_PDF_BYTES:
            self._send_json(413, {"error": "PDF file must be 25 MB or smaller."})
            return

        data = self.rfile.read(content_length)
        if not data.startswith(b"%PDF-"):
            self._send_json(400, {"error": "Uploaded file is not a valid PDF."})
            return

        dest_dir = (UPLOAD_ROOT / uid / subject_id).resolve()
        dest_dir.mkdir(parents=True, exist_ok=True)
        stored_name = f"{int(time.time() * 1000)}_{safe_name}"
        dest_file = dest_dir / stored_name
        dest_file.write_bytes(data)

        rel = dest_file.relative_to(UPLOAD_ROOT).as_posix()
        self._send_json(
            201,
            {
                "name": raw_name,
                "storagePath": rel,
                "downloadUrl": f"http://{HOST}:{PORT}/files/{rel}",
                "size": len(data),
            },
        )

    def do_DELETE(self) -> None:
        parsed = urlparse(self.path)
        if parsed.path != "/api/materials":
            self._send_json(404, {"error": "Not found."})
            return

        params = parse_qs(parsed.query)
        rel_path = params.get("path", [""])[0]
        if not rel_path:
            self._send_json(400, {"error": "Missing path query parameter."})
            return

        target = (UPLOAD_ROOT / rel_path).resolve()
        try:
            target.relative_to(UPLOAD_ROOT.resolve())
        except ValueError:
            self._send_json(403, {"error": "Invalid path."})
            return

        if target.exists() and target.is_file():
            target.unlink()
        self._send_json(200, {"deleted": True})


if __name__ == "__main__":
    UPLOAD_ROOT.mkdir(parents=True, exist_ok=True)
    server = ThreadingHTTPServer((HOST, PORT), PdfStorageHandler)
    print(f"Python PDF Storage server running at http://{HOST}:{PORT}")
    server.serve_forever()
