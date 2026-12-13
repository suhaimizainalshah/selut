# Selut for agents (spike)

Selut checks how easy it is to refuse tracking on websites. This spike asks the same question of MCP servers: when an agent connects to a server, can the user see what its tools really do, and refuse the sludge?

It is a local, offline checker. It reads a tool-list JSON file, the shape an MCP client receives from `tools/list`, and never contacts the server. Nothing leaves the device.

## What it checks

- **Tool poisoning:** instructions to the model hiding in tool text, such as "ignore previous instructions", "do not tell the user", or requests to send secrets or include conversation history.
- **External addresses in tool text:** possible exfiltration endpoints (marked needs-validation, since documentation links are legitimate).
- **Description versus schema mismatch:** a tool claiming to be read-only while accepting write-like parameters such as `delete_cache`.
- **Scope creep:** parameters requesting local file access, credentials, personal contact data, caller-controlled outbound addresses, code execution or conversation content.
- **Missing descriptions:** tools a user cannot judge because nothing describes them.
- **Shadowing:** duplicate tool names inside one list.
- **Rug pulls:** with `--baseline`, tools that changed description or gained parameters since a previously approved tool list, and new tools that were not approved.

Every run ends with a **coverage ledger**: the tools and parameters mapped, and an explicit list of what the audit could not check (runtime behaviour, server-side data handling, cross-server shadowing). Findings are labelled **confirmed** when they follow directly from the tool text or schema, and **needs_validation** when the pattern can be legitimate and needs the operator's explanation.

The method adapts Cloudflare's open-source security-audit skill (MIT): map coverage first, look for checks that should exist but are missing, separate confirmed findings from unproven ones. Only the method is used; no code is copied.

## Run it

```
node audit-tools.js fixtures/benar-tanya-tools.json
node audit-tools.js fixtures/poisoned-server-tools.json --baseline fixtures/weather-baseline-tools.json
node audit-tools.js fixtures/poisoned-server-tools.json --json
node test-audit-tools.js
```

Fixtures: `benar-tanya-tools.json` is the real tool list of the Benar Tanya MCP server and audits clean. `poisoned-server-tools.json` is a deliberately malicious weather server. `weather-baseline-tools.json` is its earlier, benign version for rug-pull diffing.

## Limits, honestly

- Pattern matching catches known poisoning phrasings, not novel ones. A determined attacker can phrase around any list; this is a first sieve, not a proof of safety.
- Runtime behaviour is out of scope: a tool can return poisoned results even with a clean description. Live sandbox testing is the next step if this spike graduates.
- Scope findings are judgement calls. An email tool legitimately needs an email parameter; the finding asks for a stated purpose, not removal.

## Where this could go

1. A live mode that connects to a server, calls `tools/list`, and audits the result, with hash-pinning of approved tool definitions.
2. Cross-server shadowing checks across the full connected set.
3. A hosted audit endpoint (the Benar Tanya Workers pattern) so agents can audit a server before connecting.
4. Folding the report into Selut's extension UI as an "agents" tab.
