# CHANGELOG

## Unreleased

- Added an optional **Agent ID** field to `sendCallWithPathway` (now titled "Send call with pathway or agent"). It sends Bland's `agent_id`, which runs a dashboard Agent's saved graph. **Pathway ID** is no longer required: set exactly one of Pathway ID or Agent ID, and the action errors before calling Bland if both or neither are set. **Pathway version** cannot be combined with an Agent ID. A new optional **Agent version** field sends Bland's `agent_version` (for example `production`, `staging`, `latest`, `1.2.0` or `branch:<name>`) and requires an Agent ID. **Tools** cannot be combined with an Agent ID, because Bland rejects call-level tools on agent calls; Bland also ignores the **Analysis preset** on agent calls. Existing activities that set a Pathway ID behave as before.

- Fixed **Tools**, **Dynamic data** and **Pronunciation guide** on `sendCall` and `sendCallWithPathway` sending an empty array to Bland when the field was cleared (`""`, `[]` or `{}`). Bland rejects `tools: []` with a `400`. An empty value is now treated as not set and left out of the request.

- When Bland rejects a request, the error on the activity now includes the HTTP status and Bland's response body (for example `{"status":"error","message":"Invalid parameters","errors":[...]}`) instead of only `Request failed with status code 400`. This applies to every Bland action.

- Changed **Voicemail action** on `sendCall` and `sendCallWithPathway` from a JSON input to a dropdown (Hang up, Leave message, Ignore). Values saved while it was a JSON input still work: `{}` or empty is treated as not set, and a quoted value like `"ignore"` is accepted.

- Added the optional **Webhook signing secret** setting. When set, the `callCompleted` and `completedBlandText` webhooks verify Bland's `X-Webhook-Signature` header (an HMAC-SHA256 of the body, hex-encoded) and reject a request with no signature or a wrong one with a `401`. When empty, nothing changes: webhooks are not verified, as before.
- Added `sendSms` action: send an SMS immediately via Bland `POST /v1/sms/send`. The agent message is optional; when omitted, the pathway configured on the agent number generates the message.
- Added `createSmsConversation` action: seed an SMS conversation positioned at pathway state via Bland `POST /v1/sms/create` without sending a message.
- Added optional timeout fields to `sendSms` (`time_out`, `timeout_message`, `warning_time`, `warning_message`): per-conversation overrides for Bland's silence-timeout flow.
- Added `completedBlandText` webhook: triggered when a Bland SMS conversation ends. Maps conversation data (status, reason, transcript, pathway variables) to data points and resolves the patient via the `awell_patient_id` echoed back in metadata.
