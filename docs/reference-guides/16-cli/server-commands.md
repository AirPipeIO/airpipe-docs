---
sidebar_position: 2
slug: /configuration/server
displayed_sidebar: referenceSidebar
---

# Command: server

The `airpipe-agent server` command specifies the mode in which the `airpipe-agent` will run in.
The command has a variety of options the agent can run with.

use: `airpipe-agent server`

```console
Air Pipe Engine: Server Mode

Usage: airpipe server [OPTIONS]

Options:
      --api-key <api-key>
          Platform API key. Other users can read a key passed here with ps while the engine starts: prefer `airpipe login`, AIRPIPE_API_KEY or --api-key-file [env: AIRPIPE_API_KEY]
      --api-key-file <api-key-file>
          Read the platform API key from this file, which holds only the key (keep it mode 600) [env: AIRPIPE_API_KEY_FILE=]
      --dotenv <dotenv>
          Specific dotenv file [env: AIRPIPE_DOTENV=]
      --config <config>
          Specific config file [env: AIRPIPE_CONFIG=]
      --config-dir <config-dir>
          Serve config files from target directory [env: AIRPIPE_CONFIG_DIR=]
      --config-ids <config-ids>
          Serve hosted configs - use * for all, otherwise supply an array of comma delimited uuids [env: AIRPIPE_CONFIG_IDS=]
      --otel-endpoint <otel-endpoint>
          Open Telemetry endpoint [env: AIRPIPE_OTEL_ENDPOINT=]
      --log-level <log-level>
          Log Levels: info, debug, warning, error, trace, critical [env: AIRPIPE_LOG_LVL=] [default: info]
      --address <address>
          HTTP bind address [default: 0.0.0.0]
      --port <port>
          HTTP Port [default: 4111]
      --udp-port <udp-port>
          UDP Port [default: 4119]
      --staging <staging>
          Cosmetic identifier, for eg. helps to understand billing by environment [env: STAGING=] [default: false] [possible values: true, false]
      --docs-title <docs-title>
          Title shown in auto-generated API documentation [env: AIRPIPE_DOCS_TITLE=]
      --docs-description <docs-description>
          Description shown in auto-generated API documentation [env: AIRPIPE_DOCS_DESCRIPTION=]
      --metrics-address <metrics-address>
          Prometheus /metrics bind (self-hosted): host:port, or 'off' to disable. 'off' also drops per-request instrumentation. Default is loopback so metrics are not exposed on the public API bind; set 0.0.0.0:<port> only behind a firewall. [env: AIRPIPE__METRICS_BIND=] [default: 127.0.0.1:9090]
  -h, --help
          Print help
```

