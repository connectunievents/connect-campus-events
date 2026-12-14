#!/usr/bin/env python3
"""
Connect: one-step setup for "Continue with Microsoft" (Azure / Entra ID).

What it does (capstone project info and guidlines/SETUP.md section 3, automated):
  1. Signs you in to Azure (a browser window opens, you sign in yourself).
  2. Creates (or reuses) an app registration called "Connect" that accepts
     school/work Microsoft accounts AND personal Outlook/Hotmail accounts.
  3. Points it at your Supabase callback URL, asks Microsoft to include the
     user's email in the sign-in token, and adds the sign-in permissions.
  4. Makes a client secret (valid 2 years).
  5. Optionally switches on the Azure provider in Supabase for you
     (needs a Supabase access token), otherwise prints what to paste.

Needs: Python 3.8+ and the Azure CLI ("az").
  Windows:  winget install -e --id Microsoft.AzureCLI   (then open a NEW terminal)
  Mac:      brew install azure-cli

Run from anywhere:
  python scripts/setup_azure.py
  python scripts/setup_azure.py --dry-run     # show what it would do, change nothing

Nothing secret is written to disk or to git: the secret is only printed on screen
(and sent to Supabase if you choose that).
"""
from __future__ import annotations

import argparse
import getpass
import json
import os
import re
import shutil
import subprocess
import sys
import tempfile
import urllib.error
import urllib.request

APP_NAME = "Connect"
AUDIENCE = "AzureADandPersonalMicrosoftAccount"  # uni Office 365 + personal Outlook accounts
TENANT_URL = "https://login.microsoftonline.com/common"

# Microsoft Graph delegated permissions used for sign-in.
GRAPH_API = "00000003-0000-0000-c000-000000000000"
GRAPH_SCOPES = {
    "openid": "37f7f235-527c-4136-accd-4a02d197296e",
    "email": "64a6cdd6-aab1-4aaf-94b8-3cc8405e90d0",
    "profile": "14dad69e-099b-42c9-810b-d002981feec1",
    "User.Read": "e1fe6dd8-ba31-4d61-89e7-88639da4683d",
}

DRY_RUN = False


# ---------------------------------------------------------------- helpers
def say(msg: str = "") -> None:
    print(msg, flush=True)


def step(n: int, msg: str) -> None:
    say(f"\n[{n}/6] {msg}")


def fail(msg: str) -> None:
    say(f"\nERROR: {msg}")
    sys.exit(1)


def az_path() -> str:
    path = shutil.which("az") or shutil.which("az.cmd")
    if not path:
        fail(
            "The Azure CLI isn't installed.\n"
            "  Windows: winget install -e --id Microsoft.AzureCLI   (then open a NEW terminal)\n"
            "  Mac:     brew install azure-cli\n"
            "Then run this script again."
        )
    return path


def az(*args: str, parse: bool = True, check: bool = True, changes: bool = False):
    """Run an az command. `changes=True` marks commands that modify Azure (skipped in --dry-run)."""
    cmd = [az_path(), *args]
    if parse:
        cmd += ["--output", "json"]
    if DRY_RUN and changes:
        say("   (dry run) would run: az " + " ".join(args))
        return {} if parse else ""
    res = subprocess.run(cmd, capture_output=True, text=True)
    if res.returncode != 0:
        if check:
            fail(f"az {' '.join(args[:3])} failed:\n{res.stderr.strip()}")
        return None
    if not parse:
        return res.stdout.strip()
    out = res.stdout.strip()
    return json.loads(out) if out else {}


def ask(prompt: str, default: str | None = None) -> str:
    suffix = f" [{default}]" if default else ""
    val = input(f"{prompt}{suffix}: ").strip()
    return val or (default or "")


def project_ref_from(text: str) -> str | None:
    text = text.strip()
    m = re.search(r"([a-z0-9]{20})\.supabase\.co", text)
    if m:
        return m.group(1)
    if re.fullmatch(r"[a-z0-9]{20}", text):
        return text
    return None


