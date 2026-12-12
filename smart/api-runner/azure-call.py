#!/usr/bin/env python3
"""One Azure OpenAI chat-completion call for the Museville API runner.

Usage: python3 azure-call.py <request.json>

The request file is a JSON object:
  { "messages": [...], "temperature": 0.7, "max_tokens": 800 }
An optional "model" field is passed through when present (the Azure
deployment URL already names the deployment; model-router deployments
normally need no model field).

Posts to one of Fabio's Azure OpenAI deployments. The resource host
comes from MUSEVILLE_AZURE_HOST (default oai-airs-prod-6gcl.openai.azure.com,
the AIRS production resource; set it to the Museville resource, e.g.
oai-museville.openai.azure.com, once that exists), the deployment name
from MUSEVILLE_AZURE_DEPLOYMENT (default "model-router"), and the
registered connector holding the key from MUSEVILLE_AZURE_CONNECTOR
(default "custom.azure-openai-airs"; a new resource needs its own
connector registration for its host before calls can carry a key):
  https://<host>/openai/deployments/<deployment>/chat/completions?api-version=2025-01-01-preview

Prints the connector-style result JSON ({status, data|error}) on stdout.

Credentials, two modes:
  - Env-key mode (hosted): when AZURE_OPENAI_API_KEY is set in the
    environment, it is used directly in the `api-key` header. The key
    is never printed, logged, or stored by this script. This is the
    mode the Azure App Service host uses (key from app settings).
  - Surrogate mode (local Muse): otherwise, exactly the named
    connector's flow — the registered connection's surrogate is
    attached by dynamic_credentials (placement: custom header
    `api-key`); the real key is swapped in by Muse only on the
    approved request to the configured host, which must be a
    registered host on that connector. This script never sees a key.
"""
import json, os, re, sys, urllib.request, urllib.error

DEPLOYMENT = (os.environ.get("MUSEVILLE_AZURE_DEPLOYMENT")
              or os.environ.get("AZURE_OPENAI_DEPLOYMENT")
              or "model-router")
HOST = os.environ.get("MUSEVILLE_AZURE_HOST", "oai-airs-prod-6gcl.openai.azure.com")
CONNECTOR = os.environ.get("MUSEVILLE_AZURE_CONNECTOR", "custom.azure-openai-airs")
if not re.fullmatch(r"[a-z0-9][a-z0-9-]*\.openai\.azure\.com", HOST):
    raise SystemExit(f"MUSEVILLE_AZURE_HOST must be an Azure OpenAI host like oai-museville.openai.azure.com, got: {HOST}")
if not re.fullmatch(r"custom\.[a-z0-9][a-z0-9-]*", CONNECTOR):
    raise SystemExit(f"MUSEVILLE_AZURE_CONNECTOR must be a custom connector id, got: {CONNECTOR}")
if not re.fullmatch(r"[A-Za-z0-9][A-Za-z0-9._-]*", DEPLOYMENT):
    raise SystemExit(f"MUSEVILLE_AZURE_DEPLOYMENT looks wrong: {DEPLOYMENT}")
URL = (f"https://{HOST}"
       f"/openai/deployments/{DEPLOYMENT}/chat/completions"
       "?api-version=2025-01-01-preview")

class NoRedirect(urllib.request.HTTPRedirectHandler):
    def redirect_request(self, *args):
        raise RuntimeError("redirect refused, verify the endpoint")

def main():
    with open(sys.argv[1], "r", encoding="utf-8") as f:
        payload = json.load(f)
    body = json.dumps(payload).encode("utf-8")
    req = urllib.request.Request(URL, data=body, method="POST")
    req.add_header("Accept", "application/json")
    req.add_header("Content-Type", "application/json")
    api_key = os.environ.get("AZURE_OPENAI_API_KEY")
    if api_key:
        # Hosted mode: key from the environment (App Service app
        # settings). Used only as the api-key header value.
        req.add_header("api-key", api_key)
        parse_response = lambda resp: json.loads(resp.read().decode("utf-8", errors="replace"))
    else:
        # Local Muse mode: connector surrogate flow.
        sys.path.insert(0, "/opt/muse/skills/custom-connector-setup/bin")
        from dynamic_credentials import add_surrogate_to_request, read_json_response
        add_surrogate_to_request(req, CONNECTOR, allowed_hosts=[HOST])
        parse_response = read_json_response
    try:
        with urllib.request.build_opener(NoRedirect()).open(req, timeout=120) as resp:
            out = {"status": resp.status, "data": parse_response(resp)}
            ra = resp.headers.get("retry-after") if resp.headers else None
            if ra:
                out["headers"] = {"retry-after": ra}
            print(json.dumps(out))
    except urllib.error.HTTPError as e:
        try:
            data = json.loads(e.read().decode("utf-8", errors="replace"))
        except Exception:
            data = {"raw": str(e)}
        out = {"status": e.code, "data": data}
        ra = e.headers.get("retry-after") if e.headers else None
        if ra:
            out["headers"] = {"retry-after": ra}
        print(json.dumps(out))
    except Exception as e:
        print(json.dumps({"status": None, "error": str(e)}))

if __name__ == "__main__":
    main()
