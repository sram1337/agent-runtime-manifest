# Agent Runtime Manifest 0.1

Working draft 0.1.0

An agent declares the operations it needs. The host declares which operations are available to that agent in the current profile. A comparison produces an advisory result. It cannot grant permission, select a provider, install software or block execution.

## Two files

| Owner | File | Exactly two fields |
|---|---|---|
| Agent | [runtime.yaml](examples/loam/runtime.yaml) | `version: "0.1"` and `requires` |
| Environment | [capabilities.yaml](examples/host/capabilities.yaml) | `version: "0.1"` and `capabilities` |

Put `runtime.yaml` at the root of the unit being checked. For a skill, place it beside `SKILL.md`. The host supplies its own active `capabilities.yaml` or equivalent data. A file in the agent package cannot speak for the host.

The host chooses one agent unit and one environment per comparison. There is no recursive discovery, merging or inheritance. Check separately selected units independently.

## File format

Each file is one UTF-8 YAML 1.2 document, at most 65,536 bytes. The root is a mapping with unique string keys. Reject unknown fields. The version is the literal string `"0.1"`. The list is required, contains 0–256 distinct IDs and may be empty (`[]`).

The reference reader accepts YAML core scalars, block and flow collections, comments, quoted strings, an optional UTF-8 byte order mark and JSON-shaped documents. It rejects invalid encoding, duplicate keys, multiple documents, explicit tags, anchors and aliases. Merge keys are unsupported. Only the two fields and a flat list of strings are valid after parsing.

Each ID contains 2 or more dot-separated segments and at most 128 ASCII characters. Segments start with a lowercase letter. Lowercase letters and digits can be joined by single internal hyphens. The full string must match this expression.

```text
^[a-z][a-z0-9]*(?:-[a-z0-9]+)*(?:\.[a-z][a-z0-9]*(?:-[a-z0-9]+)*)+$
```

Unknown IDs use the same rules. An extension such as `org.example.card-lookup` matches only the identical ID. No wildcard, prefix, alias or case conversion applies.

## Five operations

| ID | The active agent can… |
|---|---|
| `web.search` | Submit a public web query and receive relevant results with source URLs. |
| `web.read` | Retrieve readable page content from a specified public HTTP or HTTPS URL and receive it in the agent’s context. |
| `shell.execute` | Run a command through a shell and receive the command result. |
| `filesystem.read` | Read the contents of a permitted file. |
| `filesystem.write` | Create or update a file in a permitted location. |

Declare an operation only if the current environment provides a working way to perform it under its policy. Normal per-call approval is compatible with availability. A missing dependency, unconfigured provider or disabled operation cannot count as available.

Operations are independent. Opening a URL for a person does not return page content. Search results alone do not provide arbitrary page retrieval. Shell access, network connectivity and a model name establish neither web capability. A host may use any implementation that delivers the stated operation.

## Comparison

Apply the first matching row. Absent means no file was supplied or the path does not exist. An empty, unreadable, malformed or unsupported file is invalid.

| Condition, in order | Status | Advisory |
|---|---|---|
| Agent file absent | `undeclared` | None |
| Agent file invalid | `invalid` | Identify `runtime.yaml` and the problem |
| Environment file absent | `unknown` | Explain that capabilities are unknown |
| Environment file invalid | `invalid` | Identify `capabilities.yaml` and the problem |
| Some required IDs are absent from the available list | `missing` | Name the missing IDs in agent declaration order |
| Otherwise | `ok` | None |

The result contains `status`, `missing` and `warnings`. Only `missing` status populates the missing-ID list. Return an empty list otherwise. Warnings are an empty list or one human-readable message. Wording may vary. A valid empty host list declares zero operations. A missing host file leaves availability unknown even if the agent lists no requirements.

A match records agreement between declarations. Each operation still follows normal authorization and can fail at execution time.
