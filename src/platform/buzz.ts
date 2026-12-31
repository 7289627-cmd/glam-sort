import { registerPlugin } from '@capacitor/core';

/** 'match' is a light touch in the hand, 'win' a stronger one. BuzzPlugin.swift and BuzzPlugin.java make them. */
export type Feel = 'match' | 'win';

const Buzz = registerPlugin<Readonly<{ buzz: (how: Readonly<{ feel: Feel }>) => Promise<void> }>>('Buzz');

/** A phone that can't, or whose owner switched touch feedback off, does nothing. */
export async function buzz(feel: Feel): Promise<void> {
  try {
    await Buzz.buzz({ feel });
  } catch {
    // The game goes on without it.
  }
}
