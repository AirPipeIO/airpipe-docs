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
{"msg":"starting up","level":"INFO","ts":"2024-03-29T09:47:58.388111736Z","mode":"server","svc":"airpipe","configs_local":1,"git_version":"4214b8a"}
{"msg":"establishing db connections","level":"INFO","ts":"2024-03-29T09:47:58.64216329Z","mode":"server","svc":"airpipe"}
{"msg":"starting config poller","level":"INFO","ts":"2024-03-29T09:47:58.642454032Z","mode":"server","svc":"airpipe"}
```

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

Avoid `--api-key`. A key on the command line can be read by other users on the machine through `ps`, and stays in your shell history. The engine still accepts it. From 3.29.0 it logs a warning and blanks the key in `ps` as soon as it has read it, which still leaves the key visible for the first moments and in your history.

A key file holds the key alone, and a trailing newline is fine. The engine warns when every user on the machine can read the file (keep it `chmod 600`), except under `/run/secrets`, where container runtimes mount secrets. A key file that cannot be read, is empty, or holds anything besides the key (such as an `AIRPIPE_API_KEY=...` line) stops the engine with an error saying which.

From 3.29.0 the engine removes `AIRPIPE_API_KEY` from its environment once it has read the key, so `command:` actions and `a|env::AIRPIPE_API_KEY|` in a config do not see it.

`airpipe login`, and `AIRPIPE_API_KEY` in the environment, in `./.env` or in a `--dotenv` file, work on every engine version. `--api-key-file`, `AIRPIPE_API_KEY_FILE` and the systemd credential need Air Pipe 3.29.0 or later.

### Config Options

- `--config` Specific config file to be run `--config /path/to/file/config.yml`
- `--config-dir` Serve all airpipe configurations from the specificed directory `--config-dir /airpipe/configs`
- `--config-ids` Serve hosted configs with \* for all or supply an array of comma delimited uuids `--config-ids [123,124,123]`

### Environment Variables

Airpipe offers a `--dotenv` flag to specify any environment specific variables that AirPipe configurations require.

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

### Prometheus metrics bind

The Prometheus `/metrics` endpoint is served on its **own** listener — separate from the API bind above — so it is not exposed alongside your public API. `--metrics-address` (env `AIRPIPE__METRICS_BIND`) controls it, default **`127.0.0.1:9090`** (loopback):

- `--metrics-address 127.0.0.1:9090` — loopback (default); scrape locally or via a sidecar.
- `--metrics-address 0.0.0.0:9090` — all interfaces; **firewall the port** (metrics are unauthenticated by Prometheus convention).
- `--metrics-address off` — disable the endpoint entirely (also drops the per-request instrumentation overhead).

Scrape it at `http://<metrics-bind>/metrics` (default `http://127.0.0.1:9090/metrics`). Available in self-hosted modes only. *(Added in engine 1.7.2; earlier versions served `/metrics` on the API port.)*

### OpenTelemetry

Air Pipe ships traces to any OpenTelemetry collector over OTLP HTTP. Set `--otel-endpoint` (env `AIRPIPE_OTEL_ENDPOINT`) to the collector's traces URL, including the `/v1/traces` path: the engine posts to the URL exactly as given.

```console
airpipe server --config-dir my/airpipe-configs/ --otel-endpoint http://localhost:4318/v1/traces
```

Requires engine 3.11.2 or later. Headers, sampling and what each span carries are in [OpenTelemetry tracing](/docs/otel-tracing).
