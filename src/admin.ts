import express, { Router } from "express";
import {
  SESSION_COOKIE_NAME,
  createSessionToken,
  getSessionCookieOptions,
  isAuthConfigured,
  isAuthenticatedRequest,
  requireAdminAuth,
  verifyCredentials,
} from "./auth.js";
import { getRiotId, persistRiotIdToRender, setRiotId } from "./state.js";

interface AdminRouterOptions {
  onConfigUpdated: () => void;
}

function escapeHtml(value: string): string {
  return value
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&#39;");
}

function renderPage(title: string, body: string): string {
  return `<!DOCTYPE html>
<html lang="pt-BR">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>${escapeHtml(title)}</title>
  <style>
    :root { color-scheme: dark; }
    * { box-sizing: border-box; }
    body {
      margin: 0;
      min-height: 100vh;
      display: flex;
      align-items: center;
      justify-content: center;
      padding: 24px;
      font-family: system-ui, -apple-system, Segoe UI, Roboto, sans-serif;
      background: #0f172a;
      color: #e2e8f0;
    }
    .card {
      width: 100%;
      max-width: 420px;
      background: #1e293b;
      border: 1px solid #334155;
      border-radius: 12px;
      padding: 24px;
      box-shadow: 0 12px 30px rgba(0, 0, 0, 0.35);
    }
    h1 {
      margin: 0 0 8px;
      font-size: 1.25rem;
    }
    p.subtitle {
      margin: 0 0 20px;
      font-size: 0.9rem;
      color: #94a3b8;
    }
    label {
      display: block;
      margin-bottom: 6px;
      font-size: 0.85rem;
      font-weight: 600;
      color: #cbd5e1;
    }
    input {
      width: 100%;
      padding: 10px 12px;
      margin-bottom: 16px;
      border: 1px solid #475569;
      border-radius: 8px;
      background: #0f172a;
      color: #f8fafc;
      font-size: 0.95rem;
    }
    input:focus {
      outline: 2px solid #3b82f6;
      border-color: #3b82f6;
    }
    button {
      width: 100%;
      padding: 10px 14px;
      border: 0;
      border-radius: 8px;
      font-size: 0.95rem;
      font-weight: 600;
      cursor: pointer;
      background: #2563eb;
      color: #ffffff;
    }
    button:hover { background: #1d4ed8; }
    button.secondary {
      margin-top: 12px;
      background: #334155;
      color: #e2e8f0;
    }
    button.secondary:hover { background: #475569; }
    .alert {
      padding: 10px 12px;
      border-radius: 8px;
      margin-bottom: 16px;
      font-size: 0.875rem;
    }
    .alert.error {
      background: rgba(239, 68, 68, 0.15);
      border: 1px solid rgba(239, 68, 68, 0.4);
      color: #fca5a5;
    }
    .alert.success {
      background: rgba(34, 197, 94, 0.15);
      border: 1px solid rgba(34, 197, 94, 0.4);
      color: #86efac;
    }
    .alert.warning {
      background: rgba(245, 158, 11, 0.15);
      border: 1px solid rgba(245, 158, 11, 0.45);
      color: #fcd34d;
    }
    .links {
      margin-top: 16px;
      text-align: center;
      font-size: 0.85rem;
    }
    .links a {
      color: #60a5fa;
      text-decoration: none;
    }
    .links a:hover { text-decoration: underline; }
  </style>
</head>
<body>
  <main class="card">
    ${body}
  </main>
</body>
</html>`;
}

function renderLoginHtml(errorMessage?: string): string {
  const alert = errorMessage
    ? `<div class="alert error">${escapeHtml(errorMessage)}</div>`
    : "";

  return renderPage(
    "Login - Admin Overlay",
    `<h1>Admin do Overlay</h1>
    <p class="subtitle">Entre para alterar o Riot ID em tempo de execução.</p>
    ${alert}
    <form method="POST" action="/admin/login">
      <label for="username">Usuário</label>
      <input id="username" name="username" type="text" autocomplete="username" required />

      <label for="password">Senha</label>
      <input id="password" name="password" type="password" autocomplete="current-password" required />

      <button type="submit">Entrar</button>
    </form>`,
  );
}

