# CHANGELOG

## Unreleased

- `sendCallWithAgent` now schedules every call. The required **Call time** field (24-hour `HH:MM`) and optional **Buffer (minutes)** field (5 to 1440, default 10) set when the call goes out: today if the action runs before the call time minus the buffer on a workday, otherwise the next workday (weekends, observed US federal holidays and Christmas Eve excluded). The scheduled time is sent to Bland as `start_time` and returned in the new `scheduled_time` data point.
- `sendCallWithAgent` no longer has **Complete extension activity async**: the activity always completes once Bland has queued the call, so `call_id` and `scheduled_time` are always recorded. The **Webhook** field is now sent to Bland as entered.
- Added the optional **Default timezone** and **Default dispatch hours** settings, used by `sendCallWithAgent` when neither its own **Timezone** or **Dispatch hours** field nor **Other data** sets one. Without any of them, the timezone is `America/Los_Angeles`, Bland's default. IANA names that ICU stores under an older name (e.g. `America/Indiana/Indianapolis`, `Asia/Kolkata`, `Etc/UTC`) are accepted and sent in ICU's form.
- Added the optional, hidden **Twilio encryption key** setting. `sendCallWithAgent` and `sendCallWithPathway` send it to Bland only as the `encrypted_key` request header. An `encrypted_key` put in **Other data** (the old way) is still honoured, with the setting taking precedence, but it is now moved to the header, removed from the request body and redacted in logs. Previously it was sent in the body and appeared in the action's logs.
- Bland API errors no longer carry the API key or the Twilio encryption key: the `Authorization` and `encrypted_key` headers are redacted in the error's request config, and the raw request objects are dropped before the error is logged.
- `sendCallWithAgent` no longer offers automated retries, because a retry after Bland accepted the call places a second call.

- Added `sendCallWithAgent` action: send a call run by a Bland Agent via `POST /v1/calls` with `agent_id` and an optional `agent_version`. It shares the pathway action's fields, without Pathway ID, Pathway version, Tools and Analysis preset, which don't apply to agent calls. `sendCallWithPathway` is unchanged. The request to Bland is now checked before sending: `agent_id` cannot be combined with `pathway_id`, `persona_id`, `task` or `tools`, and `agent_version` requires `agent_id`.

- Fixed **Tools**, **Dynamic data** and **Pronunciation guide** on `sendCall` and `sendCallWithPathway` sending an empty array to Bland when the field was cleared (`""`, `[]` or `{}`). Bland rejects `tools: []` with a `400`. An empty value is now treated as not set and left out of the request.

- When Bland rejects a request, the error on the activity now includes the HTTP status and Bland's response body (for example `{"status":"error","message":"Invalid parameters","errors":[...]}`) instead of only `Request failed with status code 400`. This applies to every Bland action.

- Changed **Voicemail action** on `sendCall` and `sendCallWithPathway` from a JSON input to a dropdown (Hang up, Leave message, Ignore). Values saved while it was a JSON input still work: `{}` or empty is treated as not set, and a quoted value like `"ignore"` is accepted.

- Added the optional **Webhook signing secret** setting. When set, the `callCompleted` and `completedBlandText` webhooks verify Bland's `X-Webhook-Signature` header (an HMAC-SHA256 of the body, hex-encoded) and reject a request with no signature or a wrong one with a `401`. When empty, nothing changes: webhooks are not verified, as before.
- Added `sendSms` action: send an SMS immediately via Bland `POST /v1/sms/send`. The agent message is optional; when omitted, the pathway configured on the agent number generates the message.
- Added `createSmsConversation` action: seed an SMS conversation positioned at pathway state via Bland `POST /v1/sms/create` without sending a message.
- Added optional timeout fields to `sendSms` (`time_out`, `timeout_message`, `warning_time`, `warning_message`): per-conversation overrides for Bland's silence-timeout flow.
- Added `completedBlandText` webhook: triggered when a Bland SMS conversation ends. Maps conversation data (status, reason, transcript, pathway variables) to data points and resolves the patient via the `awell_patient_id` echoed back in metadata.
