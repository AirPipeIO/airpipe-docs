Asserts validate data. Add an `assert:` block with a list of `tests` to an action
(to gate it) or to an interface (to check the final result). Each test resolves a
value, with `value` (a JSON path), `jq`, `pointer`, or an `action` reference,
then checks it with one or more conditions.

```yml
actions:
  - name: CheckBody
    input: a|body|
    assert:
      http_code_on_error: 400
      tests:
        - value: email
          is_not_null: true
          is_not_empty: true
        - value: age
          data_type: Number # a body or query value can arrive as text
          is_greater_than_or_equal_to: 18
```

The condition vocabulary is large: equality and ordering, string/pattern
(`contains`, `like`, `regex`, …), type and emptiness, and specialized validators
(`is_valid_jwt`, `is_valid_hmac`, `verify_bcrypt`, `verify_signature`,
`verify_schema`, `semver_matches`, …). The `filter` transform reuses the same
`Test` vocabulary. Every field of `Assert` and `Test` follows.

## When the step itself fails

An action's own `assert` judges the data the action produced. If the action itself failed,
it produced nothing to judge: the tests do not run, and the action answers with what failed.

| What failed | Status | `error` |
|---|---|---|
| The database could not be reached: refused, timed out, pool exhausted, restarting or failing over | `503` | `database unavailable` |
| The database rejected the query: a syntax error, a missing table or column (in MongoDB, an unknown pipeline stage or command), a permission or login failure | `500` | `the database rejected the query` |
| An upstream (`http:`) was unreachable | `503` | `upstream unreachable` |
| An upstream timed out | `503` | `upstream timed out` |

This holds for Postgres, MySQL, SQL Server, SQLite and MongoDB (MongoDB from 3.22.1). The driver's own message is kept in `errors`. Upstream failures answer `503` rather than `502` /
`504` so the body reaches the caller: proxies and CDNs commonly replace the body of a `502` or
`504` with their own error page. A failure caused by the request's data (a
duplicate key, a value a column rejects) is still judged by the tests, so a check that
answers `409` for a duplicate keeps doing so.

```yml
  orders/get:
    output: http
    method: POST
    actions:
      - name: GetOrder
        database: main
        query: SELECT id, status FROM orders WHERE id = $1
        params: [a|body::id|]
        assert:
          http_code_on_error: 404
          error_message: Order not found
          tests:
            - value: count()
              is_equal_to: 1
```

With order `1` in the table, `{"id": 1}` answers `200` and `{"id": 99}` answers `404`
`Order not found`. With the database down, both answer `503` `database unavailable`.
Before 3.19.0 that was a `404` as well, telling the caller the order did not exist; on a token
lookup it was a `401`, signing the caller out.

## Checking a key {#checking-a-key}

To compare what the caller sent with a key that only you know, read the value with `pointer:` and
set `hide_errors: true` on the action:

```yml
  reports/run:
    output: http
    method: POST
    actions:
      - name: CheckKey
        input: a|headers|
        hide_data_on_success: true
        hide_errors: true
        assert:
          http_code_on_error: 401
          tests:
            - pointer: /x-api-key
              is_equal_to: a|ap_var::REPORTS_KEY|
      - name: Run
        run_when_succeeded: [CheckKey]
        json_output: '{"started": true}'
```

A wrong key and a missing one both answer `401`, and the right one answers `200`. A failed test
normally puts a message into `errors` that names what it expected; `hide_errors: true` on the
action leaves out `errors` and the assert's `error_message`. With `pointer:` the check is not part
of the request schema either, which the docs page and MCP tools show to their readers. Do the same
wherever a check on `a|headers|`, `a|body|` or `a|params|` compares with a variable or a secret.

## Missing fields

A check that cannot read its field fails: there is nothing there to match. With no
`authorization` header, this answers `401` `Sign in first`:

