#!/usr/bin/env python3
"""One OpenAI chat-completion call for the Museville API runner.

Usage: python3 openai-call.py <request.json>

The request file is a JSON object:
  { "model": "...", "messages": [...], "temperature": 0.7, "max_tokens": 800 }

Prints the connector-style result JSON ({status, data|error}) on stdout.

Credentials: exactly the custom.openai connector's flow — the registered
connection's surrogate is attached by dynamic_credentials; the real key is
swapped in by Muse only on the approved request to api.openai.com. This
script never sees, prints, or stores a key.
"""
import json, sys, urllib.request, urllib.error
sys.path.insert(0, "/opt/muse/skills/custom-connector-setup/bin")
from dynamic_credentials import add_surrogate_to_request, read_json_response

class NoRedirect(urllib.request.HTTPRedirectHandler):
    def redirect_request(self, *args):
        raise RuntimeError("redirect refused, verify the endpoint")

def main():
    with open(sys.argv[1], "r", encoding="utf-8") as f:
        payload = json.load(f)
    url = "https://api.openai.com/v1/chat/completions"
    body = json.dumps(payload).encode("utf-8")
    req = urllib.request.Request(url, data=body, method="POST")
    req.add_header("Accept", "application/json")
    req.add_header("Content-Type", "application/json")
    add_surrogate_to_request(req, "custom.openai", allowed_hosts=["api.openai.com"])
    try:
        with urllib.request.build_opener(NoRedirect()).open(req, timeout=120) as resp:
            print(json.dumps({"status": resp.status, "data": read_json_response(resp)}))
    except urllib.error.HTTPError as e:
        try:
            data = json.loads(e.read().decode("utf-8", errors="replace"))
        except Exception:
            data = {"raw": str(e)}
        print(json.dumps({"status": e.code, "data": data}))
    except Exception as e:
        print(json.dumps({"status": None, "error": str(e)}))

if __name__ == "__main__":
    main()
