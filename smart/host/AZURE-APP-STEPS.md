# Museville App Service — the steps only Fabio can do

Everything else is built: the host package (`smart/host/`), the
deploy workflow (`.github/workflows/deploy-museville-app.yml`), the
Azure OpenAI resource (`oai-museville` in `rg-museville`, deployment
`gpt-5-mini`). These are the steps that need your Azure login and
your GitHub repo settings. Run them in order, in **Azure Cloud
Shell** (Bash). Secrets are piped inside the shell session and never
need to be typed into chat or pasted anywhere except the one GitHub
secret in step 3.

## 1. Create the App Service plan and web app

```bash
az appservice plan create --name plan-museville --resource-group rg-museville --sku B1 --is-linux --location eastus2
az webapp create --name app-museville --resource-group rg-museville --plan plan-museville --runtime "NODE:22-lts"
az webapp config set --name app-museville --resource-group rg-museville --startup-file "npm start"
```

(B1 is the small paid tier, roughly $13/month. If the name
`app-museville` is taken globally, pick another and use it in place
of `app-museville` everywhere below, including the workflow's
app-name input.)

## 2. Set the application settings (keys stay inside the shell)

The model key is read from the Azure OpenAI resource and piped
straight into the app settings; the operator token is generated in
the shell. Neither is printed by these commands:

```bash
KEY=$(az cognitiveservices account keys list --name oai-museville --resource-group rg-museville --query key1 -o tsv)
TOKEN=$(openssl rand -hex 32)
az webapp config appsettings set --name app-museville --resource-group rg-museville --settings \
  AZURE_OPENAI_API_KEY="$KEY" \
  MUSEVILLE_OPERATOR_TOKEN="$TOKEN" \
  MUSEVILLE_AZURE_HOST=oai-museville.openai.azure.com \
  AZURE_OPENAI_DEPLOYMENT=gpt-5-mini \
  GAME_BEAT_MS=20000 \
  MUSEVILLE_CORS_ORIGINS=https://correax.com \
  MUSEVILLE_RUNS_DIR=/home/museville-runs
unset KEY TOKEN
```

Notes:

- `MUSEVILLE_RUNS_DIR=/home/museville-runs` matters: `/home` is the
  App Service persistent volume, so the town survives redeploys.
  Without it, state would live in the app folder and reset on each
  deploy.
- **Reading the operator token back** (you will need it once, to
  type into the web page's token prompt): portal → `app-museville`
  → **Configuration** → **Application settings** → *Show values*, or
  in Cloud Shell:
  `az webapp config appsettings list --name app-museville --resource-group rg-museville --query "[?name=='MUSEVILLE_OPERATOR_TOKEN'].value" -o tsv`
  Treat it like a password; it is the only credential that can send
  run/pause/reset commands to your town.
- One thing to verify once the app is up: the host calls
  `python3` for each model request (the Node image normally ships
  it). Check at `https://app-museville.scm.azurewebsites.net/webssh`
  with `python3 --version`. If it is somehow missing, tell Freddy —
  the fix is a small transport change, not a redesign.

## 3. Give GitHub the publish profile

Zip deploy authenticates with the app's publish profile. Newer App
Service apps ship with basic publishing credentials off; turn them
on, then download the profile:

```bash
az resource update --resource-group rg-museville --namespace Microsoft.Web --resource-type basicPublishingCredentialsPolicies --name scm --parent sites/app-museville --set properties.allow=true
az resource update --resource-group rg-museville --namespace Microsoft.Web --resource-type basicPublishingCredentialsPolicies --name ftp --parent sites/app-museville --set properties.allow=true
az webapp deployment list-publishing-profiles --name app-museville --resource-group rg-museville --xml > museville-publish.xml
```

Then open `museville-publish.xml` (Cloud Shell's editor, or download
it from the portal instead: `app-museville` → **Overview** → **Get
publish profile**) and save its **entire contents** as a GitHub
Actions secret:

- Repo `fabioc-aloha/museville` → **Settings** → **Secrets and
  variables** → **Actions** → **New repository secret**
- Name: `AZURE_WEBAPP_PUBLISH_PROFILE`
- Value: the whole XML file, pasted once. It contains a deployment
  password — the GitHub secret store is the right place for it, and
  it never goes in the repo or in chat. Delete the local
  `museville-publish.xml` afterwards.

## 4. Run the deploy workflow

GitHub repo → **Actions** → **Deploy Museville app** → **Run
workflow** (app name defaults to `app-museville`). It stages the
app root from `smart/` + `prompts/`, zips it, and deploys. First
boot takes a minute or two while the platform installs and starts
the app.

## 5. Confirm it is alive

Open:

```
https://app-museville.azurewebsites.net/api/status
```

You should see JSON with `"ok": true`, `"bridge": "museville-bridge"`,
`"day": 1`, and `"commandsEnabled": true`. The town starts **paused**
on a fresh Day 1 — nothing plays (and nothing spends model tokens)
until a signed Run command arrives from the web page with the
operator token from step 2.

After that, the remaining wiring is Freddy's: point the
`museville-live` page's `API_BASE` at
`https://app-museville.azurewebsites.net`, push, deploy the page,
and run the browser acceptance test in your Chrome.
