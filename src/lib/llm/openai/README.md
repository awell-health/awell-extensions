# OpenAI Models

This module provides standardized configuration and creation of OpenAI models through LangChain.

## Overview

The OpenAI Models module simplifies working with OpenAI's language models by providing:
- Standardized model configuration and initialization 
- Consistent API key management
- Built-in error handling and automatic retries
- Comprehensive metadata collection and tracing

## Available Models

Currently supported models (`OPENAI_MODELS` in `constants.ts`):
- `GPT61Terra` → `gpt-6.1-terra` - a reasoning model, used by every AI action

To add a model, add an alias to `OPENAI_MODELS` and its version to `MODEL_VERSIONS`. Use a dated snapshot (e.g. `gpt-5-mini-2025-08-07`) rather than the base model name when OpenAI publishes one, so behavior stays consistent over time.



## Usage Guide

### API Key Configuration

API keys are resolved in the following priority order:
1. Extension-specific key from settings (`settings.openAiApiKey`)
2. Default Awell API key (`helpers.getOpenAIConfig().apiKey`) 
3. Error thrown if no valid key found

### Default Settings

Defaults come from `getDefaultConfig` in `constants.ts`:
- `temperature: 1` - reasoning models reject any other value
- `maxRetries: 3` - automatic retry on transient failures
- `timeout: 60000ms` - 60 second timeout, since reasoning can be slow

An action can pass `modelConfigOverrides`, e.g. `{ reasoning: { effort: 'low' } }`. The model and API key cannot be overridden.

### Metadata & Tracing

The module automatically captures context metadata including:
- Care flow information (definition ID, flow ID)
- Activity context (activity ID)
- Organization details (tenant ID, org ID/slug)

This enables:
- Request tracing and monitoring
- Usage analytics and optimization
- Cost allocation and tracking

### Privacy & Security 

LangSmith tracing is enabled by default but can be configured:
- Set `hideDataForTracing: true` to mask sensitive inputs/outputs
- Metadata and usage metrics still collected
- Helps balance monitoring needs with data privacy

### Error Handling

The module provides robust error handling:
- Automatic retries for transient failures
- Clear error messages for common issues
- Fallback behavior for degraded scenarios