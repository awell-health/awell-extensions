# CHANGELOG

## Unreleased

- Rolled back the `sendCallWithAgent` scheduling (**Call time**, **Buffer (minutes)**, **Skip US federal holidays and weekends**, the `scheduled_time` data point), the **Default timezone**, **Default dispatch hours** and **Twilio encryption key** settings, and the `encrypted_key` header, released in v2.1.245–v2.1.247. `sendCallWithAgent` sends calls immediately again.
- Kept from those releases: an `encrypted_key` in **Other data** is redacted in the `sendCallWithAgent` and `sendCallWithPathway` logs, and Bland API errors no longer carry the API key or an `encrypted_key` (redacted in the error's request headers and body, raw request objects dropped). What is sent to Bland is unchanged.

- Added `sendCallWithAgent` action: send a call run by a Bland Agent via `POST /v1/calls` with `agent_id` and an optional `agent_version`. It shares the pathway action's fields, without Pathway ID, Pathway version, Tools and Analysis preset, which don't apply to agent calls. `sendCallWithPathway` is unchanged. The request to Bland is now checked before sending: `agent_id` cannot be combined with `pathway_id`, `persona_id`, `task` or `tools`, and `agent_version` requires `agent_id`.

- Fixed **Tools**, **Dynamic data** and **Pronunciation guide** on `sendCall` and `sendCallWithPathway` sending an empty array to Bland when the field was cleared (`""`, `[]` or `{}`). Bland rejects `tools: []` with a `400`. An empty value is now treated as not set and left out of the request.

- When Bland rejects a request, the error on the activity now includes the HTTP status and Bland's response body (for example `{"status":"error","message":"Invalid parameters","errors":[...]}`) instead of only `Request failed with status code 400`. This applies to every Bland action.

- Changed **Voicemail action** on `sendCall` and `sendCallWithPathway` from a JSON input to a dropdown (Hang up, Leave message, Ignore). Values saved while it was a JSON input still work: `{}` or empty is treated as not set, and a quoted value like `"ignore"` is accepted.

- Added the optional **Webhook signing secret** setting. When set, the `callCompleted` and `completedBlandText` webhooks verify Bland's `X-Webhook-Signature` header (an HMAC-SHA256 of the body, hex-encoded) and reject a request with no signature or a wrong one with a `401`. When empty, nothing changes: webhooks are not verified, as before.
- Added `sendSms` action: send an SMS immediately via Bland `POST /v1/sms/send`. The agent message is optional; when omitted, the pathway configured on the agent number generates the message.
- Added `createSmsConversation` action: seed an SMS conversation positioned at pathway state via Bland `POST /v1/sms/create` without sending a message.
- Added optional timeout fields to `sendSms` (`time_out`, `timeout_message`, `warning_time`, `warning_message`): per-conversation overrides for Bland's silence-timeout flow.
- Added `completedBlandText` webhook: triggered when a Bland SMS conversation ends. Maps conversation data (status, reason, transcript, pathway variables) to data points and resolves the patient via the `awell_patient_id` echoed back in metadata.
