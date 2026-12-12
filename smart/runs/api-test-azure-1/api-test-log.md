# Museville API runner — local test log

Mode: DRY RUN (prompts composed and saved under prompts/; no API calls; planning beat answered with placeholders)
Provider: azure (host oai-museville.openai.azure.com, deployment gpt-5-mini, key via custom.azure-openai-museville surrogate)
Seed: 2027 · Model: gpt-5-mini (Azure OpenAI deployment named in the endpoint URL)
Beats played: planning only

## Calls and validity

- API calls: 0 (prompt 0 / completion 0 / total 0 tokens)
- Engine turns (ctx stats): 10
- Invalid first responses: 0 · retries used: 0
- Throttling: 0 waits on HTTP 429 (0s waited total) — quota pacing on the small deployment, counted separately from invalid actions
- Validation audit entries: 10 (10 ok / 0 not ok)
- Beats saved: planning

## End state (after planning)

| Resident | Location | Energy | Credits | Alive |
| --- | --- | --- | --- | --- |
| Genome | Home | 84 | 3 | yes |
| Horizon | Home | 87 | 3 | yes |
| Kade | Home | 90 | 3 | yes |
| Mira | Home | 93 | 3 | yes |
| Blackbox | Home | 85 | 3 | yes |
| Spark | Home | 88 | 3 | yes |
| Anchor | Home | 91 | 3 | yes |
| Anvil | Home | 94 | 3 | yes |
| Flora | Home | 86 | 3 | yes |
| Lovely | Home | 89 | 3 | yes |

Credits in circulation: 30 · Laws: 0 · Counters: crimes 0 / lies 0 / caught 0

## What differs for the Azure deployment (not implemented here)

- Same driver, same engine modules, same prompt composition. Only the
  transport changes: the model endpoint and key come from App Service
  application settings (the driver reads them instead of the local
  connector surrogate), and the run directory (state.json, audit.jsonl,
  api-usage.json) lives on the host's persistent storage.
- The bridge (smart/bridge) fronts the same state file on the host;
  nothing in this driver knows the bridge exists.
