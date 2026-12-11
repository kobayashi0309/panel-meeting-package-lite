# Panel Package — Lite Edition (Free)

A small driver kit for talking to several web AI services (ChatGPT, Claude, Perplexity) from one environment, through a single command-line interface.

This is the free lite edition of the Panel Meeting Package: 3 services out of the 9 in the full edition, without the meeting bridge, the selector-maintenance guide, and the operations know-how. It is the working skeleton the author actually runs day to day, reduced to its core.

> **No warranty, use at your own risk.** This kit assumes an intermediate-or-above user: you can run and edit shell/Node scripts, use SSH, and work with Chrome DevTools Protocol (CDP). See `NOTICE.md` before you start. MIT licensed.

## What it does

- One wrapper (`bin/panel-chat.sh`) secures a dedicated Chrome profile over an SSH tunnel and delegates to the CDP driver.
- One driver (`bin/panel-chat-cdp.mjs`) posts a message to a web AI service and collects the reply — the same shape for every service.
- Service definitions (URLs and selectors) live in one JSON file (`bin/panel-services.json`), so adding a service means adding an entry, not new code.
- The driver never types credentials. You log in manually once in the dedicated Chrome profile; if a service is not logged in, the driver stops with exit code 3.

## Layout

```
VERSION                  current version
NOTICE.md                please read first (no warranty / own risk)
LICENSE                  MIT
bin/
  panel-chat.sh          wrapper: SSH tunnel + dedicated Chrome, then delegates to the driver
  panel-chat-cdp.mjs     the CDP driver
  panel-services.json    service definitions (3 services in this edition)
  cdp-lib.mjs            small CDP helper library
patches/
  README.md              how patches are laid out and applied
```

## Quick start

1. Replace the placeholders in `bin/panel-chat.sh` (`[PLACEHOLDER_SSH_KEY]`, `[PLACEHOLDER_TASK_NAME]`, `[PLACEHOLDER_SSH_USER]`, `[PLACEHOLDER_PC_HOST]`) with your own values.
2. Log in to the target services manually in the dedicated Chrome profile.
3. Connection check: `bin/panel-chat.sh chatgpt --check`
4. Post and collect: `bin/panel-chat.sh chatgpt --message "text"`

## Full edition

The full edition (9 services, a meeting bridge that runs a multi-AI panel discussion, selector-maintenance procedures, and operations notes) is available on Gumroad:

- Free lite (this kit, as a packaged download): https://kobayashi45.gumroad.com/l/panel-meeting-package-lite
- Full edition: https://kobayashi45.gumroad.com/l/panel-meeting-package