```yml
  me:
    output: http
    method: GET
    actions:
      - name: CheckAuth
        input: a|headers|
        hide_data_on_error: true # don't send the request's headers back
        assert:
          http_code_on_error: 401
          error_message: Sign in first
          tests:
            - value: authorization
              starts_with: "Bearer "
```

The negated checks (`not_contains`, `not_starts_with`, `not_regex`, …) pass a missing field,
because it really does not contain the text; so does `is_not_equal_to`. Before 3.20.0 the text
checks (`starts_with`, `contains`, `regex`, `like`, …) passed a missing field too, and this
guard let the request through.

A field that may be left out says so with `is_not_null: false`. When it is missing, the test's
other checks are not run; when it is present, they are:

```yml
  files/rename:
    output: http
    method: POST
    actions:
      - name: CheckBody
        input: a|body|
        assert:
          http_code_on_error: 400
          tests:
            - value: filename
              is_not_null: false
              ends_with: [".yml", ".yaml"]
```

`{}` and `{"filename": "app.yml"}` answer `200`; `{"filename": "app.exe"}` answers `400`.

## Values of another action {#another-action}

To check a value that an earlier action came to, name it with `custom_value`, and wait for that
action with `depends_on` (or `run_when_succeeded`). Until it has finished, the value is null.

```yml
depends_on: [FetchUser]   # on the action, so that FetchUser has finished
assert:
  tests:
    - custom_value: a|FetchUser::email|
      is_not_null: true
```

## Text checks take text

`starts_with`, `ends_with` and their `not_` forms compare text, and so do `contains` and
`not_contains` against a string or a number. Write a number operand in quotes: YAML reads an
unquoted `3.10` as the number `3.1`, which would match `"3.15"`. Rather than guess, the
engine refuses an unquoted number: validation rejects it, and at run time the test fails with
`starts_with: 2026 is a number, and starts_with compares text`, and says what to do: write it in quotes (`"2026"`), or add `->to_string` to the marker it comes from.
An operand taken from a marker (`starts_with: a|body::prefix|`) is checked once it resolves:
a number from the data needs `->to_string`, and a marker that resolves to nothing fails the
check.

```yml
- value: version
  starts_with: "3.10"
```

Against an array, `contains` checks membership and a number is a fair operand: `contains: 5`
passes for `[1, 5]`. To check a number against a set of numbers, use `is_in`.

## Expressions {#expressions}

An `expression` test evaluates a condition such as `a|body::age| >= 18`. Each marker in it goes
into the expression as one value: a number as JSON writes it, such as `18` or `-2.5`, stays a
number (also when it arrives as text), `true` and `false` become booleans, and anything else
becomes a string. Text compares without quotes around the marker:

```yml
- expression: 'a|body::plan| == "pro"'
```

A marker inside the expression's own quotes, as in `"a|body::name|" == "Ada"`, stays inside them,
its quotes and backslashes escaped. Either way, a value cannot change the expression's syntax.
A [`run_on_assertion`](/docs/configuration/interfaces/actions/workflow-control) expression and the
expressions of a `math` transform, with their `target.` fields, work the same way. Variables
(`a|var::...|`, `a|ap_var::...|`) are filled in when the config loads and become part of the
expression's text, so put quotes around one that holds text.

An expression may have up to 1,000 brackets and operators and 4,096 characters outside its strings
and comments. While it is evaluated, it may build up to 64 MiB of strings and lists, and put up to
256 lists inside a list. Past any of these, it fails like an expression that does not evaluate: the
assert answers its `http_code_on_error`, a `run_on_assertion` gate skips its action, and a `math`
transform fails with an error that names the key.

## Password hashes {#verify-bcrypt}

`verify_bcrypt` checks a value against a bcrypt hash off the threads that serve requests, so other
requests are not held up while it works. A hash whose cost is above 15 fails the test without being
checked: each step of cost doubles the time, and 15 already takes about a second of CPU. The usual
cost is 12, which the `bcrypt` transform uses when `cost` is not set.
