# CHANGELOG

## Unreleased

- Fixed `sendCallWithPathway` changing its request in v2.1.245: an `encrypted_key` in **Other data** was moved into the `encrypted_key` header and removed from the body, even with the **Twilio encryption key** setting empty. **Other data** is again sent in the body unchanged, and the header is sent only when the setting is set.
- `sendCallWithAgent` now schedules every call. The required **Call time** field (24-hour `HH:MM`) and optional **Buffer (minutes)** field (5 to 1440, default 10) set when the call goes out: today if the action runs before the call time minus the buffer, otherwise the next day. The optional **Skip US federal holidays and weekends** field (on by default) keeps calls off weekends, observed US federal holidays and Christmas Eve. The scheduled time is sent to Bland as `start_time` and returned in the new `scheduled_time` data point.
- Added the optional **Default timezone** and **Default dispatch hours** settings, used by `sendCallWithAgent` when neither its own **Timezone** or **Dispatch hours** field nor **Other data** sets one. Without any of them, no timezone is sent, so Bland chooses it, the call time is read in `America/Los_Angeles`, and a warning is logged. IANA names that ICU stores under an older name (e.g. `America/Indiana/Indianapolis`, `Asia/Kolkata`, `Etc/UTC`) are accepted and sent in ICU's form.
- Added the optional, hidden **Twilio encryption key** setting. `sendCallWithAgent` and `sendCallWithPathway` send it to Bland as the `encrypted_key` request header.
  - `sendCallWithAgent` sends the key only as the header. An `encrypted_key` in **Other data** is used when the setting is empty, and is never sent in the body.
  - `sendCallWithPathway` sends the header only when the setting is set. **Other data** is sent in the request body unchanged, as before, including any `encrypted_key` in it; handling that is a follow-up once the header is proven out.
  - In every case the key is redacted in the action's logs. Previously it appeared there.
- Bland API errors no longer carry the API key or the Twilio encryption key: the `Authorization` and `encrypted_key` headers and any `encrypted_key` in the request body are redacted in the error's request config, and the raw request objects are dropped before the error is logged.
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
