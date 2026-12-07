/**
 * The only door to Facebook. Game code calls IFB, never window.FBInstant directly.
 * FBInstantAdapter talks to the real SDK; LocalAdapter only lets the game boot outside Facebook
 * (no fake players, friends or scores).
 */

export interface PlayerInfo {
  id: string;
  name: string;
  photo: string | null;
}

export interface LeaderboardRow {
  rank: number;
  score: number;
  playerId: string;
  name: string;
  photo: string | null;
  isMe: boolean;
}

export type EntryType = 'challenge' | 'beat' | 'result' | 'invite' | 'share';

/** What we put into share/update/invite `data` and read back from getEntryPointData(). Keep it small (<1000 chars). */
export interface EntryData {
  type?: EntryType;
  seed?: number;
  score?: number;
  target?: number;
  fromId?: string;
  fromName?: string;
}

export type LocalizedText = string | { default: string; localizations: Record<string, string> };

export interface SharePayload {
  image: string;
  text: LocalizedText;
  data: EntryData;
}

export interface UpdatePayload {
  cta: LocalizedText;
  image: string;
  text: LocalizedText;
  template: 'challenge' | 'beat' | 'result';
  data: EntryData;
  notification: 'PUSH' | 'NO_PUSH';
}

export interface IFB {
  /** True when running inside Facebook with the real SDK. */
  readonly isReal: boolean;

  init(): Promise<void>;
  setProgress(percent: number): void;
  start(): Promise<void>;

  locale(): string | null;
  player(): PlayerInfo;
  getData(keys: string[]): Promise<Record<string, unknown>>;
  setData(data: Record<string, unknown>): Promise<void>;

  contextId(): string | null;
  entryPointData(): EntryData | null;
  onPause(cb: () => void): void;

  share(p: SharePayload): Promise<boolean>;
  /** Let the player pick a chat. Resolves true if a context was chosen. */
  chooseContext(): Promise<boolean>;
  /** Switch into a 1:1 context with a player. Resolves true on success. */
  createContext(playerId: string): Promise<boolean>;
  update(p: UpdatePayload): Promise<boolean>;
  invite(p: SharePayload): Promise<boolean>;

  setScore(leaderboard: string, score: number): Promise<void>;
  /** Friends (connected players) on a leaderboard, including the player. */
  connectedEntries(leaderboard: string, count: number): Promise<LeaderboardRow[]>;
  /** Top entries of a leaderboard. */
  entries(leaderboard: string, count: number, offset: number): Promise<LeaderboardRow[]>;
  playerEntry(leaderboard: string): Promise<LeaderboardRow | null>;

  canCreateShortcut(): Promise<boolean>;
  createShortcut(): Promise<boolean>;

  /** Load a rewarded video for a placement. Resolves true when one is ready to show. */
  loadRewarded(placementId: string): Promise<boolean>;
  /** Show the loaded rewarded video. Resolves true only if the player watched it to the end. */
  showRewarded(): Promise<boolean>;
}