def find_supabase_ref() -> str | None:
    """Try to read the project ref from app/.env.local so the user doesn't have to type it."""
    here = os.path.dirname(os.path.abspath(__file__))
    for env in (os.path.join(here, "..", "app", ".env.local"), os.path.join(os.getcwd(), ".env.local")):
        try:
            with open(env, encoding="utf-8") as f:
                for line in f:
                    if line.startswith("NEXT_PUBLIC_SUPABASE_URL="):
                        return project_ref_from(line.split("=", 1)[1])
        except OSError:
            pass
    return None


# ---------------------------------------------------------------- steps
def sign_in() -> None:
    step(1, "Signing in to Azure")
    acct = az("account", "show", check=False)
    if acct:
        say(f"   Already signed in as {acct.get('user', {}).get('name', '?')}")
        if ask("   Use this account? (y/n)", "y").lower().startswith("y"):
            return
    say("   A browser window will open. Sign in with the Microsoft account that should own the app.")
    # --allow-no-subscriptions: app registrations don't need a paid Azure subscription.
    if subprocess.run([az_path(), "login", "--allow-no-subscriptions", "--output", "none"]).returncode != 0:
        fail("Azure sign-in didn't finish.")


def get_callback() -> tuple[str, str]:
    step(2, "Finding your Supabase project")
    ref = find_supabase_ref()
    if ref:
        say(f"   Found project ref in .env.local: {ref}")
    while not ref:
        ref = project_ref_from(ask("   Paste your Supabase project URL (https://xxxx.supabase.co) or project ref"))
        if not ref:
            say("   That doesn't look right. It's the 20-letter code in your Supabase URL.")
    callback = f"https://{ref}.supabase.co/auth/v1/callback"
    say(f"   Callback URL: {callback}")
    return ref, callback


def create_or_reuse_app(callback: str) -> str:
    step(3, f'Creating the "{APP_NAME}" app registration')
    existing = az("ad", "app", "list", "--display-name", APP_NAME) or []
    if existing:
        app_id = existing[0]["appId"]
        say(f"   Reusing existing app ({app_id}) and updating its settings.")
        az("ad", "app", "update", "--id", app_id,
           "--sign-in-audience", AUDIENCE,
           "--web-redirect-uris", callback,
           parse=False, changes=True)
    else:
        created = az("ad", "app", "create",
                     "--display-name", APP_NAME,
                     "--sign-in-audience", AUDIENCE,
                     "--web-redirect-uris", callback,
                     # personal Microsoft accounts require v2 tokens
                     "--requested-access-token-version", "2",
                     changes=True)
        app_id = created.get("appId", "<new-app-id>")
        say(f"   Created app {app_id}")

    # Ask Microsoft to put the user's email in the ID token (Supabase needs it).
    claims = {"idToken": [{"name": "email", "essential": False}], "accessToken": [], "saml2Token": []}
    with tempfile.NamedTemporaryFile("w", suffix=".json", delete=False) as f:
        json.dump(claims, f)
        claims_file = f.name
    try:
        az("ad", "app", "update", "--id", app_id, "--optional-claims", f"@{claims_file}",
           parse=False, changes=True)
    finally:
        os.unlink(claims_file)
    say("   Email claim added to the sign-in token.")
    return app_id


def add_permissions(app_id: str) -> None:
    step(4, "Adding sign-in permissions (openid, email, profile, User.Read)")
    perms = [f"{pid}=Scope" for pid in GRAPH_SCOPES.values()]
    res = az("ad", "app", "permission", "add", "--id", app_id, "--api", GRAPH_API,
             "--api-permissions", *perms, parse=False, check=False, changes=True)
    if res is None:
        say("   Couldn't add them automatically (not fatal). Students will just be asked to consent on first sign-in.")
    else:
        say("   Done. These are standard sign-in permissions; no admin approval needed.")


def make_secret(app_id: str) -> str:
    step(5, "Creating a client secret (valid 2 years)")
    cred = az("ad", "app", "credential", "reset", "--id", app_id, "--append",
              "--display-name", "supabase", "--years", "2", changes=True)
    secret = cred.get("password") if cred else None
    if DRY_RUN:
        return "<secret-shown-here>"
    if not secret:
        fail("Azure didn't return a secret.")
    say("   Secret created.")
    return secret


