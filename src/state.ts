export interface RiotIdState {
  gameName: string;
  tagLine: string;
}

const riotIdState: RiotIdState = {
  gameName: (process.env.RIOT_GAME_NAME ?? "").trim(),
  tagLine: (process.env.RIOT_TAG_LINE ?? "").trim(),
};

/** Returns the current in-memory Riot ID configuration. */
export function getRiotId(): RiotIdState {
  return { ...riotIdState };
}

/** Updates the in-memory Riot ID configuration at runtime. */
export function setRiotId(gameName: string, tagLine: string): RiotIdState {
  riotIdState.gameName = gameName.trim();
  riotIdState.tagLine = tagLine.trim();
  return getRiotId();
}
