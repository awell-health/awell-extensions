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

## Actions

### Send call (with Pathway)

Initiates an AI phone call using a simple prompt or a conversational pathway agent built on the Bland platform. This action is asynchronous—it triggers a call request in Bland, which queues the call. Note that the action only confirms that Bland has received the request; it does not wait for the call to complete or handle any callbacks from Bland.

The "Send call with pathway or agent" action runs either a **Pathway** (set **Pathway ID**, and optionally **Pathway version**) or a **Bland Agent** (set **Agent ID**, and optionally **Agent version**). Set exactly one of the two: Bland rejects a call that combines `agent_id` with `pathway_id`. An Agent ID requires an organization API key, and the agent's saved graph supplies the instructions, so no task is sent.

On agent calls, the agent's settings act as defaults that the action's fields override. Bland rejects **Tools** (the agent's own tools drive the call) and ignores the **Analysis preset**. The action always sends `metadata` (it carries the Awell patient, care flow and activity IDs the webhooks need), so the agent's default metadata object is replaced rather than merged. See [Bland's send call reference](https://docs.bland.ai/api-v1/post/calls#choose-what-runs-your-call).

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

### Get call details

Retrieve the details of a call based on the provider call ID.