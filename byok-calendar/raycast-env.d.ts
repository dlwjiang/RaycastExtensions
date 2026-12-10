/// <reference types="@raycast/api">

/* 🚧 🚧 🚧
 * This file is auto-generated from the extension's manifest.
 * Do not modify manually. Instead, update the `package.json` file.
 * 🚧 🚧 🚧 */

/* eslint-disable @typescript-eslint/ban-types */

type ExtensionPreferences = {
  /** LLM Provider - Choose which LLM provider to use for natural-language parsing. */
  "provider": "openai" | "anthropic" | "gemini" | "openrouter" | "custom",
  /** Model - Pick a preset or leave on Provider Default (OpenAI: gpt-6-luna, Gemini: gemini-2.5-flash-lite, Anthropic: claude-haiku-4-5, OpenRouter: openai/gpt-6-luna, Custom: llama3.2). */
  "modelPreset": "auto" | "gpt-6-luna" | "gpt-6.1-terra" | "gpt-5-mini" | "gpt-5-nano" | "gpt-4o-mini" | "gemini-2.5-flash-lite" | "gemini-3-flash" | "claude-haiku-4-5" | "claude-sonnet-4-5",
  /** Custom Model Override (Optional) - Only needed if you want a model not listed above (e.g. Ollama model name or OpenRouter slug). Leave blank to use the dropdown above. */
  "model"?: string,
  /** Default Calendar Name - Preferred calendar name (e.g. Personal, Work, or "Calendar (Google)"). Or use the "Set Default Calendar" command to pick from your synced calendars. */
  "defaultCalendar"?: string,
  /** Default Event Duration - Used when no end time or duration is mentioned. */
  "defaultDurationMinutes": "30" | "45" | "60" | "90",
  /** Default Alert - Default reminder if none is specified in your prompt. */
  "defaultAlertMinutes": "none" | "0" | "5" | "10" | "15" | "30" | "60",
  /** OpenAI API Key - Used only when Provider is OpenAI (stored in Raycast's encrypted password preference). */
  "openaiApiKey"?: string,
  /** Anthropic API Key - Used only when Provider is Anthropic (Claude). */
  "anthropicApiKey"?: string,
  /** Google Gemini API Key - Used only when Provider is Google Gemini. */
  "geminiApiKey"?: string,
  /** OpenRouter API Key - Used only when Provider is OpenRouter. */
  "openrouterApiKey"?: string,
  /** Custom Base URL - Used only when Provider is Custom OpenAI-Compatible. Non-localhost URLs must use https://. */
  "customBaseUrl"?: string,
  /** Custom Endpoint API Key (Optional) - Used only when Provider is Custom OpenAI-Compatible. Leave blank for local Ollama. */
  "customApiKey"?: string
}

/** Preferences accessible in all the extension's commands */
declare type Preferences = ExtensionPreferences

declare namespace Preferences {
  /** Preferences accessible in the `create-event` command */
  export type CreateEvent = ExtensionPreferences & {}
  /** Preferences accessible in the `quick-create` command */
  export type QuickCreate = ExtensionPreferences & {}
  /** Preferences accessible in the `parse-selection` command */
  export type ParseSelection = ExtensionPreferences & {}
  /** Preferences accessible in the `set-default-calendar` command */
  export type SetDefaultCalendar = ExtensionPreferences & {}
}

declare namespace Arguments {
  /** Arguments passed to the `create-event` command */
  export type CreateEvent = {
  /** e.g. Dinner with Sam thu 7pm at Nopa */
  "input": string
}
  /** Arguments passed to the `quick-create` command */
  export type QuickCreate = {
  /** e.g. Lunch with Alex tomorrow 12:30pm */
  "input": string
}
  /** Arguments passed to the `parse-selection` command */
  export type ParseSelection = {}
  /** Arguments passed to the `set-default-calendar` command */
  export type SetDefaultCalendar = {}
}

declare module "swift:*/EventKitBridge" {
  export function listCalendars(): Promise<any[]>;
  export function createEvent(payload: any): Promise<any>;
  export function listEvents(payload: any): Promise<any[]>;

  export class SwiftError extends Error {
    stderr: string;
    stdout: string;
  }
}