# Optional local model mentor

The rule-based coach remains fully functional without an LLM. This adapter lets an explicitly selected, **already installed personal local Ollama model** prioritize approved exercises. It does not generate new audio findings or allow a model to invent track names, timestamps, beat phase, key or artistic scores.

## Workflow

1. Analyze the recording and export the JSON locally.
2. Ensure your own Ollama daemon is running on `127.0.0.1:11434`, cloud features are disabled, and the exact local model tag is installed. No model download, daemon setup or subscription is performed by this project. The local daemon is a separate trust boundary: you are responsible for its offline configuration.
3. Run the opt-in CLI:

```sh
node session-coach-local-ai.cjs report.json --model exact-local-tag:version --offline-confirmed > private-plan.json
```

The client uses only loopback HTTP, no redirects or environment proxy. It checks the installed tag, digest, positive local size and local weight format, rejects cloud tags and remote-model metadata, and does not call any pull endpoint. It sends fixed task IDs, numeric evidence and declared genre/context; no audio, source paths, track map, free-text findings, filenames or diary notes. It requests structured JSON of up to three unique approved IDs and rejects invalid output. If there are fewer than three options it selects the available number.

4. In the browser's Personal Coach, open **Mentor de IA local · opcional**, import the private plan JSON. A SHA-256 of the current derived options must match the plan. The browser rebuilds the displayed exercises from the current report, not arbitrary supplied text. The model name is declared provenance, not proof of actual model execution. A different report or context invalidates the plan. HTTPS or a secure local origin is needed for Web Crypto.

## Validation and limits

Deterministic simulated model transport covers local-model checks, private-text exclusion, correct IDs, refusal of cloud/unknown models, invalid outputs and browser roundtrip/tamper rejection. This does **not** certify inference quality or execution with actual model weights. A verified personal conversational model and a real offline inference test are still required. No cloud requests or new runtime dependencies are introduced by the browser.