The `server` command needs an API key (see [API key](#api-key) below) and one of the `config` flags to start the agent.

## Usage

Usage: `airpipe-agent server --config-dir my/airpipe-configs/`

```console
{"timestamp":"2026-12-12T02:15:30.689394Z","level":"INFO","target":"airpipe_agent::arguments","fields":{"message":"starting up","version":"3.30.1","git_version":"v3.30.1","host":"my-server","target":"x86_64-unknown-linux-gnu","configs_local":1}}
```

`host` is the name of the machine the engine runs on and `target` is the platform the binary was built for.

### API key

The engine takes its API key from the first of these that gives one:

1. `--api-key <key>` on the command line.
2. `AIRPIPE_API_KEY`, set in the environment, in a `.env` file in the directory the engine starts in, or in the file named by `--dotenv`.
3. `--api-key-file <path>` or `AIRPIPE_API_KEY_FILE=<path>`: a file that holds only the key.
4. A systemd credential named `airpipe_api_key` (`LoadCredential=airpipe_api_key:/etc/airpipe/api-key` in the unit).
5. The key that `airpipe login` stored.

On your own machine, sign in once with `airpipe login` and start the engine with no key flag. For a service, a container or automation, use a key file or `AIRPIPE_API_KEY`. The service installer on [Linux](/docs/install/linux) and [Mac](/docs/install/mac) sets up a key file for you.

```sh
# your own machine: sign in once, then start without a key
airpipe login
airpipe server --config-dir my/airpipe-configs/

# a service or automation: a file holding only the key, readable only by the engine's user
chmod 600 /etc/airpipe/api-key
AIRPIPE_API_KEY_FILE=/etc/airpipe/api-key airpipe server --config-dir my/airpipe-configs/
```

Avoid `--api-key`. A key on the command line can be read by other users on the machine through `ps`, and stays in your shell history. The engine still accepts it. From 3.29.1 it logs a warning and blanks the key in `ps` as soon as it has read it, which still leaves the key visible for the first moments and in your history.

A key file holds the key alone, and a trailing newline is fine. The engine warns when every user on the machine can read the file (keep it `chmod 600`), except under `/run/secrets`, where container runtimes mount secrets. A key file that cannot be read, is empty, or holds anything besides the key (such as an `AIRPIPE_API_KEY=...` line) stops the engine with an error saying which.

From 3.29.1 the engine removes `AIRPIPE_API_KEY` from its environment once it has read the key, so `command:` actions and `a|env::AIRPIPE_API_KEY|` in a config do not see it.

`airpipe login`, and `AIRPIPE_API_KEY` in the environment, in `./.env` or in a `--dotenv` file, work on every engine version. `--api-key-file`, `AIRPIPE_API_KEY_FILE` and the systemd credential need Air Pipe 3.29.1 or later.

### Config Options

- `--config` Specific config file to be run `--config /path/to/file/config.yml`
- `--config-dir` Serve all airpipe configurations from the specificed directory `--config-dir /airpipe/configs`
- `--config-ids` Serve hosted configs with \* for all or supply an array of comma delimited uuids `--config-ids [123,124,123]`

### Environment Variables

Air Pipe offers a `--dotenv` flag to specify any environment specific variables that Air Pipe configurations require.

### Log Levels

The airpipe agent supports standard log levels and defaults to info when run without the `--log-level` flag. Log Levels are structured and ouput in JSON.

- `--log-level info`: logs out conicse messages as the airpipe-agent is being started/used
- `--log-level debug`: logs out detailed information for troubleshooting
- `--log-level warning`: log level which indicates unexpected behaviour that does not crash/exit out of the agent
- `--log-level error`: logs out system components that are inoperable/interfering with the agent functionality
- `--log-level trace`: most verbose option for full visibility
- `--log-level critical`: signifies critical issues that need to be resolved

### Network

By default `airpipe-agent` will run on the default address, using the `--address` flag you can specify what endpoint you want airpipe to run on.

By default `airpipe-agent` will run on port `4111` specific the `--port` flag to run on a different port

### Browser origins (WebSocket, MQTT over WebSocket and MCP)

Browsers send an `Origin` header when a web page opens a WebSocket or calls an API on another site.
The engine checks it on `/ws/...`, `/mqtt` and `/mcp`, so a page on some other website cannot use a
visitor's browser to reach an engine on their machine or their network. The MCP transport spec
requires this check.

By default:

- Requests without an `Origin` header (scripts, SDKs, MCP desktop clients, other servers) are allowed.
- A page served from this machine or the local network may reach any engine. That covers
  `localhost`, `*.localhost`, loopback, private and link-local addresses, single-label names such as
  `intranet`, and names under `.local`, `.internal`, `.home.arpa` and `.lan`.
- A page on a public site may reach the engine through a public name, such as
  `wss://api.example.com/ws/...` behind your proxy. This is how browser apps normally connect.
- A page on a public site may not reach the engine through a local address or name
  (`ws://127.0.0.1:<port>`, `ws://localhost:<port>`, `ws://10.0.0.5:<port>`). A page that points
  its own domain at your machine (DNS rebinding) is refused as well, and so is `Origin: null`, which
  sandboxed frames and pages opened from `file://` in Chrome send.

A refused request gets `403` with a JSON body that says why and which setting would allow it.

Two settings change this:

- `AIRPIPE__ALLOWED_ORIGINS`: the sites that may connect, comma-separated, for example
  `https://app.example.com,https://*.example.com,http://localhost:*`. Once it is set, only those
  sites and the engine's own origin are allowed. `*` allows any site, and `null` allows
  `Origin: null`. A `*.` host matches subdomains, not the bare domain; a `:*` port matches any port,
  and no port means the scheme's default.
- `AIRPIPE__ALLOWED_HOSTS`: the host names browsers may use to reach the engine, comma-separated,
  for example `api.example.com,*.internal.example.com`. Set it when the engine runs in a container
  or behind a proxy on a developer machine, where it cannot tell a rebound name from your own.

The engine does not start if an entry cannot be read, and the error names the entry. On Air Pipe
Cloud the engine is always reached through a public name, so browser apps on any site connect as
before. *(Added in engine 3.30.1.)*

### Client IP behind a proxy

`a|ip::client|` and `network` rules with `source: client` use the caller's IP address. With no
proxy list set, that is the leftmost `X-Forwarded-For` entry, then `X-Real-IP`, then the address
that connected. A client writes its own `X-Forwarded-For`, so when the engine runs behind a load
balancer, a reverse proxy or a CDN, tell it which proxies to believe:

```bash
AIRPIPE__TRUSTED_PROXIES="10.0.0.0/8,192.168.1.10" airpipe server --config-dir ./configs
```

The value is a comma-separated list of IP addresses and CIDR ranges, IPv4 or IPv6. The engine
starts from the address that connected and walks `X-Forwarded-For` from the right, skipping every
hop in the list. The first address that is not one of your proxies is the client:

| Connected from | `X-Forwarded-For` | List | Client |
|---|---|---|---|
| `10.0.0.2` | `203.0.113.66, 198.51.100.7` | `10.0.0.0/8` | `198.51.100.7` |
| `10.0.0.2` | `198.51.100.7, 10.0.0.9` | `10.0.0.0/8` | `198.51.100.7` |
| `10.0.0.2` | none | `10.0.0.0/8` | `10.0.0.2` |
| `198.51.100.7` | `203.0.113.66` | `10.0.0.0/8` | `198.51.100.7` |

A client can add entries to the left of the chain but not past your proxies, so the address it
writes is never taken. List every proxy between the internet and the engine: behind Cloudflare,
add [Cloudflare's IP ranges](https://www.cloudflare.com/ips/) as well as your own proxy.

The engine does not start if an entry is not an IP address or a CIDR range, and the error names the
entry. A config's own `network.trusted_proxies` still applies to its `network` rules.
*(Added in engine 3.32.0.)*

### Stopping the engine {#stopping}

On SIGTERM or SIGINT (Ctrl+C; on Windows also Ctrl+Break and closing the console) the engine
drains, then exits with code 0:

1. `/readyz` answers 503, and it takes no new WebSocket or MQTT client and starts no new
   scheduled run.
2. It tells each WebSocket and MQTT client to reconnect (see
   [realtime restarts](/docs/features/realtime#restarts)), at up to 500 clients a second, or faster
   when that would take more than a quarter of the grace. Meanwhile it goes on serving HTTP
   requests, and in a cluster the other nodes go on delivering to each client until it is told.
3. In a cluster, once its last client has gone, it tells the other nodes it is leaving (one round
   trip to all of them at once, 2 seconds at most).
4. It takes no new HTTP connections, and finishes the HTTP requests and scheduled runs in flight.
5. It ships its last request counts and exits.

`AIRPIPE__SHUTDOWN_GRACE_SECS` (0 to 3600, default 8) is the longest the drain may take; work
still in flight then is cut off, and the log says what was left. Keep it a few seconds under the
time your platform waits before it kills the process, so the last counts are always shipped:

| Platform | Waits before killing | Set `AIRPIPE__SHUTDOWN_GRACE_SECS` to |
|---|---|---|
| `docker stop` | 10 s (`--time` / `stop_grace_period`) | 8 (the default) or `stop_grace_period` less 5 |
| Kubernetes | `terminationGracePeriodSeconds` (30 s unless set) | that less 5 (the Helm chart and manifests do this) |
| systemd | `TimeoutStopSec` (30 s in the unit the installer writes, 90 s in a unit without it) | as long as your longest request or job, under that |

A second signal stops the engine at once (exit code 1). *(Added in engine 3.31.0.)*

### Prometheus metrics bind

The Prometheus `/metrics` endpoint is served on its **own** listener, separate from the API bind above, so it is not exposed alongside your public API. `--metrics-address` (env `AIRPIPE__METRICS_BIND`) controls it, default **`127.0.0.1:9090`** (loopback):

- `--metrics-address 127.0.0.1:9090`: loopback (default); scrape locally or via a sidecar.
- `--metrics-address 0.0.0.0:9090`: all interfaces; **firewall the port** (metrics are unauthenticated by Prometheus convention).
- `--metrics-address off`: disable the endpoint entirely (also drops the per-request instrumentation overhead).

Scrape it at `http://<metrics-bind>/metrics` (default `http://127.0.0.1:9090/metrics`). Available in self-hosted modes only. *(Added in engine 1.7.2; earlier versions served `/metrics` on the API port.)*

### OpenTelemetry

Air Pipe ships traces to any OpenTelemetry collector over OTLP HTTP. Set `--otel-endpoint` (env `AIRPIPE_OTEL_ENDPOINT`) to the collector's traces URL, including the `/v1/traces` path: the engine posts to the URL exactly as given.

```console
airpipe server --config-dir my/airpipe-configs/ --otel-endpoint http://localhost:4318/v1/traces
```

Requires engine 3.11.2 or later. Headers, sampling and what each span carries are in [OpenTelemetry tracing](/docs/otel-tracing).
