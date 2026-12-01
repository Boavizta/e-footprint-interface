# Seed: a file with `"simplified_inputs": null` cannot be opened as a copy

**Status:** to diagnose. **Recorded:** 2026-12-01, while planning `bug-fixes-2026-10`. No user reported it, and the
application writes no such file.

## What was seen

A model file whose `interface_config` holds `"simplified_inputs": null` was opened through the real views, with the
Django client:

| How it is opened | Answer |
|---|---|
| On its own | opens |
| Added beside a model with the same system id | 500, with the error modal; the page still opens |
| In a comparison file, with a first model that has the same system id | 500; the page still opens |

## Likely cause

The last two give the model a new system id, so they copy its settings. `copy_interface_config_for_system`
(`model_builder/adapters/repositories/workspace_base.py`) runs `copied.get("simplified_inputs", {}).get("fields", {})`.
The key is there with the value `None`, so the default is not used: `AttributeError: 'NoneType' object has no attribute
'get'`, confirmed by calling the function. A file opened on its own is not copied, and `normalize_interface_config`
reads `None` as empty.

## A possible fix

Have the copy call `normalize_interface_config` first. In a scratch copy, all three ways then opened the file.

## Also seen

`"simplified_inputs": []` and `{"fields": null}` fail in all three ways, with or without that fix. Opened on its own,
such a file leaves `GET /model_builder/` answering 500. To decide: whether these belong to the same bug.
