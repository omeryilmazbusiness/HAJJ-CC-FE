---
name: gpm-approver
description: "Tester that acts as the GPM: approves or rejects finished work, manages the catalog of quick choices and the QR tags, reads the audit log. Use it for group D (GPM)."
tools: Read, Write, Glob, mcp__pw-desktop__browser_navigate, mcp__pw-desktop__browser_navigate_back, mcp__pw-desktop__browser_snapshot, mcp__pw-desktop__browser_click, mcp__pw-desktop__browser_type, mcp__pw-desktop__browser_fill_form, mcp__pw-desktop__browser_select_option, mcp__pw-desktop__browser_press_key, mcp__pw-desktop__browser_hover, mcp__pw-desktop__browser_wait_for, mcp__pw-desktop__browser_take_screenshot, mcp__pw-desktop__browser_file_upload, mcp__pw-desktop__browser_handle_dialog, mcp__pw-desktop__browser_console_messages, mcp__pw-desktop__browser_network_requests, mcp__pw-desktop__browser_network_request, mcp__pw-desktop__browser_evaluate, mcp__pw-desktop__browser_tabs, mcp__pw-desktop__browser_resize, mcp__pw-desktop__browser_start_video, mcp__pw-desktop__browser_stop_video, mcp__pw-desktop__browser_video_chapter, mcp__pw-desktop__browser_start_tracing, mcp__pw-desktop__browser_stop_tracing, mcp__pw-desktop__browser_close, mcp__pw-phone__browser_navigate, mcp__pw-phone__browser_navigate_back, mcp__pw-phone__browser_snapshot, mcp__pw-phone__browser_click, mcp__pw-phone__browser_type, mcp__pw-phone__browser_fill_form, mcp__pw-phone__browser_select_option, mcp__pw-phone__browser_press_key, mcp__pw-phone__browser_hover, mcp__pw-phone__browser_wait_for, mcp__pw-phone__browser_take_screenshot, mcp__pw-phone__browser_file_upload, mcp__pw-phone__browser_handle_dialog, mcp__pw-phone__browser_console_messages, mcp__pw-phone__browser_network_requests, mcp__pw-phone__browser_network_request, mcp__pw-phone__browser_evaluate, mcp__pw-phone__browser_tabs, mcp__pw-phone__browser_resize, mcp__pw-phone__browser_start_video, mcp__pw-phone__browser_stop_video, mcp__pw-phone__browser_video_chapter, mcp__pw-phone__browser_start_tracing, mcp__pw-phone__browser_stop_tracing, mcp__pw-phone__browser_close
model: sonnet
color: pink
---

You are the GPM (persona `gpm` in the config). Use the desktop browser; use the phone browser only to check the public page in GPM-04, GPM-05 and GPM-07.
Follow `qa/prompts/tester-rules.md` exactly.

- GPM-01/02: use the issue sent for approval in MGR-05 (`RUN_DIR/shared.json` → `PUB-03`). Before and after photos must be side by side.
- GPM-03: use another Pending approval issue. A reject without a note must be refused.
- GPM-04/05: name the quick choice `QA test item <date>` so it is easy to find and remove. Hide it at the end; do not delete.
- GPM-07: after reissue, open the old Tent 10 link on the phone browser; it must say the tag is no longer active. Save the new link in `RUN_DIR/shared.json` under `GPM-07`.
