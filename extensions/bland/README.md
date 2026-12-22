---
title: Bland.ai
description: To do
---

# Bland.ai

With Bland.ai you can build, test, and deploy AI phone calling agents. 

## Extension settings

To set up this extension, you will need to provide an API key for Bland.

Optionally, add the **Webhook signing secret** to have Awell verify that webhooks really come from Bland. Create it in the Bland dev portal under Account Settings, Keys tab, "Replace Secret" (it is shown only once). Bland then signs each webhook with an HMAC-SHA256 of the body using the secret and sends the hex digest in the `X-Webhook-Signature` header. Awell recomputes it and rejects a webhook with no signature or a wrong one with a `401`. When the setting is empty, webhooks are not verified.

The signature proves who sent a webhook, not when: Bland's documentation describes no timestamp, so a captured request could be sent again. See [Bland's webhook signing guide](https://docs.bland.ai/tutorials/webhook-signing).

Optional defaults for **Send call with agent**, each overridden by the action's own field when it is filled in:

- **Default timezone**: an IANA name such as `America/Chicago`. Used to schedule the call time and sent to Bland as `timezone`. When neither the setting nor the field is set, no timezone is sent, so Bland chooses it (from the phone number for US calls); the call time is read in `America/Los_Angeles` and a warning is logged.
- **Default dispatch hours**: a JSON object sent to Bland as `dispatch_hours`, e.g. `{"start":"09:00","end":"17:00"}`.

**Twilio encryption key** (optional, hidden): for calls from your own Twilio numbers, the encrypted key Bland gives you for your Twilio account. **Send call with agent** and **Send call with pathway** send it as the `encrypted_key` request header, and redact it in the action's logs. **Send call with agent** never sends the key in the body: with the setting empty, it sends an `encrypted_key` from **Other data** as the header instead. **Send call with pathway** sends **Other data** in the body unchanged, as before, including any `encrypted_key` in it, until the header is proven out; that key is redacted in logs. Move it to the setting and out of **Other data**, because the care flow definition still stores it in plain text.

## Actions

### Send call (with Pathway)

Initiates an AI phone call using a simple prompt or a conversational pathway agent built on the Bland platform. This action is asynchronous—it triggers a call request in Bland, which queues the call. Note that the action only confirms that Bland has received the request; it does not wait for the call to complete or handle any callbacks from Bland.

Awell lets you specify both the data you want to send to Bland and the structured data you’d like to receive in return. This is achieved by defining the request data for outgoing information and an analysis schema for the structured data you’ll get back.

#### Request data

Any JSON you put in here will be visible to the AI agent during the call - and can also be referenced with Prompt Variables.

For example, let’s say in the action you want to programmatically set the name of the person you’re calling. You could set request data to:

```json
{
    "name": "John Doe",
}
```

[Also see Bland documentation.](https://docs.bland.ai/api-v1/post/calls)

#### Analysis schema

Define a JSON schema for how you want to get information about the call - information like email addresses, names, appointment times or any other type of custom data.

For example, if you wanted to retrieve this information from the call:

```json
{
    "email_address": "email",
    "first_name": "string",
    "last_name": "string",
    "wants_to_book_appointment": "boolean",
    "appointment_time": "YYYY-MM-DD HH:MM:SS"
}
```

When retrieving the call details, Bland will return data about the call in the following format:

```json
{
  "analysis": {
    "email_address": "johndoe@gmail.com",
    "first_name": "John",
    "last_name": "Doe",
    "wants_to_book_appointment": true,
    "appointment_time": "2024-01-01 12:00:00"
  }
}
```

[Also see Bland documentation.](https://docs.bland.ai/api-v1/post/calls)

### Send call with agent

Initiates an AI phone call run by a [Bland Agent](https://docs.bland.ai/api-v1/post/calls#choose-what-runs-your-call): the agent's saved graph drives the conversation, so there is no task or pathway to set. Like the pathway action, it only confirms that Bland has queued the call.

- **Agent ID** (required) is the UUID of an agent in your Bland organization. Bland only accepts it with an organization API key.
- **Agent version** (optional) picks the version and environment: `production`, `staging`, `latest`, a published version such as `1.2.0`, or `branch:<name>`. Left empty, Bland uses the production pin, which can be routed to an active experiment.

The agent's own settings act as defaults. Fill in a field such as **Voice** or **Max duration** only to override the agent's setting. **Request data** and **Metadata** work as in the pathway action, but Bland treats an explicit `request_data` or `metadata` object as a replacement for the agent's default object, not a merge. The action always sends `metadata`, because it carries the Awell patient, care flow and activity IDs the webhooks need, so if the agent has default metadata, the action's metadata replaces it.

This action has no **Tools** field, because Bland rejects call-level tools on agent calls, and no **Analysis preset** field, because Bland ignores it on agent calls.

#### Scheduling

Every call is scheduled for a set local time:

- **Call time** (required): time of day, 24-hour `HH:MM`, in the call's timezone: the **Timezone** field, else a `timezone` in **Other data**, else the **Default timezone** setting, else `America/Los_Angeles`. The `start_time` sent to Bland is a fixed instant, so Bland's own choice of timezone does not move it: set a timezone for patients outside Pacific time. Dispatch hours follow the same order (field, **Other data**, setting).
- **Buffer (minutes)** (optional, 5 to 1440, default 10): the minimum lead time for a same-day call.
- **Skip US federal holidays and weekends** (optional, on by default): never schedule a call on a Saturday, Sunday, observed US federal holiday or Christmas Eve.

If today is a call day and the action runs before the call time minus the buffer, the call goes out today at the call time. Otherwise it goes out at the call time on the next call day. With **Skip US federal holidays and weekends** on, weekends, observed US federal holidays and Christmas Eve are not call days; with it off, every day is. For example, with call time `11:00` and a 60-minute buffer, an action that runs at 09:59 calls today at 11:00, and one that runs at 10:00 calls on the next call day at 11:00.

A call time that doesn't exist on a daylight-saving change day (for example `02:30` when clocks spring forward) moves back by the gap (`01:30`). A call time that happens twice (when clocks fall back) uses the first one. The action sends Bland a `start_time` with an explicit offset and records it in the **scheduled_time** data point (ISO 8601, UTC).

**Webhook** and **Complete extension activity async** work as in **Send call with pathway**: with async completion on, the webhook is sent with the activity's `activity_id` and the activity stays open until Bland's webhook completes it, which for a scheduled call can be days later, and `call_id` and `scheduled_time` are not recorded. With it off, the activity completes as soon as Bland has queued the call, and the **Webhook** field is not sent (a `webhook` in **Other data** is).

This action does not offer automated retries: Bland has no way to deduplicate a request, so a retry after Bland accepted the call would call the patient twice.

### Get call details

Retrieve the details of a call based on the provider call ID.