function renderConfigHtml(options: {
  gameName: string;
  tagLine: string;
  saved?: boolean;
  warningMessage?: string;
  errorMessage?: string;
}): string {
  const alert = options.errorMessage
    ? `<div class="alert error">${escapeHtml(options.errorMessage)}</div>`
    : options.warningMessage
      ? `<div class="alert warning">${escapeHtml(options.warningMessage)}</div>`
      : options.saved
        ? `<div class="alert success">Riot ID atualizado, cache invalidado e salvo na Render com sucesso.</div>`
        : "";

  return renderPage(
    "Configuração - Admin Overlay",
    `<h1>Configuração do Riot ID</h1>
    <p class="subtitle">Altere o jogador exibido no overlay sem reiniciar o servidor.</p>
    ${alert}
    <form method="POST" action="/admin/config">
      <label for="gameName">RIOT_GAME_NAME</label>
      <input id="gameName" name="gameName" type="text" value="${escapeHtml(options.gameName)}" />

      <label for="tagLine">RIOT_TAG_LINE</label>
      <input id="tagLine" name="tagLine" type="text" value="${escapeHtml(options.tagLine)}" />

      <button type="submit">Salvar alterações</button>
    </form>
    <form method="POST" action="/admin/config">
      <input type="hidden" name="gameName" value="" />
      <input type="hidden" name="tagLine" value="" />
      <button type="submit" class="secondary">Limpar</button>
    </form>
    <form method="POST" action="/admin/logout">
      <button type="submit" class="secondary">Sair (Logout)</button>
    </form>
    <div class="links">
      <a href="/" target="_blank" rel="noopener noreferrer">Abrir Overlay</a>
    </div>`,
  );
}

/** Creates the Express router for admin authentication and runtime Riot ID configuration. */
export function createAdminRouter({ onConfigUpdated }: AdminRouterOptions): Router {
  const router = Router();
  router.use(express.urlencoded({ extended: false }));

  router.get("/login", (req, res) => {
    if (isAuthenticatedRequest(req)) {
      res.redirect("/admin");
      return;
    }

    if (!isAuthConfigured()) {
      res
        .status(503)
        .send(
          renderLoginHtml(
            "Autenticação não configurada. Defina ADMIN_USER, ADMIN_PASSWORD e SESSION_SECRET.",
          ),
        );
      return;
    }

    res.send(renderLoginHtml());
  });

  router.post("/login", (req, res) => {
    if (!isAuthConfigured()) {
      res
        .status(503)
        .send(
          renderLoginHtml(
            "Autenticação não configurada. Defina ADMIN_USER, ADMIN_PASSWORD e SESSION_SECRET.",
          ),
        );
      return;
    }

    const username =
      typeof req.body?.username === "string" ? req.body.username : "";
    const password =
      typeof req.body?.password === "string" ? req.body.password : "";

    if (!verifyCredentials(username, password)) {
      res.status(401).send(renderLoginHtml("Usuário ou senha inválidos."));
      return;
    }

    const token = createSessionToken(username);
    res.cookie(SESSION_COOKIE_NAME, token, getSessionCookieOptions(req));
    res.redirect("/admin");
  });

  router.get("/", requireAdminAuth, (req, res) => {
    const { gameName, tagLine } = getRiotId();
    const saved = req.query.saved === "1";
    const warningMessage =
      typeof req.query.warning === "string" && req.query.warning
        ? req.query.warning
        : undefined;

    res.send(renderConfigHtml({ gameName, tagLine, saved, warningMessage }));
  });

  router.post("/config", requireAdminAuth, async (req, res) => {
    const gameName =
      typeof req.body?.gameName === "string" ? req.body.gameName.trim() : "";
    const tagLine =
      typeof req.body?.tagLine === "string" ? req.body.tagLine.trim() : "";

    setRiotId(gameName, tagLine);
    onConfigUpdated();

    const persistResult = await persistRiotIdToRender(gameName, tagLine);
    if (!persistResult.persisted && persistResult.warning) {
      res.redirect(
        `/admin?saved=1&warning=${encodeURIComponent(persistResult.warning)}`,
      );
      return;
    }

    res.redirect("/admin?saved=1");
  });

  router.post("/logout", (req, res) => {
    const cookieOptions = getSessionCookieOptions(req);
    res.clearCookie(SESSION_COOKIE_NAME, {
      httpOnly: cookieOptions.httpOnly,
      sameSite: cookieOptions.sameSite,
      secure: cookieOptions.secure,
      path: cookieOptions.path,
    });
    res.redirect("/admin/login");
  });

  return router;
}
