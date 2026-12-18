# CM.com changelog

## Unreleased

- Fixed "Send SMS" failing with `Unable to retrieve URL (https://dash.readme.com/api/v1/api-registry/...)`. The extension built its HTTP client by downloading CM.com's API definition from ReadMe at runtime, and that entry was removed, so every send failed before reaching CM.com. The action now calls CM.com's messaging gateway directly. The request itself is unchanged, so sender names, long multipart messages and existing care flows all behave as before, and no settings need updating.
- When CM.com rejects a message, the activity error again shows CM.com's own code and description (for example `(101) No account found for the given authentication/credentials`) instead of a generic server error.
- Fixed activity errors reading `(undefined) undefined` when CM.com's response listed the affected recipients without a per-recipient code or description. Those responses now report CM.com's top-level error instead.