def configure_supabase(ref: str, app_id: str, secret: str) -> bool:
    step(6, "Switching on Microsoft sign-in in Supabase")
    say("   I can do this for you with a Supabase access token")
    say("   (create one at https://supabase.com/dashboard/account/tokens; you can delete it afterwards).")
    token = getpass.getpass("   Paste the token (input hidden), or press Enter to do it by hand: ").strip()
    if not token:
        return False
    if DRY_RUN:
        say("   (dry run) would turn on the Azure provider in Supabase.")
        return True
    body = json.dumps({
        "external_azure_enabled": True,
        "external_azure_client_id": app_id,
        "external_azure_secret": secret,
        "external_azure_url": TENANT_URL,
    }).encode()
    req = urllib.request.Request(
        f"https://api.supabase.com/v1/projects/{ref}/config/auth",
        data=body, method="PATCH",
        headers={"Authorization": f"Bearer {token}", "Content-Type": "application/json"},
    )
    try:
        with urllib.request.urlopen(req, timeout=30) as r:
            ok = 200 <= r.status < 300
    except urllib.error.HTTPError as e:
        say(f"   Supabase said {e.code}: {e.read().decode(errors='replace')[:300]}")
        ok = False
    except urllib.error.URLError as e:
        say(f"   Couldn't reach Supabase: {e.reason}")
        ok = False
    say("   Supabase updated: Microsoft sign-in is ON." if ok else "   Falling back to manual steps below.")
    return ok


def enable_button_locally() -> None:
    here = os.path.dirname(os.path.abspath(__file__))
    env = os.path.normpath(os.path.join(here, "..", "app", ".env.local"))
    if not os.path.exists(env) or DRY_RUN:
        return
    with open(env, encoding="utf-8") as f:
        text = f.read()
    if re.search(r"^NEXT_PUBLIC_AUTH_MICROSOFT=", text, re.M):
        text = re.sub(r"^NEXT_PUBLIC_AUTH_MICROSOFT=.*$", "NEXT_PUBLIC_AUTH_MICROSOFT=1", text, flags=re.M)
    else:
        text = text.rstrip("\n") + "\nNEXT_PUBLIC_AUTH_MICROSOFT=1\n"
    with open(env, "w", encoding="utf-8") as f:
        f.write(text)
    say(f"   Set NEXT_PUBLIC_AUTH_MICROSOFT=1 in {env}")


# ---------------------------------------------------------------- main
def main() -> None:
    global DRY_RUN
    p = argparse.ArgumentParser(description="Set up Microsoft (Azure) sign-in for Connect.")
    p.add_argument("--dry-run", action="store_true", help="show what would happen without changing anything")
    DRY_RUN = p.parse_args().dry_run

    say("Connect: Microsoft sign-in setup" + ("  (DRY RUN: nothing will change)" if DRY_RUN else ""))
    az_path()
    sign_in()
    ref, callback = get_callback()
    app_id = create_or_reuse_app(callback)
    add_permissions(app_id)
    secret = make_secret(app_id)
    done = configure_supabase(ref, app_id, secret)
    enable_button_locally()

    say("\n" + "=" * 64)
    say("ALMOST DONE")
    say("=" * 64)
    if not done:
        say("In Supabase: Authentication -> Sign In / Providers -> Azure -> Enable, then paste:")
        say(f"   Application (client) ID : {app_id}")
        say(f"   Secret value            : {secret}")
        say(f"   Azure Tenant URL        : {TENANT_URL}")
        say("   -> Save.  (Copy the secret now: Azure never shows it again.)\n")
    say("Show the Microsoft button on the live site:")
    say("   Netlify -> Site configuration -> Environment variables -> add")
    say("   NEXT_PUBLIC_AUTH_MICROSOFT = 1   then Deploys -> Trigger deploy.")
    say("\nIf a student sees 'Need admin approval', their university's IT has to approve")
    say(f'"{APP_NAME}" once for their tenant.')


if __name__ == "__main__":
    try:
        main()
    except KeyboardInterrupt:
        say("\nCancelled.")
