# LoL OBS Tracker Overlay

Versão básica do overlay para OBS.

## Como obter uma Riot API Key

Para utilizar o projeto, é necessário possuir uma chave de API da Riot Games.

1. Acesse o portal oficial de desenvolvedores da Riot Games:
   https://developer.riotgames.com/

2. Faça login com sua conta Riot.

3. No painel, procure pela seção **Development API Key**.

4. Gere ou copie sua chave de desenvolvimento.

## Hospedagem

O backend da minha versão do projeto foi hospedado no **Render**.

O Render executa o servidor Node.js e disponibiliza o overlay através de uma URL pública, permitindo que ele seja usado como fonte de navegador no OBS sem precisar manter o servidor rodando localmente.

## Rodar localmente

```bash
npm install
npm run dev
```

Depois abra:

```text
http://localhost:3000
```

No OBS, adicione uma fonte **Navegador** usando:

```text
http://localhost:3000
```

Sugestão inicial:

- largura: 600
- altura: 650
- FPS: 30

O fundo da página é transparente.

## Dados exibidos

- Riot ID
- Elo atual
- Divisão
- LP
- Vitórias
- Derrotas
- Winrate
- Últimas 10 partidas
- Ícone do campeão
- KDA
- Duração
- Vitória/derrota

## Configuração

O arquivo `.env` deve continuar na raiz do projeto e conter a sua Personal API Key.

```env
RIOT_API_KEY=SUA_CHAVE
RIOT_GAME_NAME=SEU_NOME
RIOT_TAG_LINE=BR1
RIOT_PLATFORM=br1
RIOT_REGION=americas
PORT=3000
CACHE_TTL_SECONDS=60
ADMIN_USER=admin
ADMIN_PASSWORD=SUA_SENHA_FORTE
SESSION_SECRET=SEGREDO_ALEATORIO_LONGO
RENDER_API_KEY=rnd_SUA_CHAVE_RENDER
RENDER_SERVICE_ID=srv-SEU_SERVICE_ID
```

## Painel de configuração em tempo de execução (`/admin`)

O projeto conta com um painel administrativo protegido para trocar o jogador exibido no overlay sem precisar reiniciar o servidor ou alterar variáveis no painel de hospedagem:

- **Autenticação estática**: login com usuário único validado contra `ADMIN_USER` e `ADMIN_PASSWORD`.
- **Cookie de sessão assinado**: ao autenticar em `/admin/login`, o servidor define um cookie assinado com `SESSION_SECRET` (`HttpOnly`, `SameSite=Lax` e `Secure` em produção).
- **Estado mutável e persistência na Render**: `RIOT_GAME_NAME` e `RIOT_TAG_LINE` são carregados das variáveis de ambiente ao iniciar o servidor e podem ser editados em tempo real em `/admin` (`POST /admin/config`). Quando `RENDER_API_KEY` e `RENDER_SERVICE_ID` estão configurados, o servidor também persiste apenas essas duas variáveis na API da Render (`PUT /v1/services/{RENDER_SERVICE_ID}/env-vars/{key}`), preservando as demais variáveis e sobrevivendo a reinicializações ou hibernações sem banco de dados. Se a API da Render falhar ou as variáveis da Render não estiverem configuradas, a alteração continua ativa em memória e um aviso é exibido no painel.
- **Invalidação imediata de cache**: ao salvar um novo Riot ID, o cache controlado por `CACHE_TTL_SECONDS` é limpo automaticamente para que `/api/overlay` e o overlay exibam o novo jogador na hora.
- **Logout**: botão para encerrar a sessão e limpar o cookie (`POST /admin/logout`).

## Adicionar e remover informações

Para adicionar/remover KDA, tempo da partida, nome do campeão, etc.

Procure no arquivo `app.js` por `row.append(...` e adicione os dados desejados.

Alguns exemplos são:

- Imagem do campeão jogado: championIcon
- Nome do campeão jogado: championName
- Kill/Death/Assists: kda
- Barra com indicação de V/D: resultBar
- Tempo de duração da partida: duration

Outros dados podem ser encontrados na [Documentação oficial](https://developer.riotgames.com/apis/?utm_source=chatgpt.com#match-v5/GET_getMatchIdsByPUUID)
