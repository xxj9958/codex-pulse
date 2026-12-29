---
name: codex-pulse
description: Open a local side window for Codex token pricing, usage estimates and installed plugins on Windows. Use for requests to show the Pulse panel or inspect local cost counters, not for general pricing questions.
---

When asked to open the panel, run Launch.cmd in this skill directory. It starts a read-only local service and opens an Edge app window. If the user prefers the Codex browser panel, run node server.cjs and use the printed loopback URL in that panel. Report configured rates as user-maintained estimates. Never send the session files, config, or credentials elsewhere.
