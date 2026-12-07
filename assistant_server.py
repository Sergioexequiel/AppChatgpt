"""Serve Mostrador locally with optional OpenAI interpretation."""
import json
import os
from http.server import BaseHTTPRequestHandler, HTTPServer
from pathlib import Path
from urllib.request import Request, urlopen

INDEX = Path(__file__).with_name("index.html")
PROPERTIES = {
    "kind": {"type": "string", "enum": ["stock", "price", "create", "clarify"]},
    "query": {"type": "string"},
    "tier": {"type": ["string", "null"], "enum": ["retail", "wholesale", None]},
    "mode": {"type": ["string", "null"], "enum": ["percent", "pesos", None]},
    "value": {"type": ["number", "null"]},
    "question": {"type": "string"},
}
INSTRUCTIONS = """Interpret one user's request for an Argentine retail inventory app.
Return one plan. Never claim a change was saved. You have no tools.
For stock, put the product name or barcode in query. For price, put the product
in query, set mode to pesos for an amount or percent for a percentage, and use
a signed value for an increase or decrease. Only support relative changes.
If the user omitted the price list use null. If they omitted the product, leave
query empty. For create, extract the proposed name as written, preserving its
size and brand. Never infer the name, amounts, or list. Return clarify with a
short question in Argentine Spanish if the request is ambiguous, conditional,
contains multiple operations, or involves an unsupported operation. The app
supports stock consultation, relative price changes, and creating one product.
Use an empty string or null for any unused fields.
"""


def interpret(message, key):
    data = {
        "model": os.environ.get("OPENAI_ASSISTANT_MODEL", "gpt-4.1-mini"),
        "instructions": INSTRUCTIONS,
        "input": message,
        "store": False,
        "max_output_tokens": 350,
        "text": {
            "format": {
                "type": "json_schema",
                "name": "mostrador_plan",
                "strict": True,
                "schema": {
                    "type": "object",
                    "properties": PROPERTIES,
                    "required": list(PROPERTIES),
                    "additionalProperties": False,
                },
            }
        },
    }
    req = Request(
        "https://api.openai.com/v1/responses",
        data=json.dumps(data).encode(),
        headers={"Authorization": f"Bearer {key}", "Content-Type": "application/json"},
    )
    with urlopen(req, timeout=20) as response:
        result = json.load(response)
    for item in result.get("output", []):
        for content in item.get("content", []):
            if content.get("type") == "output_text":
                return json.loads(content["text"])
    raise ValueError("No structured plan returned")


class MostradorHandler(BaseHTTPRequestHandler):
    def respond(self, status, content_type, body):
        self.send_response(status)
        self.send_header("Content-Type", content_type)
        self.send_header("Content-Length", str(len(body)))
        self.send_header("Cache-Control", "no-store")
        self.send_header("X-Content-Type-Options", "nosniff")
        self.end_headers()
        self.wfile.write(body)

    def json_response(self, status, data):
        self.respond(status, "application/json; charset=utf-8", json.dumps(data).encode())

    def do_GET(self):
        if self.path not in ("/", "/index.html"):
            return self.json_response(404, {"error": "Ruta inexistente."})
        html = INDEX.read_text(encoding="utf-8")
        if os.environ.get("OPENAI_API_KEY"):
            html = html.replace("<body>", '<body data-assistant-model="enabled">', 1)
        self.respond(200, "text/html; charset=utf-8", html.encode())

    def do_POST(self):
        if self.path != "/api/assistant":
            return self.json_response(404, {"error": "Ruta inexistente."})
        if self.headers.get("Origin") != f"http://{self.headers.get('Host')}":
            return self.json_response(403, {"error": "Usá el asistente desde Mostrador."})
        key = os.environ.get("OPENAI_API_KEY")
        if not key:
            return self.json_response(503, {"error": "El modelo requiere configuración."})
        try:
            length = int(self.headers.get("Content-Length", "0"))
            if not 0 < length <= 4096:
                raise ValueError
            payload = json.loads(self.rfile.read(length))
            message = payload.get("message") if isinstance(payload, dict) else None
            if not isinstance(message, str) or not 0 < len(message.strip()) <= 240:
                raise ValueError
        except (ValueError, UnicodeError):
            return self.json_response(400, {"error": "Ingresá un pedido de hasta 240 caracteres."})
        try:
            plan = interpret(message, key)
        except (OSError, ValueError, KeyError):
            return self.json_response(502, {"error": "El modelo no respondió. Volvé a intentar."})
        self.json_response(200, plan)


if __name__ == "__main__":
    port = int(os.environ.get("MOSTRADOR_PORT", "3002"))
    print(f"Mostrador en http://127.0.0.1:{port}", flush=True)
    HTTPServer(("127.0.0.1", port), MostradorHandler).serve_forever()
