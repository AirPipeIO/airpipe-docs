---
sidebar_position: 4
slug: /configuration/airpipe-validate
displayed_sidebar: referenceSidebar
---

# Command: validate

Checks configs offline, with no API key and no network, so you can catch a broken config in CI or
a pre-commit hook before it reaches an engine. Available from engine 3.31.0.

`airpipe validate` runs the same check the platform runs when you save a config in the app or
through the `validate_config` MCP tool, so all three give the same answer:

- the typed parse the engine does at start, with every schema error reported at once;
- references that can never resolve (an action or input that does not exist);
- reserved routes and the rules for `mcp_servers`;
- across the configs of one folder, two HTTP interfaces claiming the same method and route.

It does not resolve values (`a|env::…|`, `a|ap_var::…|`, secrets), run actions or contact
anything, so it needs nothing but the files.

```console
airpipe validate [PATHS]... [--format text|json] [--strict] [--platform]
```

| argument | default | |
|---|---|---|
| `PATHS` | the current folder | config files or folders |
| `--format` | `text` | `json` for a machine-readable report |
| `--strict` | off | fail on warnings too |
| `--platform` | off | check a pack or configs deployed to the platform (see [Modules](#modules)) |

A folder is read the way `airpipe server --config-dir` reads it: every `.yml` and `.yaml` file
below it, except hidden files and the `modules/` folder.

| exit status | meaning |
|---|---|
| `0` | every file is valid (warnings allowed, unless `--strict`) |
| `1` | at least one file is invalid, or two configs claim one route |
| `2` | nothing to check: a path that does not exist, a folder with no configs, or a file that is not YAML |

## Example

Two configs, one with a misspelt field (`imput` for `input`):

```console
$ airpipe validate configs
FAIL  configs/orders-v2.yml
      error: Additional properties are not allowed ('imput' was unexpected) (at: /interfaces/ListOrders/actions/0)
ok    configs/orders.yml

2 configs: 1 valid, 1 invalid
```

With the field fixed, both configs are valid on their own, but both answer `GET /orders`:

```console
$ airpipe validate configs
ok    configs/orders-v2.yml
ok    configs/orders.yml
FAIL  GET /orders is claimed by more than one config: configs/orders-v2.yml (interface ListOrders), configs/orders.yml (interface ListOrders). A route is served by one config; give each its own route.

2 configs: 2 valid, 0 invalid, 1 route collision
```

Give the second one `route: v2/orders` and the folder passes with exit status `0`.

`--format json` reports the same verdict as one object:

```json
{
  "valid": true,
  "files": [
    { "path": "configs/orders-v2.yml", "kind": "config", "module_type": null,
      "valid": true, "errors": [], "warnings": [] },
    { "path": "configs/orders.yml", "kind": "config", "module_type": null,
      "valid": true, "errors": [], "warnings": [] }
  ],
  "collisions": []
}
```

## Modules

[Reusable modules](/docs/configuration/modules) are checked the way they will be used.

By default the verdict is a self-hosted engine's. Each `a|module::<handle>|` is filled in from the
folder's `modules/` before the check, as the engine does at start (a file argument uses the
nearest `modules/` above it). Each of these fails, because each one stops the engine from
starting:

- a handle with no file in `modules/`;
- a malformed `modules/` folder;
- a module file (`type:` plus `spec:`) sitting among the configs.

With `--platform` the verdict is the platform's, for a marketplace pack or configs you deploy to
your organization. Module files may sit beside the configs, as they do in a pack, and each is
checked against its type (`Database`, `Assert`, `Action`, `NetworkPolicy` or `Schedule`). A handle
the folder does not hold is taken to be one of your organization's modules: the config is checked
around it and you get a warning instead of a failure.

## In CI

GitHub Actions:

```yaml
name: validate configs
on: [push, pull_request]
jobs:
  validate:
    runs-on: ubuntu-latest
    steps:
      - uses: actions/checkout@v4
      - run: |
          curl -fsSL https://download.airpipe.io/install.sh | AIRPIPE_INSTALL_DIR="$HOME/bin" sh
          echo "$HOME/bin" >> "$GITHUB_PATH"
      - run: airpipe validate configs
```

No secret is needed: the job never talks to Air Pipe.

## As a pre-commit hook

Save as `.git/hooks/pre-commit` and make it executable (`chmod +x .git/hooks/pre-commit`):

```sh
#!/bin/sh
exec airpipe validate configs
```

A commit that would add an invalid config stops with the report above. Add `--strict` to stop on
warnings as well.
