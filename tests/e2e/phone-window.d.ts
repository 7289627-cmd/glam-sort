import type { PhoneSetup } from './phone-bridge';

declare global {
  interface Window {
    /** The pretend phone in phone-bridge.ts: what the game asked for, and who is listening. */
    __BRIDGE__?: {
      calls: { method: string; options: unknown; tilesDrawn: number }[];
      setup: PhoneSetup;
      listeners: Map<string, [string, (data: unknown) => void]>;
    };
    __AUDIO__?: AudioContext[];
    androidBridge?: object;
    webkit?: object;
    Capacitor?: object;
  }
}
