# Museville on Azure: setup checklist

State as of 2026-12-12 evening. Fabio chose the Azure route for the
playable web version (any LLM can play the residents; the engine is
model-agnostic, chat completions is the API). The AIRS production
resource `oai-airs-prod-6gcl` stays locked down: key authentication is
disabled there (403 `AuthenticationTypeDisabled`, verified), and
Museville does not weaken it. The town gets its own resource in
`rg-museville` (eastus2, already exists, empty) with its own billing
line. The Muse smart run (run-1) is paused mid Day 5 planning at
Fabio's word; nothing here touches it.

## Step 1: Fabio creates the resource (Cloud Shell)

```bash
az cognitiveservices account create --name oai-museville --resource-group rg-museville --kind OpenAI --sku S0 --location eastus2 --custom-domain oai-museville --yes
az cognitiveservices account deployment create --name oai-museville --resource-group rg-museville --deployment-name gpt-5-mini --model-name gpt-5-mini --model-version 2025-08-07 --model-format OpenAI --sku-name GlobalStandard --sku-capacity 10
az cognitiveservices account show --name oai-museville --resource-group rg-museville --query properties.endpoint -o tsv
az cognitiveservices account keys list --name oai-museville --resource-group rg-museville
```

Key authentication is on by default on a new resource. If the name or
custom domain is taken, pick another (for example `oai-museville-fc`)
in both places; the host below follows whatever name wins. Later
deployments on the same resource, per the model discussion: Claude
Sonnet 4-5 as the reference town, Grok-4 as the chaos control, Luna
as the economy option if its region allows.

## Step 2: Freddy registers the connector and takes the key

The driver never sees a key. A new resource needs its own connector
registration because the credential is bound to registered hosts:

```json
{
  "provider": "azure-openai-museville",
  "auth_scheme": "api_key",
  "placement": "custom_header:api-key",
  "api_hosts": ["oai-museville.openai.azure.com"]
}
```

Register with `credentials.request_api_access`, then Fabio pastes KEY 1
or KEY 2 from the new resource into the secure entry card. The host in
`api_hosts` must match the real endpoint host from Step 1.

## Step 3: local test against the new resource (no code changes)

`azure-call.py` and `api-driver.mjs` are host-parameterized (verified
2026-12-12: default URL unchanged, override URL exact, non-Azure host
rejected, dry run clean at 10 turns / 0 invalid):

```bash
cd smart/api-runner
MUSEVILLE_AZURE_HOST=oai-museville.openai.azure.com \
MUSEVILLE_AZURE_CONNECTOR=custom.azure-openai-museville \
node api-driver.mjs --provider azure --deployment gpt-5-mini --seed 2027 --hours 3
```

Preflight runs first; on success the throwaway town plays planning
plus Hours 1 to 3, with token totals and verbatim samples in
`smart/runs/api-test-azure-1/api-test-log.md`. That log is the cost and
texture evidence for the hosting decision.

## Step 4: host the playable version (after the local test passes)

Pieces already built and tested locally: `smart/bridge/` (19/19 bridge
tests, 15/15 poller tests, redacted snapshot, token + nonce + rate
limit + abuse detection + kill switch + audit log), the live web page
in the correax-web tree as `museville-live` with the API address in one
CONFIG line, and this API runner. Remaining for Azure hosting:

- App Service in `rg-museville` running the bridge plus the runner,
  state on persistent storage, model key and operator token in
  application settings (never in the repo).
- Bridge settings on the host: `MUSEVILLE_OPERATOR_TOKEN` (generated,
  stored only in app settings), `MUSEVILLE_CORS_ORIGINS=https://correax.com`,
  state/audit/commands/nonces/intent paths on the persistent volume.
- Set `API_BASE` in the `museville-live` page to the App Service
  origin, delta-push correax-web, dispatch the production deploy,
  verify live bytes, then add the one-anchor link from the scripted
  page.
- The runner on the host reads the model endpoint and key from app
  settings instead of the local connector surrogate; that transport
  swap is the one code change hosting still needs.

Nothing in Step 4 starts until Fabio approves the App Service (the
paid host) after seeing the Step 3 numbers.
