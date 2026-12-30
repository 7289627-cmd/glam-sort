import { registerPlugin } from '@capacitor/core';

/**
 * 'unknown' is everybody the phone says nothing about: no such law there, or an iPhone too old to say. Where the law does
 * apply and the player keeps the age to themselves, or nobody can tell whether it applies, it is 'teen', the careful choice.
 */
export type AgeGroup = 'child' | 'teen' | 'adult' | 'unknown';

const AgeCheck = registerPlugin<Readonly<{ ask: () => Promise<Readonly<{ group: AgeGroup }>> }>>('AgeCheck');

/**
 * There are no ads until an answer comes, however long the player looks at the store's question.
 * Texas, and California from January 1, 2027, want an app to ask the phone for the player's age range when it opens.
 * AgeCheckPlugin.swift (iPhone) and AgeCheckPlugin.java (Android) do the asking. The answer only picks the rules for ads and is never saved.
 */
export async function askAgeGroup(): Promise<AgeGroup> {
  try {
    return (await AgeCheck.ask()).group;
  } catch {
    return 'teen';
  }
}
