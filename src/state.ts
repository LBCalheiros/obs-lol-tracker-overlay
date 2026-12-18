export interface RiotIdState {
  gameName: string;
  tagLine: string;
}

export interface RenderPersistResult {
  persisted: boolean;
  warning?: string;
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

async function updateRenderEnvVar(
  serviceId: string,
  apiKey: string,
  key: string,
  value: string,
): Promise<void> {
  const url = `https://api.render.com/v1/services/${encodeURIComponent(serviceId)}/env-vars/${encodeURIComponent(key)}`;

  const response = await fetch(url, {
    method: "PUT",
    headers: {
      Authorization: `Bearer ${apiKey}`,
      "Content-Type": "application/json",
      Accept: "application/json",
    },
    body: JSON.stringify({ value }),
  });

  if (!response.ok) {
    const body = await response.text();
    throw new Error(`Render API ${response.status} (${key}): ${body}`);
  }
}

/** Persists RIOT_GAME_NAME and RIOT_TAG_LINE to Render env vars without overwriting other vars. */
export async function persistRiotIdToRender(
  gameName: string,
  tagLine: string,
): Promise<RenderPersistResult> {
  const apiKey = (process.env.RENDER_API_KEY ?? "").trim();
  const serviceId = (process.env.RENDER_SERVICE_ID ?? "").trim();

  if (!apiKey || !serviceId) {
    return {
      persisted: false,
      warning:
        "RENDER_API_KEY ou RENDER_SERVICE_ID não configurado. Alteração aplicada apenas em memória.",
    };
  }

  try {
    await Promise.all([
      updateRenderEnvVar(serviceId, apiKey, "RIOT_GAME_NAME", gameName.trim()),
      updateRenderEnvVar(serviceId, apiKey, "RIOT_TAG_LINE", tagLine.trim()),
    ]);

    return { persisted: true };
  } catch (error) {
    console.error("Erro ao persistir Riot ID na API da Render:", error);

    const detail =
      error instanceof Error ? error.message : "Erro desconhecido";

    return {
      persisted: false,
      warning: `Alteração aplicada em memória, mas falhou ao persistir na Render: ${detail}`,
    };
  }
}
