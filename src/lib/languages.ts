import type { NativeLanguageId } from "./types";

export interface NativeLanguageOption {
  id: NativeLanguageId;
  label: string;
  shortLabel: string;
  description: string;
}

export const NATIVE_LANGUAGE_OPTIONS: NativeLanguageOption[] = [
  {
    id: "bisaya",
    label: "Bisaya",
    shortLabel: "Bisaya",
    description:
      'Ask in Bisaya mid-call — e.g., "Unsaon pagsulti sa \'maulaw ko\' sa English?" — plus helpful clarity tips.',
  },
  {
    id: "tagalog",
    label: "Tagalog",
    shortLabel: "Tagalog",
    description:
      'Ask in Tagalog mid-call — e.g., "Paano sabihin ang \'nahihiya ako\' sa English?" — plus helpful clarity tips.',
  },
];

export function resolveNativeLanguage(config: {
  nativeLanguage?: string;
  cebuanoCoaching?: boolean;
}): NativeLanguageId {
  if (config.nativeLanguage === "tagalog") return "tagalog";
  return "bisaya";
}
