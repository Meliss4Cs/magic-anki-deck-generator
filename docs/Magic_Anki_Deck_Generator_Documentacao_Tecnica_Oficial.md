# Magic Anki Deck Generator

## Documentação Técnica Oficial do Sistema

**Projeto:** Magic Anki Deck Generator  
**Tipo de documento:** referência técnica, funcional e arquitetural oficial  
**Data de geração:** 2026-06-03  
**Fonte analisada:** código atual do repositório local `magic-anki-deck-generator`

---

## Sumário

1. [Visão Geral do Sistema](#1-visão-geral-do-sistema)
2. [Objetivos do Projeto](#2-objetivos-do-projeto)
3. [Stack Tecnológica](#3-stack-tecnológica)
4. [Arquitetura do Sistema](#4-arquitetura-do-sistema)
5. [Estrutura de Pastas do Projeto](#5-estrutura-de-pastas-do-projeto)
6. [Funcionalidades do Sistema](#6-funcionalidades-do-sistema)
7. [Regras de Negócio](#7-regras-de-negócio)
8. [Modelagem do Banco de Dados](#8-modelagem-do-banco-de-dados)
9. [DBML Oficial](#9-dbml-oficial)
10. [API do Backend](#10-api-do-backend)
11. [Integração com a Scryfall](#11-integração-com-a-scryfall)
12. [Geração de `.apkg` e Integração com Anki](#12-geração-de-apkg-e-integração-com-anki)
13. [Fluxos Principais do Sistema](#13-fluxos-principais-do-sistema)
14. [Validações e Tratamento de Erros](#14-validações-e-tratamento-de-erros)
15. [Configuração de Ambiente](#15-configuração-de-ambiente)
16. [Variáveis de Ambiente](#16-variáveis-de-ambiente)
17. [Scripts e Comandos Úteis](#17-scripts-e-comandos-úteis)
18. [Estado Atual da Implementação](#18-estado-atual-da-implementação)
19. [Riscos Técnicos e Recomendações](#19-riscos-técnicos-e-recomendações)
20. [Critérios de Aceite](#20-critérios-de-aceite)
21. [Glossário Técnico](#21-glossário-técnico)

---

## 1. Visão Geral do Sistema

O **Magic Anki Deck Generator** é uma aplicação web para transformar listas textuais de cartas de **Magic: The Gathering** em decks de estudo compatíveis com **Anki** e **AnkiDroid**, por meio da geração de arquivos `.apkg`.

O sistema resolve um problema específico: permitir que um usuário cole uma lista de cartas, valide essas cartas contra a base pública da **Scryfall**, salve os dados localmente e gere um pacote de estudos com imagens e notas Anki. O objetivo prático é facilitar o estudo visual e textual de cartas de Magic sem que o usuário precise montar manualmente notas, campos, mídias e modelos dentro do Anki.

O sistema foi desenvolvido para:

- jogadores de Magic que estudam cartas, decks ou coleções;
- usuários de Anki/AnkiDroid;
- mantenedores que precisam evoluir regras de importação, atualização e geração de `.apkg`;
- desenvolvedores que precisam integrar backend, frontend, banco de dados, API Scryfall e script Python.

### Fluxo geral de uso

1. O usuário acessa o frontend React.
2. O usuário escolhe entre **Novo deck** ou **Atualizar deck**.
3. No fluxo de criação, informa nome, descrição opcional e lista de cartas.
4. No fluxo de atualização, escolhe um deck salvo e altera a lista carregada.
5. O frontend envia a lista ao backend para preview/validação.
6. O backend interpreta linhas da lista, procura cartas no banco local e busca na Scryfall quando necessário.
7. Cartas encontradas na Scryfall são salvas no PostgreSQL via Prisma.
8. O usuário confirma a criação ou salva a atualização.
9. O backend persiste o deck e seus vínculos em `deck_cards`.
10. O usuário solicita a geração do `.apkg`.
11. O backend baixa imagens, cria registros de notas/mídias/exportação, gera um JSON de payload e chama o script Python.
12. O script Python usa `genanki` para gerar o arquivo `.apkg`.
13. O frontend recebe uma URL de download e disponibiliza o arquivo para o usuário importar no Anki/AnkiDroid.

### O que o sistema faz hoje

- Cria decks.
- Lista decks ativos.
- Carrega detalhes de um deck salvo.
- Atualiza a composição de um deck existente.
- Exclui decks pelo endpoint atual de `DELETE`.
- Faz preview de listas de cartas.
- Busca cartas no banco local antes de chamar a Scryfall.
- Busca cartas na Scryfall por nome fuzzy.
- Salva cartas e faces de cartas no banco.
- Evita duplicidade global por `scryfall_id`.
- Associa cartas a decks por `deck_cards`.
- Consolida duplicatas por carta na criação e atualização.
- Gera `.apkg` com `genanki`.
- Usa GUID estável por par `deck.id + card.scryfallId`.
- Registra exportações, versões, notas Anki e mídias no banco.

### O que o sistema não faz hoje

- Não possui autenticação real de usuários; usa um usuário padrão configurado por ambiente.
- Não possui tela ou endpoint para editar nome/descrição de deck existente.
- Não possui testes automatizados encontrados no repositório.
- Não possui fila/background worker para exportações; a geração roda durante a requisição HTTP.
- Não possui integração com AnkiConnect ou add-on do Anki para remover automaticamente notas antigas já existentes no cliente Anki.
- Não possui retry geral para falhas de rede no download de imagens.
- Não possui cache persistente avançado de consultas Scryfall por `oracle_id`, impressão, idioma ou set.
- Não possui suporte explícito de parsing para sideboard, commander, categorias de lista ou formatos especiais além de linhas `quantidade nome`.
- Não possui endpoint público para consultar histórico de exportações ou versões, apesar de as tabelas existirem.

---

## 2. Objetivos do Projeto

### Objetivos implementados

| Objetivo | Status no código atual | Evidência técnica |
| --- | --- | --- |
| Importar listas de cartas de Magic | Implementado | `parseCardList`, `previewDeck`, `createDeck`, `updateDeck` |
| Validar cartas | Implementado | Preview retorna `cards` e `errors` |
| Buscar dados externos na Scryfall | Implementado | `findCardByName` usa `/cards/named?fuzzy=` |
| Salvar cartas no banco | Implementado | `upsertCardFromScryfall` |
| Evitar duplicidade de cartas | Implementado | `cards.scryfall_id` único e `upsert` |
| Criar decks | Implementado | `POST /api/decks` |
| Atualizar decks existentes | Implementado | `PUT /api/decks/:deckId` |
| Associar cartas a decks | Implementado | `deck_cards` e `createDeckCard`/`replaceDeckCards` |
| Gerar pacote `.apkg` | Implementado | `POST /api/decks/:deckId/generate` + `generate_apkg.py` |
| Preservar GUID de cartas mantidas | Implementado para par deck + carta | `ankiGuid(deck.id, card.scryfallId)` |
| Manter `anki_model_id` estável | Implementado globalmente | Hash fixo de `"magic-anki:default-model:v1"` |
| Manter `anki_deck_id` depois de criado | Implementado enquanto o deck existir | Campo persistido em `decks.anki_deck_id` |
| Registrar histórico mínimo de geração | Implementado parcialmente | `deck_versions` e `anki_exports` |

### Objetivos parcialmente implementados

| Objetivo | Status | Observação |
| --- | --- | --- |
| Preservar progresso no Anki após atualização | Parcialmente implementado | GUIDs mantidos para cartas que permanecem no mesmo deck. O `.apkg`, sozinho, não garante remoção automática no cliente Anki de notas que saíram do deck. |
| Manter histórico e consistência dos dados | Parcialmente implementado | Existem `deck_versions` e `anki_exports`, mas não há endpoint/tela de consulta de histórico. `deck_versions.changeSummary` é genérico. |
| Atualizar decks existentes com auditoria completa | Parcialmente implementado | A composição é substituída corretamente, mas não há registro detalhado de diffs por versão. |
| Tratar múltiplas faces, MDFC e sagas | Parcialmente implementado | O sistema trata genericamente `card_faces` e renderiza múltiplas imagens. Não há regras específicas por layout, saga, capítulo ou tipo de carta. |

### Objetivos não encontrados no código atual

- Autenticação, cadastro e seleção real de usuários.
- Importação por arquivo.
- Importação por URL de decklist externa.
- Separação de mainboard/sideboard no parser.
- Edição de metadados de deck após criação.
- Endpoint para restaurar deck excluído.
- Sincronização direta com Anki Desktop ou AnkiDroid.
- Remoção automática garantida de notas antigas dentro do app Anki.
- Testes unitários, integração ou E2E.

---

## 3. Stack Tecnológica

### Frontend

O frontend está em `frontend/` e usa:

- **React 19**: construção da interface.
- **TypeScript 5.7**: tipagem estática.
- **Vite 6**: servidor de desenvolvimento e build.
- **Zod 4**: validação local dos formulários.
- **lucide-react**: ícones da interface.
- **CSS puro**: estilos em `frontend/src/styles.css`.

#### Arquivos principais do frontend

| Arquivo | Responsabilidade |
| --- | --- |
| `frontend/src/main.tsx` | Monta o React em `#root`. |
| `frontend/src/App.tsx` | Implementa todo o fluxo de UI: criação, atualização, preview, geração, exclusão e download. |
| `frontend/src/services/api.ts` | Cliente HTTP para a API. |
| `frontend/src/types/api.ts` | Tipos TypeScript das respostas do backend. |
| `frontend/src/styles.css` | Layout e estilos visuais. |
| `frontend/vite.config.ts` | Configura Vite na porta `5173`. |

#### Comunicação com o backend

O frontend usa `fetch` em `frontend/src/services/api.ts`. A URL base vem de:

```ts
const API_URL = import.meta.env.VITE_API_URL || "http://localhost:3333/api";
```

Ou seja, por padrão o frontend espera o backend em:

```txt
http://localhost:3333/api
```

#### Tratamento de erros no frontend

O wrapper `request<T>`:

- adiciona `Content-Type: application/json`;
- captura falha de conexão e lança `"Nao foi possivel conectar ao backend."`;
- tenta ler JSON quando o `Content-Type` indica JSON;
- em HTTP não-2xx, lança `data.message` ou `"Nao foi possivel concluir a operacao."`.

No `App.tsx`, erros são exibidos em `notice` com `kind: "error"`.

#### Fluxos de tela existentes

O frontend tem dois modos:

- `create`: criar um novo deck;
- `update`: atualizar deck existente.

No modo de criação:

- campos: nome, descrição opcional, lista de cartas;
- ações: buscar cartas, criar deck.

No modo de atualização:

- select de deck salvo;
- botão para recarregar decks;
- textarea com a lista atual;
- ações: buscar cartas, salvar deck, gerar `.apkg`, excluir deck;
- link de download após geração.

### Backend

O backend está em `backend/` e usa:

- **Node.js** com módulos ES (`"type": "module"`).
- **Express 4** para API HTTP.
- **TypeScript 5.7**.
- **Prisma 6.9** como ORM.
- **PostgreSQL** como banco.
- **Zod 3** para validação de payloads HTTP.
- **cors** para liberar o frontend configurado.
- **dotenv** para variáveis de ambiente.
- **tsx** para desenvolvimento.

#### Arquivos principais do backend

| Arquivo | Responsabilidade |
| --- | --- |
| `backend/src/server.ts` | Inicializa Express, CORS, JSON, rotas e handler global. |
| `backend/src/routes/index.ts` | Rota raiz `/api`, healthcheck e montagem de rotas. |
| `backend/src/routes/deckRoutes.ts` | Rotas de decks. |
| `backend/src/routes/exportRoutes.ts` | Rota de download de exportação. |
| `backend/src/controllers/deckController.ts` | Validação HTTP e orquestração dos serviços de deck/Anki. |
| `backend/src/controllers/exportController.ts` | Download seguro de `.apkg`. |
| `backend/src/services/deckService.ts` | Regras de preview, criação, atualização, listagem e exclusão. |
| `backend/src/services/cardService.ts` | Resolução de cartas entre banco e Scryfall. |
| `backend/src/services/ankiService.ts` | Geração de notas, mídia, payload, chamada Python e exportação. |
| `backend/src/repositories/*.ts` | Persistência Prisma. |
| `backend/src/lib/scryfallClient.ts` | Cliente Scryfall. |
| `backend/src/lib/prisma.ts` | Prisma Client singleton. |
| `backend/src/utils/*.ts` | Parser, hash, HTML e wrapper async. |

#### Tratamento de erros no backend

Rotas assíncronas usam `asyncHandler`, que repassa exceções para o middleware global. O handler global retorna:

```json
{
  "message": "mensagem do erro"
}
```

com status HTTP `500`, mesmo para alguns erros de regra de negócio lançados por serviços. Validações Zod em controller retornam `400`.

### Banco de dados

O banco é PostgreSQL com Prisma. O schema oficial está em:

```txt
backend/prisma/schema.prisma
```

A migration inicial está em:

```txt
backend/prisma/migrations/20260526111421_init/migration.sql
```

Existe DBML versionado em:

```txt
docs/schema.dbml
```

As tabelas reais são:

- `users`
- `decks`
- `cards`
- `card_faces`
- `deck_cards`
- `anki_notes`
- `anki_media_files`
- `deck_versions`
- `anki_exports`

### Serviço Python

O gerador `.apkg` está em:

```txt
backend/anki-generator/generate_apkg.py
```

Ele usa:

- **Python 3.10+** conforme README;
- **genanki 0.13.1**;
- payload JSON gerado pelo backend;
- `StableGuidNote`, uma subclasse de `genanki.Note` que sobrescreve o `guid`.

O backend chama o script com:

```txt
python generate_apkg.py <payloadPath> --output-dir <outputRoot>
```

O binário Python é definido por `PYTHON_BIN` ou cai para `python3`.

### Versionamento e ambiente

- O repositório usa Git.
- Há remoto configurado para GitHub:

```txt
https://github.com/Meliss4Cs/magic-anki-deck-generator
```

- Branch atual observada durante a análise: `main`.
- Existem alterações não commitadas em arquivos de aplicação no momento da geração desta documentação.
- `.gitignore` ignora `node_modules`, `dist`, `.env`, logs, `.tsbuildinfo`, `backend/anki-generator/output`, `backend/tmp`, `__pycache__` e `.venv`.

---

## 4. Arquitetura do Sistema

### Arquitetura geral

```txt
Usuário
  ↓
Frontend React + Vite
  ↓ HTTP/JSON
Backend Express + TypeScript
  ↓ Prisma ORM
PostgreSQL

Backend Express
  ↓ HTTPS/fetch
Scryfall API

Backend Express
  ↓ download de imagens
Scryfall/CDN de imagens

Backend Express
  ↓ spawn/processo filho
Script Python + genanki
  ↓
Arquivo .apkg

Frontend React
  ↓ link HTTP
Download do .apkg
```

### Responsabilidades por camada

#### Frontend

- Apresenta fluxo de criação e atualização.
- Valida campos obrigatórios antes de enviar ao backend.
- Envia requests para preview, criação, atualização, exclusão e geração.
- Exibe preview visual das cartas.
- Exibe a origem da carta no preview: banco local ou Scryfall.
- Exibe mensagens de sucesso/erro.
- Disponibiliza link de download após geração.

#### Backend

- Valida payloads de entrada.
- Faz parsing da lista textual.
- Resolve cartas localmente ou via Scryfall.
- Persiste cartas, faces, decks, vínculos, notas, mídias, versões e exportações.
- Controla regras de criação e atualização.
- Baixa imagens para mídia local.
- Monta payload JSON para o Python.
- Chama o script Python com `spawn`.
- Serve o arquivo `.apkg` com validação de path.

#### PostgreSQL

- Armazena dados canônicos de cartas.
- Armazena decks e associações.
- Armazena notas Anki calculadas.
- Armazena mídias baixadas.
- Armazena versões/exportações.

#### Scryfall

- Fonte externa para dados de cartas.
- Usada apenas quando a carta não é encontrada no banco local pelo nome.

#### Script Python

- Converte payload JSON em pacote `.apkg`.
- Define deck, modelo, template, campos, CSS, notas e mídias.
- Emite JSON com caminho final e nome do arquivo.

### Fluxo de dados da importação até o `.apkg`

```txt
Lista textual
  ↓
parseCardList
  ↓
previewCards
  ↓
findCardByNameInDatabase
  ↓ se não existir
findCardByName na Scryfall
  ↓
upsertCardFromScryfall
  ↓
createDeck ou updateDeck
  ↓
deck_cards
  ↓
generateApkg
  ↓
downloadMedia + upsertAnkiNote + upsertMediaFile
  ↓
payload JSON temporário
  ↓
generate_apkg.py
  ↓
.apkg em backend/anki-generator/output
```

---

## 5. Estrutura de Pastas do Projeto

Estrutura real analisada, omitindo `node_modules`, `dist`, arquivos temporários e saídas ignoradas:

```txt
magic-anki-deck-generator/
  .gitignore
  README.md
  package.json

  backend/
    .env.example
    package.json
    package-lock.json
    tsconfig.json

    anki-generator/
      generate_apkg.py
      requirements.txt

    prisma/
      schema.prisma
      migrations/
        20260526111421_init/
          migration.sql
        migration_lock.toml

    scripts/
      ensureDatabase.mjs

    src/
      controllers/
        deckController.ts
        exportController.ts
      lib/
        prisma.ts
        scryfallClient.ts
      repositories/
        ankiRepository.ts
        cardRepository.ts
        deckRepository.ts
        userRepository.ts
      routes/
        deckRoutes.ts
        exportRoutes.ts
        index.ts
      services/
        ankiService.ts
        cardService.ts
        deckService.ts
      types/
        scryfall.ts
      utils/
        asyncHandler.ts
        hash.ts
        html.ts
        parseCardList.ts
      server.ts

  docs/
    regras-negocio-oficiais.md
    schema.dbml
    status-implementacao.md
    Magic_Anki_Deck_Generator_Documentacao_Tecnica_Oficial.md

  frontend/
    .env.example
    index.html
    package.json
    package-lock.json
    tsconfig.json
    tsconfig.node.json
    vite.config.ts
    src/
      App.tsx
      main.tsx
      services/
        api.ts
      types/
        api.ts
      styles.css
      vite-env.d.ts
```

### Função dos diretórios principais

| Diretório | Função |
| --- | --- |
| `backend/` | API, Prisma, integração Scryfall, geração de payloads e chamada do Python. |
| `backend/anki-generator/` | Script Python e dependências para geração `.apkg`. |
| `backend/prisma/` | Schema Prisma e migrations do PostgreSQL. |
| `backend/src/controllers/` | Camada HTTP: valida request e chama serviço. |
| `backend/src/services/` | Regras de negócio e orquestração. |
| `backend/src/repositories/` | Persistência com Prisma. |
| `backend/src/lib/` | Clientes/instâncias compartilhadas. |
| `backend/src/routes/` | Definição das rotas Express. |
| `backend/src/utils/` | Funções utilitárias puras ou pequenas. |
| `frontend/` | Aplicação React/Vite. |
| `docs/` | DBML, documentos auxiliares e esta documentação oficial. |

---

## 6. Funcionalidades do Sistema

### 6.1 Importar novo deck

**Status:** implementado.

#### Descrição

Permite criar um novo deck a partir de nome, descrição opcional e lista de cartas.

#### Fluxo técnico

1. Usuário escolhe `Novo deck`.
2. Preenche `Nome do deck`.
3. Opcionalmente preenche `Descricao`.
4. Cola a lista no textarea.
5. Clica em `Buscar cartas`.
6. Frontend valida nome e lista com Zod.
7. Frontend chama `POST /api/decks/preview` com `{ cardList }`.
8. Backend faz parse e resolve cartas.
9. Frontend exibe preview.
10. Se não houver erros, usuário clica em `Criar deck`.
11. Frontend chama `POST /api/decks`.
12. Backend cria usuário padrão se necessário.
13. Backend cria registro em `decks`.
14. Backend cria/atualiza vínculos em `deck_cards`.
15. Frontend muda para modo `update` com o deck recém-criado selecionado.

#### Arquivos envolvidos

- `frontend/src/App.tsx`
- `frontend/src/services/api.ts`
- `backend/src/controllers/deckController.ts`
- `backend/src/services/deckService.ts`
- `backend/src/services/cardService.ts`
- `backend/src/repositories/deckRepository.ts`
- `backend/src/repositories/cardRepository.ts`
- `backend/src/repositories/userRepository.ts`
- `backend/src/utils/parseCardList.ts`

#### Entrada esperada

```json
{
  "name": "Meu deck de estudos",
  "description": "Opcional",
  "cardList": "4 Lightning Bolt\n2 Counterspell\n1 Sol Ring"
}
```

#### Saída esperada

```json
{
  "deck": {
    "id": "uuid",
    "userId": "uuid",
    "name": "Meu deck de estudos",
    "description": "Opcional",
    "ankiDeckId": "1234567890",
    "ankiModelId": "1234567890",
    "isActive": true,
    "createdAt": "2026-06-03T00:00:00.000Z",
    "updatedAt": "2026-06-03T00:00:00.000Z"
  },
  "preview": {
    "cards": [],
    "errors": [],
    "summary": {}
  }
}
```

#### Validações

- `name` obrigatório e com `trim().min(1)` no backend.
- `cardList` obrigatório e com `trim().min(1)` no backend.
- Frontend também valida `deckName` e `cardList`.
- Criação é impedida se nenhuma carta válida for encontrada.
- Criação é impedida se houver qualquer erro de carta no preview.

#### Regras de negócio

- O sistema procura carta no banco antes da Scryfall.
- Cartas repetidas na lista são consolidadas no vínculo `deck_cards` via `upsert` com incremento de quantidade.
- A carta global não é duplicada porque `scryfall_id` é único.
- O `anki_model_id` é calculado por hash fixo.
- O `anki_deck_id` é calculado no momento da criação com `Date.now()` no input do hash; ele fica persistido, mas não é reprodutível ao recriar o deck.

#### Possíveis erros

- Nome ausente.
- Lista ausente.
- Carta não encontrada na Scryfall.
- Rate limit da Scryfall.
- Falha de conexão externa.
- Falha de banco.

### 6.2 Atualizar deck existente

**Status:** implementado.

#### Descrição

Permite carregar um deck salvo, alterar a lista de cartas e substituir a composição atual do deck pela nova lista.

#### Fluxo técnico

1. Usuário escolhe `Atualizar deck`.
2. Frontend chama `GET /api/decks`.
3. Usuário seleciona um deck.
4. Frontend chama `GET /api/decks/:deckId`.
5. Backend retorna `deck`, `cardList` reconstruída e `preview`.
6. Usuário altera a lista.
7. Usuário clica em `Buscar cartas`.
8. Frontend chama `POST /api/decks/:deckId/preview`.
9. Backend resolve a lista e calcula resumo contra a composição anterior.
10. Usuário clica em `Salvar deck`.
11. Frontend chama `PUT /api/decks/:deckId`.
12. Backend consolida duplicatas por `card.id`.
13. Backend identifica mantidas, adicionadas do banco, adicionadas da Scryfall e removidas.
14. Backend remove `anki_notes` das cartas removidas do deck.
15. Backend remove `deck_cards` que não estão mais na lista.
16. Backend faz upsert dos vínculos finais.

#### Arquivos envolvidos

- `frontend/src/App.tsx`
- `frontend/src/services/api.ts`
- `backend/src/controllers/deckController.ts`
- `backend/src/services/deckService.ts`
- `backend/src/repositories/deckRepository.ts`

#### Entrada esperada

```json
{
  "cardList": "4 Lightning Bolt\n1 Sol Ring"
}
```

#### Saída esperada

```json
{
  "deck": {
    "id": "uuid",
    "name": "Meu deck",
    "ankiDeckId": "1234567890",
    "ankiModelId": "1234567890"
  },
  "preview": {
    "cards": [],
    "errors": [],
    "summary": {}
  },
  "changes": {
    "kept": 1,
    "addedFromDatabase": 1,
    "addedFromScryfall": 0,
    "removed": []
  }
}
```

#### Regras de atualização

- A nova lista é fonte da verdade da composição.
- Cartas removidas saem de `deck_cards`.
- Cartas removidas têm suas notas locais em `anki_notes` removidas para aquele deck.
- Cartas globais em `cards` não são apagadas.
- Cartas mantidas preservam o mesmo `deck.id` e `scryfall_id`, portanto preservam GUID na próxima geração.
- Quantidades são sobrescritas para o valor consolidado da nova lista.

#### Limitação importante

O backend não edita nome ou descrição no `PUT /api/decks/:deckId`; ele atualiza apenas a lista de cartas.

### 6.3 Buscar cartas na Scryfall

**Status:** implementado.

#### Endpoint externo usado

```txt
GET https://api.scryfall.com/cards/named?fuzzy=<nome>
```

#### Estratégia

- A busca é fuzzy, não exata.
- O nome é `trim()` antes da resolução.
- Antes de chamar Scryfall, o sistema busca no banco local por `cards.name` case-insensitive.
- Durante uma mesma importação/preview, nomes repetidos são cacheados por `normalizedName = lower-case`.
- Após cada busca real na Scryfall, há delay de `1000ms`.

#### Tratamento de erro

- `429`: aguarda `Retry-After` ou 60 segundos por padrão e tenta mais uma vez.
- Após exceder o retry, lança erro com código `rate_limited`.
- Erros Scryfall viram `PreviewError` com código retornado.
- `not_found` vira mensagem amigável: `A carta "<nome>" nao foi encontrada na Scryfall.`

#### Campos mapeados

O sistema salva:

- `id` da Scryfall em `scryfall_id`;
- `oracle_id`;
- `name`;
- `lang`;
- `layout`;
- `type_line`;
- `mana_cost`;
- `cmc`;
- `oracle_text`;
- `colors`;
- `color_identity`;
- `set`;
- `collector_number`;
- `rarity`;
- URLs Scryfall;
- imagens;
- JSON bruto;
- faces em `card_faces`.

### 6.4 Evitar duplicidade de cartas

**Status:** implementado.

#### Como funciona

- A tabela `cards` tem índice único em `scryfall_id`.
- O repositório usa `prisma.card.upsert({ where: { scryfallId } })`.
- O sistema procura por nome antes de buscar na Scryfall.
- Uma mesma carta pode ser associada a múltiplos decks por `deck_cards`.

#### Pontos de atenção

- A busca local por nome pode retornar uma impressão específica já salva, não necessariamente a impressão desejada pelo usuário.
- Como a unicidade global é por `scryfall_id`, cartas com mesmo `oracle_id` mas impressões diferentes podem coexistir se forem resolvidas por IDs diferentes em evoluções futuras.
- O parser atual não permite o usuário escolher set ou collector number.

### 6.5 Diferenciar tipos de cartas durante importação/atualização

**Status:** implementado para as categorias principais.

O preview e a atualização diferenciam:

- cartas já existentes no banco (`resolutionSource: "database"`);
- cartas buscadas na Scryfall (`resolutionSource: "scryfall"`);
- cartas já existentes no deck (`existingInDeck`);
- cartas removidas (`removed`);
- cartas mantidas (`kept`);
- cartas adicionadas a partir do banco (`addedFromDatabase`);
- cartas adicionadas a partir da Scryfall (`addedFromScryfall`).

### 6.6 Consolidar quantidades

**Status:** implementado.

#### Parser

Linhas no formato:

```txt
4 Lightning Bolt
```

viram:

```json
{
  "quantity": 4,
  "name": "Lightning Bolt"
}
```

Linhas sem quantidade:

```txt
Sol Ring
```

assumem quantidade `1`.

#### Criação

Na criação, `createDeckCard` usa upsert por `(deckId, cardId, boardSection)` e, se o vínculo já existe, incrementa `quantity`.

#### Atualização

Na atualização, `consolidatePreviewCards` agrupa por `card.id`, soma quantidades e mantém a menor `inputOrder`.

#### Limitações

- Não há validação explícita para quantidade zero.
- O regex só reconhece inteiros positivos compostos por dígitos no início da linha.
- Não há tratamento para sideboard, commander, categorias ou linhas de comentário.

### 6.7 Geração de arquivo `.apkg`

**Status:** implementado.

#### Como o usuário solicita

No modo atualização, depois que o deck está salvo, validado e sem alterações pendentes, o usuário clica em:

```txt
Gerar arquivo .apkg
```

#### Endpoint

```txt
POST /api/decks/:deckId/generate
```

#### Fluxo técnico

1. Backend busca o deck.
2. Valida se existe e está ativo.
3. Busca `deck_cards` com `card` e `faces`.
4. Valida se todas as cartas têm imagens exportáveis.
5. Cria nova versão em `deck_versions`.
6. Cria exportação pendente em `anki_exports`.
7. Atualiza exportação para `processing`.
8. Para cada carta:
   - baixa art crop e imagem full;
   - registra mídia em `anki_media_files`;
   - monta HTML de frente e verso;
   - calcula GUID;
   - faz upsert em `anki_notes`;
   - adiciona nota ao payload.
9. Grava payload JSON em `backend/tmp`.
10. Chama `generate_apkg.py`.
11. Script gera arquivo em `backend/anki-generator/output`.
12. Backend marca exportação como `completed`.
13. Retorna `downloadUrl`.

#### Saída

```json
{
  "export": {
    "id": "uuid",
    "status": "completed",
    "apkgFilename": "meu-deck-uuid.apkg"
  },
  "downloadUrl": "/api/exports/<exportId>/download"
}
```

#### Como o usuário baixa

O frontend transforma a URL relativa em absoluta usando:

```ts
absoluteDownloadUrl(downloadUrl)
```

Exemplo:

```txt
http://localhost:3333/api
```

vira:

```txt
http://localhost:3333/api/exports/<exportId>/download
```

### 6.8 Preservação de progresso no Anki

**Status:** implementado parcialmente.

#### Implementado

- `decks.anki_deck_id` é persistido no banco e reutilizado nas exportações daquele deck.
- `decks.anki_model_id` é persistido e calculado por hash fixo.
- `anki_notes.anki_guid` é persistido.
- O GUID é calculado por:

```ts
magic-anki:${deckId}:${scryfallId}
```

Assim, se a mesma carta permanece no mesmo deck, o GUID permanece igual.

#### Parcial

O progresso tende a ser preservado para notas mantidas porque o Anki identifica a mesma nota pelo GUID. Porém:

- se o deck for excluído e recriado, o `deck.id` muda e o GUID muda;
- se uma carta sai do deck, o sistema deixa de enviá-la no novo `.apkg`, mas o pacote não é uma ordem explícita de exclusão no cliente Anki;
- não há AnkiConnect ou add-on para sincronização destrutiva no cliente;
- não há tabela com histórico detalhado de GUID por versão.

### 6.9 Listagem de decks

**Status:** implementado.

#### Endpoint

```txt
GET /api/decks
```

#### Repositório

`listDecks` busca:

```ts
where: { isActive: true },
orderBy: { createdAt: "desc" }
```

#### Frontend

No modo atualização, o frontend chama `listDecks()` e popula o `<select>`.

### 6.10 Remoção ou limpeza de decks

**Status:** implementado como exclusão física do deck.

#### Endpoint

```txt
DELETE /api/decks/:deckId
```

#### Comportamento real atual

O controller chama `deleteDeck`, que chama `deleteDeckRecord`.

`deleteDeckRecord`:

1. abre uma transação;
2. busca o deck;
3. falha se não existir ou não estiver ativo;
4. remove vínculos `deck_cards`;
5. apaga o registro em `decks`.

Pelas relações Prisma/migration, a exclusão do deck também remove em cascata registros dependentes como `anki_notes`, `deck_versions` e `anki_exports`.

#### Importante

- Cartas globais em `cards` permanecem no banco.
- Faces em `card_faces` permanecem porque dependem de `cards`.
- Mídias em `anki_media_files` dependem de `cards`, não de `decks`; elas permanecem.
- Arquivos físicos em `backend/tmp/media` e `.apkg` já gerados não são limpos por esse fluxo.
- Existe função `archiveDeck`/`deactivateDeck`, mas ela não é usada pelo endpoint atual.

---

## 7. Regras de Negócio

### Regras implementadas

| Regra | Implementação |
| --- | --- |
| Um novo deck precisa ter nome obrigatório. | Zod no frontend e backend. |
| A lista de cartas é obrigatória para preview/criação/atualização. | Zod no frontend e backend. |
| O sistema deve buscar no banco antes da Scryfall. | `resolveCardLine`. |
| O sistema deve evitar duplicidade global de cartas. | `cards.scryfall_id` único e upsert. |
| O sistema deve associar carta existente a novos decks. | `createDeckCard`. |
| O sistema deve impedir criação sem carta válida. | `createDeck`. |
| O sistema deve impedir criação se houver cartas inválidas. | `createDeck`. |
| O sistema deve impedir atualização sem carta válida. | `updateDeck`. |
| O sistema deve impedir atualização se houver cartas inválidas. | `updateDeck`. |
| O sistema deve consolidar quantidades por carta. | Upsert/incremento na criação; `consolidatePreviewCards` na atualização. |
| O sistema deve remover do deck cartas que saíram da nova lista. | `replaceDeckCards`. |
| O sistema não deve apagar do banco cartas removidas de um deck. | Remove `deck_cards`, não `cards`. |
| O sistema deve tratar cartas de múltiplas faces. | Salva `card_faces` e renderiza faces em HTML. |
| O sistema deve lidar com rate limit da Scryfall. | Um retry para HTTP 429. |
| O sistema deve retornar mensagens úteis para o frontend. | Mensagens em erros lançados/validações. |
| O sistema deve gerar `.apkg` apenas com deck ativo e com cartas. | `generateApkg`. |
| O sistema deve impedir exportação de carta sem imagem suficiente. | `hasExportableImage`. |

### Regras parcialmente implementadas

| Regra | Estado |
| --- | --- |
| O sistema deve manter identificadores estáveis para preservar progresso no Anki. | Mantém para deck existente e carta mantida. Não mantém se deck for excluído/recriado. |
| O sistema deve manter histórico e consistência de versões. | Cria `deck_versions` por exportação, mas sem diff detalhado. |
| O sistema deve atualizar decks existentes com rastreabilidade completa. | Retorna resumo da atualização, mas não persiste o resumo detalhado. |
| O sistema deve tratar MDFC, sagas e particularidades de layout. | Trata genericamente faces e imagens; não há regras específicas por layout. |

### Regras não encontradas

- Autenticação/autorização por usuário.
- Validação de quantidade mínima maior que zero.
- Validação de quantidade máxima.
- Parse de sideboard/commander.
- Seleção de impressão por set/collector number.
- Retry para download de imagens.
- Job assíncrono de exportação.
- Limpeza automática de arquivos temporários.
- Exclusão garantida de notas antigas no cliente Anki.

---

## 8. Modelagem do Banco de Dados

### Visão geral

O banco foi modelado para separar:

- usuário (`users`);
- deck (`decks`);
- carta global (`cards`);
- faces de carta (`card_faces`);
- vínculo deck-carta (`deck_cards`);
- nota Anki por deck/carta (`anki_notes`);
- mídia Anki por carta/face (`anki_media_files`);
- versões de exportação (`deck_versions`);
- exportações geradas (`anki_exports`).

### Tabela `users`

#### Objetivo

Representa usuários donos de decks. No código atual, não há autenticação: o sistema cria ou reutiliza um usuário padrão.

#### Campos

| Campo | Tipo Prisma/DB | Obrigatório | Chave/Restrição | Descrição |
| --- | --- | --- | --- | --- |
| `id` | `String @db.Uuid` | Sim | PK, UUID default | Identificador do usuário. |
| `name` | `String? @db.VarChar(120)` | Não | - | Nome amigável. |
| `email` | `String @db.VarChar(255)` | Sim | Único | Email usado como identidade. |
| `createdAt` | `DateTime @db.Timestamptz(6)` | Sim | default now | Criação. |
| `updatedAt` | `DateTime @db.Timestamptz(6)` | Sim | `@updatedAt` | Última atualização. |

#### Relações

- `users 1:N decks`.

#### Uso no sistema

`getOrCreateDefaultUser` lê `DEFAULT_USER_EMAIL` e `DEFAULT_USER_NAME`, faz upsert e usa esse usuário para criar decks.

#### Cuidados

Como não há autenticação, todos os decks pertencem ao usuário padrão do ambiente.

### Tabela `decks`

#### Objetivo

Representa um deck de estudo que pode ser exportado para Anki.

#### Campos

| Campo | Tipo | Obrigatório | Chave/Restrição | Descrição |
| --- | --- | --- | --- | --- |
| `id` | UUID | Sim | PK | Identificador interno. |
| `user_id` | UUID | Sim | FK `users.id` | Dono do deck. |
| `name` | varchar(180) | Sim | - | Nome do deck. |
| `description` | text | Não | - | Descrição opcional. |
| `anki_deck_id` | bigint | Sim | Único | ID do deck no Anki/genanki. |
| `anki_model_id` | bigint | Sim | - | ID do modelo de notas. |
| `is_active` | boolean | Sim | default true | Flag de ativo. |
| `created_at` | timestamptz | Sim | default now | Criação. |
| `updated_at` | timestamptz | Sim | `@updatedAt` | Atualização. |

#### Relações

- `decks N:1 users`.
- `decks 1:N deck_cards`.
- `decks 1:N anki_notes`.
- `decks 1:N deck_versions`.
- `decks 1:N anki_exports`.

#### Uso no sistema

- Criado por `createDeck`.
- Listado por `listDecks` apenas se `isActive = true`.
- Excluído fisicamente por `DELETE /api/decks/:deckId`.
- Usado para gerar `.apkg`.

#### Cuidados

`anki_deck_id` é estável após criação, mas gerado com `Date.now()`, portanto não é determinístico ao recriar um deck com mesmo nome.

### Tabela `cards`

#### Objetivo

Armazena a representação canônica local de uma carta retornada pela Scryfall.

#### Campos principais

| Campo | Tipo | Obrigatório | Chave/Restrição | Descrição |
| --- | --- | --- | --- | --- |
| `id` | UUID | Sim | PK | ID interno. |
| `scryfall_id` | UUID | Sim | Único | ID da impressão na Scryfall. |
| `oracle_id` | UUID | Não | - | ID Oracle da carta. |
| `name` | varchar(255) | Sim | - | Nome da carta. |
| `lang` | varchar(10) | Não | - | Idioma. |
| `layout` | varchar(50) | Não | - | Layout Scryfall. |
| `type_line` | text | Não | - | Linha de tipo. |
| `mana_cost` | varchar(80) | Não | - | Custo de mana. |
| `cmc` | decimal(6,2) | Não | - | Mana value/CMC. |
| `oracle_text` | text | Não | - | Texto Oracle. |
| `colors` | jsonb | Não | - | Cores. |
| `color_identity` | jsonb | Não | - | Identidade de cor. |
| `set_code` | varchar(20) | Não | - | Código da edição. |
| `collector_number` | varchar(40) | Não | - | Número de colecionador. |
| `rarity` | varchar(30) | Não | - | Raridade. |
| `scryfall_uri` | text | Não | - | URL pública. |
| `uri` | text | Não | - | URI API. |
| `image_small` | text | Não | - | Imagem pequena. |
| `image_normal` | text | Não | - | Imagem normal. |
| `image_large` | text | Não | - | Imagem grande. |
| `image_png` | text | Não | - | PNG. |
| `image_art_crop` | text | Não | - | Arte recortada. |
| `image_border_crop` | text | Não | - | Carta recortada com borda. |
| `raw_scryfall_json` | jsonb | Sim | - | JSON bruto da Scryfall. |
| `last_synced_at` | timestamptz | Não | - | Última sincronização. |
| `created_at` | timestamptz | Sim | default now | Criação. |
| `updated_at` | timestamptz | Sim | `@updatedAt` | Atualização. |

#### Relações

- `cards 1:N card_faces`.
- `cards 1:N deck_cards`.
- `cards 1:N anki_notes`.
- `cards 1:N anki_media_files`.

#### Uso no sistema

Cartas são salvas por `upsertCardFromScryfall` e reutilizadas por busca local de nome.

#### Cuidados

A busca por nome não usa índice único e pode encontrar uma carta homônima/variante existente. O identificador único real é `scryfall_id`.

### Tabela `card_faces`

#### Objetivo

Armazena faces de cartas com múltiplas faces, MDFCs, split cards ou layouts que retornam `card_faces` na Scryfall.

#### Campos

| Campo | Tipo | Obrigatório | Chave/Restrição | Descrição |
| --- | --- | --- | --- | --- |
| `id` | UUID | Sim | PK | ID interno. |
| `card_id` | UUID | Sim | FK `cards.id` | Carta dona da face. |
| `face_index` | int | Sim | Único com `card_id` | Ordem da face. |
| `name` | varchar(255) | Sim | - | Nome da face. |
| `mana_cost` | varchar(80) | Não | - | Custo da face. |
| `type_line` | text | Não | - | Tipo da face. |
| `oracle_text` | text | Não | - | Texto da face. |
| `colors` | jsonb | Não | - | Cores da face. |
| `power` | varchar(20) | Não | - | Poder. |
| `toughness` | varchar(20) | Não | - | Resistência. |
| `loyalty` | varchar(20) | Não | - | Lealdade. |
| imagens | text | Não | - | URLs de imagem por face. |
| `raw_face_json` | jsonb | Não | - | JSON bruto da face. |
| timestamps | timestamptz | Sim | - | Criação/atualização. |

#### Relações

- `card_faces N:1 cards` com `onDelete: Cascade`.
- `card_faces 1:N anki_media_files` opcional.

#### Uso no sistema

Durante exportação, se uma carta tem faces, o sistema exige imagem `large` ou `normal` para todas as faces e renderiza imagens de faces dentro de `<div class="multi-face">`.

### Tabela `deck_cards`

#### Objetivo

Representa a relação muitos-para-muitos entre decks e cartas, com dados adicionais de quantidade, seção e ordem.

#### Campos

| Campo | Tipo | Obrigatório | Chave/Restrição | Descrição |
| --- | --- | --- | --- | --- |
| `id` | UUID | Sim | PK | ID interno. |
| `deck_id` | UUID | Sim | FK `decks.id` | Deck. |
| `card_id` | UUID | Sim | FK `cards.id` | Carta. |
| `quantity` | int | Sim | default 1 | Quantidade. |
| `board_section` | varchar(30) | Sim | default `mainboard` | Seção do deck. |
| `input_order` | int | Não | - | Ordem na lista importada. |
| `original_input_name` | varchar(255) | Não | - | Nome digitado pelo usuário. |
| timestamps | timestamptz | Sim | - | Criação/atualização. |

#### Restrições

Índice único:

```txt
(deck_id, card_id, board_section)
```

#### Relações

- `deck_cards N:1 decks` com cascade ao excluir deck.
- `deck_cards N:1 cards` com restrição contra exclusão da carta.

#### Uso no sistema

É a composição oficial do deck no banco.

### Tabela `anki_notes`

#### Objetivo

Armazena a nota Anki gerada para uma combinação de deck e carta.

#### Campos

| Campo | Tipo | Obrigatório | Chave/Restrição | Descrição |
| --- | --- | --- | --- | --- |
| `id` | UUID | Sim | PK | ID interno. |
| `deck_id` | UUID | Sim | FK `decks.id` | Deck. |
| `card_id` | UUID | Sim | FK `cards.id` | Carta. |
| `anki_guid` | varchar(255) | Sim | Único | GUID usado pelo Anki. |
| `front_card_name` | text | Sim | - | Nome exibido na frente. |
| `front_art_html` | text | Sim | - | HTML da arte na frente. |
| `back_full_card_html` | text | Sim | - | HTML da carta completa no verso. |
| `tags` | jsonb | Não | - | Tags da nota. |
| timestamps | timestamptz | Sim | - | Criação/atualização. |

#### Restrições

- `anki_guid` único.
- `(deck_id, card_id)` único.

#### Uso no sistema

`upsertAnkiNote` atualiza ou cria notas durante geração `.apkg`.

#### Cuidados

Notas só são criadas/atualizadas durante exportação, não durante criação do deck.

### Tabela `anki_media_files`

#### Objetivo

Registra arquivos de mídia baixados para compor o pacote Anki.

#### Campos

| Campo | Tipo | Obrigatório | Chave/Restrição | Descrição |
| --- | --- | --- | --- | --- |
| `id` | UUID | Sim | PK | ID interno. |
| `card_id` | UUID | Sim | FK `cards.id` | Carta. |
| `card_face_id` | UUID | Não | FK `card_faces.id` | Face específica. |
| `media_kind` | varchar(40) | Sim | - | Tipo lógico: `art_crop`, `large`, `normal`. |
| `source_url` | text | Sim | - | URL original. |
| `filename` | varchar(255) | Sim | Único | Nome local/anexado ao Anki. |
| `mime_type` | varchar(80) | Não | - | Tipo MIME. |
| `file_size_bytes` | bigint | Não | - | Tamanho. |
| `sha256` | varchar(64) | Não | - | Hash do arquivo. |
| `downloaded_at` | timestamptz | Não | - | Data de download. |
| `created_at` | timestamptz | Sim | default now | Criação. |

#### Uso no sistema

Criada/atualizada quando `downloadMedia` baixa uma imagem que ainda não existe no filesystem.

#### Cuidados

Se o arquivo já existe localmente, `downloadMedia` retorna sem atualizar o banco.

### Tabela `deck_versions`

#### Objetivo

Registra versões sequenciais por deck para exportações.

#### Campos

| Campo | Tipo | Obrigatório | Chave/Restrição | Descrição |
| --- | --- | --- | --- | --- |
| `id` | UUID | Sim | PK | ID interno. |
| `deck_id` | UUID | Sim | FK `decks.id` | Deck. |
| `version_number` | int | Sim | Único com `deck_id` | Número sequencial. |
| `change_summary` | text | Não | - | Resumo da mudança. |
| `created_at` | timestamptz | Sim | default now | Criação. |

#### Uso no sistema

`nextDeckVersion` cria uma nova versão em cada geração `.apkg`, com `changeSummary = "Exportacao .apkg gerada"`.

#### Cuidados

Não há armazenamento detalhado de alterações entre versões.

### Tabela `anki_exports`

#### Objetivo

Registra tentativas de geração/exportação `.apkg`.

#### Campos

| Campo | Tipo | Obrigatório | Chave/Restrição | Descrição |
| --- | --- | --- | --- | --- |
| `id` | UUID | Sim | PK | ID da exportação. |
| `deck_id` | UUID | Sim | FK `decks.id` | Deck exportado. |
| `deck_version_id` | UUID | Não | FK `deck_versions.id` | Versão associada. |
| `status` | varchar(30) | Sim | default `pending` | `pending`, `processing`, `completed`, `failed`. |
| `apkg_filename` | varchar(255) | Não | - | Nome do arquivo. |
| `apkg_file_path` | text | Não | - | Caminho local. |
| `error_message` | text | Não | - | Erro de geração. |
| `generated_at` | timestamptz | Não | - | Conclusão. |
| timestamps | timestamptz | Sim | - | Criação/atualização. |

#### Uso no sistema

Usada para gerar download seguro em `GET /api/exports/:exportId/download`.

#### Cuidados

Não há endpoint de listagem de exportações. O download só funciona se `status = completed` e `apkg_file_path` existir.

---

## 9. DBML Oficial

DBML fiel ao schema Prisma/migration atual:

```dbml
// Projeto: Magic Anki Deck Generator
// Banco alvo: PostgreSQL
// Fonte: backend/prisma/schema.prisma

Table users {
  id uuid [pk]
  name varchar(120)
  email varchar(255) [not null, unique]
  created_at timestamptz [not null, default: `now()`]
  updated_at timestamptz [not null]
}

Table decks {
  id uuid [pk]
  user_id uuid [not null, ref: > users.id]
  name varchar(180) [not null]
  description text
  anki_deck_id bigint [not null, unique]
  anki_model_id bigint [not null]
  is_active boolean [not null, default: true]
  created_at timestamptz [not null, default: `now()`]
  updated_at timestamptz [not null]
}

Table cards {
  id uuid [pk]
  scryfall_id uuid [not null, unique]
  oracle_id uuid
  name varchar(255) [not null]
  lang varchar(10)
  layout varchar(50)
  type_line text
  mana_cost varchar(80)
  cmc numeric(6,2)
  oracle_text text
  colors jsonb
  color_identity jsonb
  set_code varchar(20)
  collector_number varchar(40)
  rarity varchar(30)
  scryfall_uri text
  uri text
  image_small text
  image_normal text
  image_large text
  image_png text
  image_art_crop text
  image_border_crop text
  raw_scryfall_json jsonb [not null]
  last_synced_at timestamptz
  created_at timestamptz [not null, default: `now()`]
  updated_at timestamptz [not null]
}

Table card_faces {
  id uuid [pk]
  card_id uuid [not null, ref: > cards.id]
  face_index int [not null]
  name varchar(255) [not null]
  mana_cost varchar(80)
  type_line text
  oracle_text text
  colors jsonb
  power varchar(20)
  toughness varchar(20)
  loyalty varchar(20)
  image_small text
  image_normal text
  image_large text
  image_png text
  image_art_crop text
  image_border_crop text
  raw_face_json jsonb
  created_at timestamptz [not null, default: `now()`]
  updated_at timestamptz [not null]

  indexes {
    (card_id, face_index) [unique]
  }
}

Table deck_cards {
  id uuid [pk]
  deck_id uuid [not null, ref: > decks.id]
  card_id uuid [not null, ref: > cards.id]
  quantity int [not null, default: 1]
  board_section varchar(30) [not null, default: 'mainboard']
  input_order int
  original_input_name varchar(255)
  created_at timestamptz [not null, default: `now()`]
  updated_at timestamptz [not null]

  indexes {
    (deck_id, card_id, board_section) [unique]
  }
}

Table anki_notes {
  id uuid [pk]
  deck_id uuid [not null, ref: > decks.id]
  card_id uuid [not null, ref: > cards.id]
  anki_guid varchar(255) [not null, unique]
  front_card_name text [not null]
  front_art_html text [not null]
  back_full_card_html text [not null]
  tags jsonb
  created_at timestamptz [not null, default: `now()`]
  updated_at timestamptz [not null]

  indexes {
    (deck_id, card_id) [unique]
  }
}

Table anki_media_files {
  id uuid [pk]
  card_id uuid [not null, ref: > cards.id]
  card_face_id uuid [ref: > card_faces.id]
  media_kind varchar(40) [not null]
  source_url text [not null]
  filename varchar(255) [not null, unique]
  mime_type varchar(80)
  file_size_bytes bigint
  sha256 varchar(64)
  downloaded_at timestamptz
  created_at timestamptz [not null, default: `now()`]
}

Table deck_versions {
  id uuid [pk]
  deck_id uuid [not null, ref: > decks.id]
  version_number int [not null]
  change_summary text
  created_at timestamptz [not null, default: `now()`]

  indexes {
    (deck_id, version_number) [unique]
  }
}

Table anki_exports {
  id uuid [pk]
  deck_id uuid [not null, ref: > decks.id]
  deck_version_id uuid [ref: > deck_versions.id]
  status varchar(30) [not null, default: 'pending']
  apkg_filename varchar(255)
  apkg_file_path text
  error_message text
  generated_at timestamptz
  created_at timestamptz [not null, default: `now()`]
  updated_at timestamptz [not null]
}
```

### Explicação das relações

- `users -> decks`: cada deck pertence a um usuário.
- `decks -> deck_cards -> cards`: composição de deck em relação muitos-para-muitos.
- `cards -> card_faces`: uma carta pode ter zero ou mais faces.
- `decks/cards -> anki_notes`: uma nota é específica para o par deck/carta.
- `cards/card_faces -> anki_media_files`: mídias pertencem à carta e opcionalmente a uma face.
- `decks -> deck_versions -> anki_exports`: exportações podem ser associadas a versões sequenciais.

### Tabelas centrais

- `decks`
- `cards`
- `deck_cards`

### Tabelas auxiliares

- `users`
- `card_faces`
- `anki_notes`
- `anki_media_files`
- `deck_versions`
- `anki_exports`

### Riscos de inconsistência

- `deck_versions` é criado antes da geração ser concluída; se a geração falhar, a versão continua existindo.
- `anki_media_files` pode ficar sem arquivo físico se a pasta temporária for limpa manualmente.
- Arquivos `.apkg` podem existir sem registro se forem criados fora do fluxo.
- Registros `anki_exports` podem apontar para arquivos que foram apagados.
- `is_active` existe, mas o endpoint atual de exclusão remove fisicamente o deck.

---

## 10. API do Backend

Base URL:

```txt
http://localhost:3333/api
```

### GET /api/health

#### Descrição

Healthcheck simples da API.

#### Resposta de sucesso

```json
{
  "ok": true
}
```

### GET /api/decks

#### Descrição

Lista decks ativos.

#### Controller

`listDecksController` em `backend/src/controllers/deckController.ts`.

#### Resposta de sucesso

```json
[
  {
    "id": "uuid",
    "userId": "uuid",
    "name": "Deck",
    "description": null,
    "ankiDeckId": "1234567890",
    "ankiModelId": "1234567890",
    "isActive": true,
    "createdAt": "2026-06-03T00:00:00.000Z",
    "updatedAt": "2026-06-03T00:00:00.000Z"
  }
]
```

#### Regras aplicadas

- Retorna apenas `isActive = true`.
- Ordena por criação descendente.
- Converte BigInt para string em `ankiDeckId` e `ankiModelId`.

### POST /api/decks/preview

#### Descrição

Valida uma lista de cartas para criação de deck.

#### Body

```json
{
  "cardList": "1 Sol Ring\n1 Arcane Signet"
}
```

#### Resposta de sucesso

```json
{
  "cards": [
    {
      "quantity": 1,
      "inputOrder": 1,
      "originalInputName": "Sol Ring",
      "resolutionSource": "database",
      "card": {
        "id": "uuid",
        "scryfallId": "uuid",
        "name": "Sol Ring",
        "faces": []
      }
    }
  ],
  "errors": [],
  "summary": {
    "total": 1,
    "existingInDeck": 0,
    "existingInDatabase": 1,
    "newFromScryfall": 0,
    "invalid": 0,
    "removed": 0
  }
}
```

#### Erro de validação

```json
{
  "message": "Lista de cartas e obrigatoria."
}
```

#### Observação técnica importante

Apesar do nome `preview`, este endpoint pode persistir cartas novas no banco ao consultar a Scryfall.

### POST /api/decks

#### Descrição

Cria deck novo a partir de nome, descrição e lista de cartas.

#### Body

```json
{
  "name": "Nome do deck",
  "description": "Opcional",
  "cardList": "1 Sol Ring\n1 Arcane Signet"
}
```

#### Resposta de sucesso

Status: `201`.

```json
{
  "deck": {
    "id": "uuid",
    "name": "Nome do deck",
    "description": "Opcional",
    "ankiDeckId": "1234567890",
    "ankiModelId": "1234567890"
  },
  "preview": {
    "cards": [],
    "errors": [],
    "summary": {}
  }
}
```

#### Regras aplicadas

- Nome obrigatório.
- Lista obrigatória.
- Não cria deck sem cartas válidas.
- Não cria deck se houver cartas inválidas.
- Cria usuário padrão se necessário.
- Cria vínculos em `deck_cards`.

### GET /api/decks/:deckId

#### Descrição

Busca detalhes de um deck ativo, incluindo lista textual reconstruída e preview.

#### Params

| Param | Descrição |
| --- | --- |
| `deckId` | UUID do deck. |

#### Resposta de sucesso

```json
{
  "deck": {
    "id": "uuid",
    "name": "Deck",
    "ankiDeckId": "1234567890",
    "ankiModelId": "1234567890"
  },
  "cardList": "4 Lightning Bolt\n1 Sol Ring",
  "preview": {
    "cards": [],
    "errors": [],
    "summary": {
      "total": 2,
      "existingInDeck": 2,
      "existingInDatabase": 0,
      "newFromScryfall": 0,
      "invalid": 0,
      "removed": 0
    }
  }
}
```

#### Erro

Status: `404`.

```json
{
  "message": "Deck nao encontrado."
}
```

### POST /api/decks/:deckId/preview

#### Descrição

Valida uma nova lista contra a composição atual do deck selecionado.

#### Body

```json
{
  "cardList": "4 Lightning Bolt\n1 Sol Ring"
}
```

#### Resposta

Mesmo formato de `POST /api/decks/preview`, com `summary` calculado em relação ao deck existente.

#### Regras aplicadas

- Deck precisa existir e estar ativo.
- Lista precisa ser obrigatória.
- Preview classifica existentes no deck, existentes no banco, novas da Scryfall, inválidas e removidas.

### PUT /api/decks/:deckId

#### Descrição

Atualiza a composição de cartas de um deck.

#### Body

```json
{
  "cardList": "4 Lightning Bolt\n1 Sol Ring"
}
```

#### Resposta de sucesso

```json
{
  "deck": {
    "id": "uuid",
    "name": "Deck",
    "ankiDeckId": "1234567890",
    "ankiModelId": "1234567890"
  },
  "preview": {
    "cards": [],
    "errors": [],
    "summary": {}
  },
  "changes": {
    "kept": 1,
    "addedFromDatabase": 1,
    "addedFromScryfall": 0,
    "removed": [
      {
        "cardId": "uuid",
        "name": "Counterspell",
        "quantity": 2
      }
    ]
  }
}
```

#### Regras aplicadas

- Deck precisa existir e estar ativo.
- A nova lista substitui a composição anterior.
- Remove vínculos que não aparecem mais.
- Remove notas locais de cartas removidas.
- Não apaga cartas globais.
- Mantém `anki_deck_id` e `anki_model_id`.

### DELETE /api/decks/:deckId

#### Descrição

Exclui fisicamente um deck ativo.

#### Resposta de sucesso

```json
{
  "id": "uuid",
  "name": "Deck removido",
  "ankiDeckId": "1234567890",
  "ankiModelId": "1234567890"
}
```

#### Regras aplicadas

- Deck precisa existir e estar ativo.
- Remove `deck_cards` explicitamente.
- Apaga `decks`.
- Cascatas removem registros dependentes ligados ao deck.
- Cartas globais permanecem.

#### Observação

O código mantém uma função `archiveDeck`, mas a rota atual usa exclusão física.

### POST /api/decks/:deckId/generate

#### Descrição

Gera arquivo `.apkg` para um deck.

#### Body

O frontend envia `{}`; o backend não usa campos do body.

```json
{}
```

#### Resposta de sucesso

Status: `201`.

```json
{
  "export": {
    "id": "uuid",
    "deckId": "uuid",
    "status": "completed",
    "apkgFilename": "meu-deck-uuid.apkg"
  },
  "downloadUrl": "/api/exports/<exportId>/download"
}
```

#### Erros possíveis

- Deck não encontrado.
- Deck arquivado.
- Deck sem cartas.
- Carta sem imagem suficiente.
- Erro ao baixar imagem.
- Erro no script Python.
- Resposta inválida do script Python.

### GET /api/exports/:exportId/download

#### Descrição

Faz download do `.apkg` gerado.

#### Regras de segurança

- Busca `anki_exports` por ID.
- Exige `status = completed`.
- Exige `apkgFilePath`.
- Resolve o caminho absoluto.
- Verifica se o caminho começa dentro de `backend/anki-generator/output`.
- Retorna `403` se o path for inválido.
- Usa `Content-Disposition` com nome do arquivo.

#### Erro

```json
{
  "message": "Exportacao nao encontrada ou ainda nao concluida."
}
```

ou:

```json
{
  "message": "Caminho de exportacao invalido."
}
```

---

## 11. Integração com a Scryfall

### Finalidade

A Scryfall é a fonte externa usada para resolver nomes de cartas e obter metadados/imagens.

### Endpoint usado

```txt
GET https://api.scryfall.com/cards/named?fuzzy=<nome>
```

### Headers

```txt
Accept: application/json
User-Agent: magic-anki-deck-generator/0.1
```

### Estratégia de busca

1. Recebe nome da lista.
2. Aplica `trim()`.
3. Busca no banco por `name equals`, case-insensitive.
4. Se existir, usa banco.
5. Se não existir, busca na Scryfall com `fuzzy`.
6. Salva resposta no banco.
7. Salva faces, se existirem.

### Normalização

O sistema não faz normalização avançada de nomes além de `trim()` e lower-case para cache local da mesma importação.

### Imagens

Para cartas sem `card_faces`, imagens vêm de `image_uris` da carta.

Para cartas com `card_faces`, imagens vêm de `face.image_uris`.

Campos mapeados:

- `small`
- `normal`
- `large`
- `png`
- `art_crop`
- `border_crop`

### Múltiplas faces

Se a Scryfall retorna `card_faces`, cada face é salva em `card_faces` com `faceIndex = index + 1`.

Na geração:

- frente usa `imageArtCrop` de cada face, quando disponível;
- verso usa `imageLarge` ou `imageNormal` de cada face;
- as imagens são agrupadas em `<div class="multi-face">`.

### Rate limit

O sistema possui duas proteções:

- delay fixo de 1 segundo após cada busca real na Scryfall;
- retry único para HTTP 429 respeitando `Retry-After`.

### Retry

Apenas 429 tem retry. Outros erros retornados pela Scryfall geram `ScryfallLookupError`.

### Riscos

- Busca fuzzy pode resolver carta diferente da intenção do usuário.
- A Scryfall pode alterar dados/imagens.
- Falha de rede impacta preview/criação/atualização.
- Rate limit pode tornar importações grandes lentas.
- O preview grava cartas novas no banco, mesmo que o usuário não crie/salve o deck depois.

---

## 12. Geração de `.apkg` e Integração com Anki

### O que é `.apkg`

`.apkg` é o formato de pacote exportável/importável do Anki. Ele pode conter decks, notas, modelos e arquivos de mídia.

### Por que o sistema usa `.apkg`

O `.apkg` permite que o usuário importe o deck no Anki Desktop ou AnkiDroid sem depender de integração direta em tempo real.

### Backend: preparação

`generateApkg` em `backend/src/services/ankiService.ts`:

- valida deck;
- busca cartas;
- valida imagens;
- cria versão/exportação;
- baixa mídia;
- cria HTML;
- cria/upserta nota;
- grava payload JSON;
- chama Python.

### Payload enviado ao Python

Formato conceitual:

```json
{
  "deck": {
    "id": "uuid",
    "name": "Deck",
    "ankiDeckId": "1234567890",
    "ankiModelId": "1234567890"
  },
  "notes": [
    {
      "guid": "magic-anki:<deckId>:<scryfallId>",
      "cardName": "Sol Ring",
      "frontArtHtml": "<img src=\"...\">",
      "backFullCardHtml": "<img src=\"...\">",
      "tags": ["magic", "mtg"]
    }
  ],
  "mediaFiles": [
    {
      "filename": "uuid-full.jpg",
      "path": "/absolute/path/to/file.jpg"
    }
  ]
}
```

### Python: modelo Anki

O script cria:

```py
genanki.Model(
    int(deck_data["ankiModelId"]),
    "Magic Anki Card Model",
    fields=[
        {"name": "CardName"},
        {"name": "FrontArtHtml"},
        {"name": "BackFullCardHtml"},
    ],
    templates=[...],
    css=CARD_CSS,
)
```

### Campos

- `CardName`: nome da carta ou nomes das faces.
- `FrontArtHtml`: HTML de arte para frente.
- `BackFullCardHtml`: HTML da carta completa para verso.

### Template de frente

Mostra:

- `<h2>{{CardName}}</h2>`;
- arte em `.front-art`.

### Template de verso

Mostra:

- HTML da carta completa em `.full-card`.

### CSS

Define:

- fundo escuro;
- texto claro;
- layout centralizado;
- imagens com largura máxima;
- múltiplas faces lado a lado com quebra de linha.

### Notas

O script usa `StableGuidNote`, que sobrescreve:

```py
@property
def guid(self):
    return self.stable_guid
```

Isso é essencial para preservar o identificador da nota no Anki.

### Mídias

O script recebe paths locais e faz:

```py
package.media_files = media_paths
```

Somente paths existentes são incluídos.

### Nome do arquivo

```py
filename = f"{slugify(deck_data['name'])}-{deck_data['id']}.apkg"
```

### Tratamento de cartas normais

Para carta sem faces:

- frente: `imageArtCrop`, se existir;
- verso: `imageLarge` ou `imageNormal`;
- nome: `card.name`.

### Tratamento de múltiplas faces

Para carta com faces:

- frente: art crop de cada face;
- verso: imagem large/normal de cada face;
- nome: nomes das faces unidos por ` // `.

### Impacto no progresso do Anki

Cartas mantidas no mesmo deck geram o mesmo GUID:

```txt
magic-anki:<deckId>:<scryfallId>
```

Isso permite que o Anki reconheça a nota como já existente. Porém, a preservação depende do comportamento do importador do Anki e não resolve remoção automática de notas antigas.

---

## 13. Fluxos Principais do Sistema

### 13.1 Criar novo deck

1. Frontend inicia em modo `create`.
2. Usuário informa nome e lista.
3. Frontend valida com `deckFormSchema`.
4. Frontend chama `POST /api/decks/preview`.
5. Backend usa `parseCardList`.
6. Backend chama `previewCards`.
7. Cada carta é resolvida no banco ou Scryfall.
8. Backend retorna preview.
9. Frontend exige preview válido e sem erros.
10. Frontend chama `POST /api/decks`.
11. Backend cria usuário padrão.
12. Backend calcula `ankiDeckId` e `ankiModelId`.
13. Backend cria deck.
14. Backend cria vínculos.
15. Frontend seleciona o deck criado.

### 13.2 Atualizar deck existente

1. Usuário escolhe modo `update`.
2. Frontend lista decks.
3. Frontend carrega detalhes do deck selecionado.
4. Usuário altera lista.
5. Frontend valida seleção e lista.
6. Frontend chama preview de atualização.
7. Backend compara nova lista com deck atual.
8. Frontend mostra resumo.
9. Usuário salva.
10. Backend consolida duplicatas.
11. Backend remove vínculos obsoletos.
12. Backend upserta vínculos finais.
13. Backend retorna resumo de mudanças.

### 13.3 Buscar cartas

1. Parser quebra lista por linhas.
2. Linhas vazias são descartadas.
3. Quantidade inicial é lida por regex.
4. Nome é extraído.
5. `previewCards` percorre as linhas sequencialmente.
6. Usa cache em memória por nome normalizado durante a mesma importação.
7. Busca local por nome case-insensitive.
8. Se não achar, busca fuzzy na Scryfall.
9. Se achar, salva/atualiza carta e faces.
10. Se falhar, registra erro por linha.

### 13.4 Associar carta existente a deck novo

1. `findCardByNameInDatabase` encontra carta.
2. `PreviewCard.resolutionSource` fica `database`.
3. `createDeck` cria deck.
4. `createDeckCard` faz upsert em `deck_cards`.
5. Nenhuma chamada Scryfall é feita para essa carta.

### 13.5 Gerar `.apkg`

1. Usuário clica em gerar.
2. Frontend chama `POST /api/decks/:deckId/generate`.
3. Backend valida deck.
4. Backend valida imagens.
5. Backend cria versão/exportação.
6. Backend baixa mídia.
7. Backend cria notas.
8. Backend escreve payload.
9. Backend chama Python.
10. Python gera `.apkg`.
11. Backend marca exportação como concluída.
12. Frontend exibe link.
13. Usuário baixa arquivo.

### 13.6 Importar pacote no AnkiDroid

Fluxo fora do código, mas esperado pelo produto:

1. Usuário transfere ou baixa o `.apkg` no dispositivo.
2. Usuário abre o arquivo no AnkiDroid.
3. AnkiDroid importa deck, modelo, notas e mídias.
4. Notas com GUID já conhecido devem ser tratadas como atualizações.
5. Novas notas são adicionadas.

### 13.7 Preservar progresso após atualização

1. Usuário atualiza deck mantendo algumas cartas.
2. `deck.id` permanece o mesmo.
3. `card.scryfallId` permanece o mesmo.
4. GUID calculado permanece igual.
5. Novo `.apkg` contém nota com mesmo GUID.
6. O Anki tende a atualizar a nota existente preservando progresso.
7. Cartas removidas deixam de ser exportadas, mas a remoção dentro do cliente Anki não é garantida apenas pelo `.apkg`.

---

## 14. Validações e Tratamento de Erros

### Validações no frontend

#### Criação

```ts
deckName: z.string().trim().min(1)
description: z.string().trim().optional()
cardList: z.string().trim().min(1)
```

#### Atualização

```ts
selectedDeckId: z.string().trim().min(1)
cardList: z.string().trim().min(1)
```

#### Estados de botão

O frontend impede:

- criar sem preview válido;
- salvar sem lista alterada validada;
- gerar `.apkg` com alterações pendentes;
- excluir sem deck selecionado.

### Validações no backend

#### Criação

```ts
name: z.string().trim().min(1)
description: z.string().optional()
cardList: z.string().trim().min(1)
```

#### Atualização

```ts
cardList: z.string().trim().min(1)
```

### Erros de conexão com backend

Frontend retorna:

```txt
Nao foi possivel conectar ao backend.
```

### CORS

Configurado em `backend/src/server.ts`:

```ts
origin: process.env.FRONTEND_URL || "http://localhost:5173"
```

Se `FRONTEND_URL` não corresponder à origem real, o navegador bloqueará requests.

### Erros Scryfall

- `not_found`: mensagem amigável por carta.
- `rate_limited`: mensagem de aguarde/tente novamente.
- demais códigos: mensagem da Scryfall quando disponível.

### Erros Python/genanki

Se o processo Python sai com código diferente de zero, o backend rejeita com stderr ou mensagem:

```txt
Gerador Python finalizou com codigo <code>.
```

Se stdout não for JSON válido:

```txt
Resposta invalida do gerador Python: <stdout>
```

### Erros de banco

Não há mapeamento específico de erros Prisma para status HTTP. Em geral caem no handler global e retornam `500`.

### Validações necessárias não implementadas

- Quantidade maior que zero.
- Tamanho máximo de lista por regra de negócio.
- UUID válido para `deckId` antes de consultar Prisma.
- Validação de path/arquivo físico antes de salvar exportação concluída além do retorno Python.
- Tratamento específico para erro Prisma conhecido.
- Sanitização/validação de HTML gerado além do escape de nomes/alt.

---

## 15. Configuração de Ambiente

### Pré-requisitos

- Node.js 20+.
- npm.
- PostgreSQL 17 conforme README.
- Python 3.10+.
- `genanki==0.13.1`.

### Instalação

```bash
npm install --prefix backend
npm install --prefix frontend
pip install -r backend/anki-generator/requirements.txt
```

### Configurar backend

Criar `backend/.env` com base em `backend/.env.example`:

```env
DATABASE_URL="postgresql://postgres:postgres@localhost:5432/magic_anki_generator?schema=public"
PORT=3333
FRONTEND_URL="http://localhost:5173"
PYTHON_BIN="python"
DEFAULT_USER_EMAIL="demo@magic-anki.local"
DEFAULT_USER_NAME="Demo User"
```

### Configurar frontend

Criar `frontend/.env` com base em `frontend/.env.example`:

```env
VITE_API_URL="http://localhost:3333/api"
```

### Gerar Prisma Client

```bash
npm --prefix backend run prisma:generate
```

### Criar banco e rodar migration

```bash
npm --prefix backend run db:setup
```

Esse comando:

1. roda `db:create`;
2. cria o banco se não existir;
3. roda `prisma migrate dev -- --name init`.

### Iniciar backend

```bash
npm run dev:backend
```

### Iniciar frontend

```bash
npm run dev:frontend
```

### Testar healthcheck

```bash
curl http://localhost:3333/api/health
```

Resposta esperada:

```json
{
  "ok": true
}
```

### Testar geração `.apkg`

1. Criar deck pelo frontend.
2. Gerar `.apkg`.
3. Verificar arquivo em:

```txt
backend/anki-generator/output/
```

4. Baixar pelo link do frontend.
5. Importar no Anki/AnkiDroid.

---

## 16. Variáveis de Ambiente

### Backend

| Variável | Onde é usada | Obrigatória | Exemplo seguro | Descrição |
| --- | --- | --- | --- | --- |
| `DATABASE_URL` | Prisma, `ensureDatabase.mjs` | Sim | `postgresql://postgres:postgres@localhost:5432/magic_anki_generator?schema=public` | URL de conexão PostgreSQL. |
| `PORT` | `server.ts` | Não | `3333` | Porta HTTP do backend. |
| `FRONTEND_URL` | CORS em `server.ts` | Não | `http://localhost:5173` | Origem liberada para CORS. |
| `PYTHON_BIN` | `ankiService.ts` | Não | `python` ou `python3` | Binário Python usado no `spawn`. |
| `DEFAULT_USER_EMAIL` | `userRepository.ts` | Não | `demo@magic-anki.local` | Email do usuário padrão. |
| `DEFAULT_USER_NAME` | `userRepository.ts` | Não | `Demo User` | Nome do usuário padrão. |

### Frontend

| Variável | Onde é usada | Obrigatória | Exemplo seguro | Descrição |
| --- | --- | --- | --- | --- |
| `VITE_API_URL` | `frontend/src/services/api.ts` | Não | `http://localhost:3333/api` | Base URL da API. |

### Segurança

Não versionar `.env`. O `.gitignore` já ignora `.env`.

---

## 17. Scripts e Comandos Úteis

### Raiz do projeto

```bash
npm run dev:backend
npm run dev:frontend
npm run build
```

### Backend

```bash
npm --prefix backend run dev
npm --prefix backend run build
npm --prefix backend run start
npm --prefix backend run db:create
npm --prefix backend run db:setup
npm --prefix backend run prisma:generate
npm --prefix backend run prisma:migrate
npm --prefix backend run prisma:studio
```

### Frontend

```bash
npm --prefix frontend run dev
npm --prefix frontend run build
npm --prefix frontend run preview
```

### Python

```bash
pip install -r backend/anki-generator/requirements.txt
```

Comando direto do gerador, útil para debug quando já existe payload:

```bash
python backend/anki-generator/generate_apkg.py backend/tmp/arquivo-payload.json --output-dir backend/anki-generator/output
```

### Testes

Não foram encontrados scripts de teste em `package.json`.

---

## 18. Estado Atual da Implementação

### Implementado

- Backend Express funcional.
- Frontend React funcional.
- Prisma + PostgreSQL modelados.
- Migration inicial.
- DBML existente.
- Preview de cartas.
- Busca local antes da Scryfall.
- Busca fuzzy na Scryfall.
- Persistência de cartas/faces.
- Criação de decks.
- Atualização de composição.
- Remoção física de decks.
- Listagem de decks.
- Geração `.apkg`.
- Download de exportação.
- Registro de notas/mídias/exportações/versões.
- GUID estável para cartas mantidas no mesmo deck.

### Parcialmente implementado

- Preservação de progresso no Anki: boa base por GUID, mas sem sincronização destrutiva.
- Histórico de versões: tabela existe, mas sem diff detalhado nem tela.
- Tratamento de cartas especiais: genérico por faces, sem regras de layout.
- Erros: mensagens existem, mas status HTTP de regra de negócio frequentemente vira `500`.
- Exclusão/arquivamento: há função de arquivamento, mas rota atual apaga fisicamente.

### Planejado ou esperado, mas não encontrado

- Autenticação.
- Multiusuário real.
- Testes automatizados.
- Observabilidade/log estruturado.
- Fila de exportação.
- Upload/importação de arquivos.
- Integração AnkiConnect.
- Limpeza de arquivos temporários.
- Página de histórico de exportações.
- Seleção de set/edição/collector number.
- Separação de sideboard.

### Riscos e débitos técnicos

- Preview tem efeito colateral de escrita no banco.
- `anki_deck_id` usa `Date.now()`; estável apenas depois de persistido.
- `DELETE` apaga fisicamente o deck, apesar de existir `is_active`.
- Handler global converte erros de negócio em `500`.
- Importações grandes podem demorar por delay/retry síncrono.
- Geração `.apkg` ocorre na requisição HTTP.
- Falha durante exportação pode deixar versão criada com exportação `failed`.
- Arquivos temporários não são removidos.
- Não há testes de parser, resolução, atualização, exportação e GUID.

### Pontos que precisam de teste manual

- Criar deck com cartas válidas.
- Criar deck com carta inválida.
- Atualizar deck removendo cartas.
- Atualizar deck alterando quantidades.
- Atualizar deck com cartas já existentes no banco.
- Gerar `.apkg` com carta normal.
- Gerar `.apkg` com carta de múltiplas faces.
- Importar `.apkg` no AnkiDroid.
- Reimportar `.apkg` após atualização e verificar progresso.
- Excluir deck e verificar preservação de `cards`.

---

## 19. Riscos Técnicos e Recomendações

### Prioridade Alta

| Risco/Recomendação | Detalhe |
| --- | --- |
| Corrigir status HTTP de erros de negócio | Erros como deck não encontrado em serviços podem virar `500`; criar classe de erro com status. |
| Decidir exclusão física vs arquivamento | O schema tem `is_active`, mas `DELETE` apaga o deck. Para preservar histórico, preferir soft delete. |
| Adicionar testes automatizados críticos | Parser, resolução de cartas, update de deck, GUID e geração de payload. |
| Tornar exportação assíncrona ou robusta | Geração e download de imagens dentro da requisição pode causar timeout. |
| Documentar e testar preservação de progresso no Anki | Criar cenário manual/automatizado com reimportação. |
| Evitar efeitos colaterais no preview ou aceitá-los formalmente | Preview salva cartas novas. Isso precisa ser regra consciente ou refatorado. |
| Validar quantidades | Impedir `0 Carta` e quantidades absurdas. |

### Prioridade Média

| Risco/Recomendação | Detalhe |
| --- | --- |
| Melhorar identificação de cartas | Permitir set/collector number ou busca exata quando necessário. |
| Persistir diff de atualização | Usar `deck_versions` com resumo real de adicionadas/removidas. |
| Criar endpoint/lista de exportações | Aproveitar `anki_exports`. |
| Limpar arquivos temporários | Payloads e mídias podem crescer indefinidamente. |
| Retry para download de imagens | Falhas transitórias derrubam exportação. |
| Melhorar tratamento de rate limit | Importações grandes podem ficar lentas e bloquear requisição. |
| Separar services em transações mais explícitas | Criação de deck e vínculos poderia ser atômica. |

### Prioridade Baixa

| Risco/Recomendação | Detalhe |
| --- | --- |
| Melhorar README | Incluir rotas, fluxos e troubleshooting. |
| Criar fixtures de cartas | Facilitar testes offline. |
| Adicionar lint/format | Padronizar estilo. |
| Criar tela de histórico | Mostrar exportações e versões. |
| Internacionalização de mensagens | Hoje mensagens estão fixas em português sem camada i18n. |

---

## 20. Critérios de Aceite

### Criação

- Ao importar um deck novo com nome e cartas válidas, o sistema deve criar registro em `decks`.
- Ao criar deck, deve criar vínculos em `deck_cards` com quantidades corretas.
- Ao informar nome vazio, o sistema deve impedir criação.
- Ao informar lista vazia, o sistema deve impedir preview/criação.
- Ao informar carta inválida, o sistema deve exibir erro e impedir criação.

### Busca e duplicidade

- Ao importar carta já existente no banco, o sistema não deve chamar Scryfall para essa carta.
- Ao importar carta nova, o sistema deve buscar na Scryfall e salvar em `cards`.
- Ao importar a mesma carta repetida, a quantidade final deve ser consolidada.
- A tabela `cards` não deve ter duplicatas com mesmo `scryfall_id`.

### Atualização

- Ao atualizar um deck, cartas mantidas devem continuar em `deck_cards`.
- Cartas removidas da lista devem sair de `deck_cards`.
- Cartas removidas de um deck não devem ser apagadas de `cards`.
- Quantidades alteradas devem ser refletidas em `deck_cards.quantity`.
- O endpoint deve retornar resumo de mantidas, adicionadas e removidas.

### Exportação `.apkg`

- Ao gerar `.apkg`, deve ser criado registro em `deck_versions`.
- Ao gerar `.apkg`, deve ser criado registro em `anki_exports`.
- Ao gerar `.apkg`, o arquivo deve existir em `backend/anki-generator/output`.
- O download deve retornar o arquivo correto.
- O `.apkg` deve ser importável no AnkiDroid.
- Cartas normais devem exibir arte na frente e imagem completa no verso.
- Cartas com múltiplas faces devem exibir faces corretamente.

### Preservação de progresso

- Ao gerar `.apkg` de um deck atualizado, cartas mantidas devem preservar GUID.
- Cartas novas devem receber GUID novo.
- Cartas removidas não devem ser incluídas no novo `.apkg`.
- A documentação deve deixar claro que o `.apkg` não garante remoção automática de notas antigas no cliente Anki.

### Exclusão

- Ao excluir deck, o registro de deck deve ser removido pelo comportamento atual.
- Cartas globais devem permanecer.
- O deck excluído não deve aparecer em `GET /api/decks`.

### Erros

- Erros da Scryfall devem aparecer de forma compreensível no frontend.
- Falha de conexão com backend deve exibir mensagem compreensível.
- Falha no Python/genanki deve marcar exportação como `failed`.

---

## 21. Glossário Técnico

**Frontend:** parte visual da aplicação, executada no navegador. Neste projeto é React + Vite.

**Backend:** API no servidor, responsável por regras de negócio, banco, Scryfall e geração `.apkg`.

**API:** interface HTTP usada pelo frontend para conversar com o backend.

**ORM:** ferramenta que mapeia tabelas do banco para objetos/código. Aqui é Prisma.

**Prisma:** ORM usado para acessar PostgreSQL e versionar schema/migrations.

**Migration:** arquivo que altera/cria estrutura do banco de dados de forma versionada.

**PostgreSQL:** banco relacional usado pelo sistema.

**Tabela:** estrutura do banco que armazena registros de um tipo.

**Chave primária:** identificador único principal de uma linha.

**Chave estrangeira:** campo que referencia uma linha em outra tabela.

**Relação muitos-para-muitos:** relação onde vários decks podem ter várias cartas, implementada por `deck_cards`.

**Scryfall:** API pública de cartas de Magic: The Gathering.

**Anki:** aplicativo de repetição espaçada usado para estudo.

**AnkiDroid:** versão Android do Anki.

**`.apkg`:** pacote Anki contendo deck, notas, modelos e mídia.

**genanki:** biblioteca Python usada para gerar pacotes Anki.

**GUID:** identificador global da nota Anki. Usado para o Anki reconhecer notas existentes.

**Deck:** no sistema, conjunto de cartas a estudar; no Anki, conjunto de notas/cartões.

**Card:** no domínio Magic, uma carta; no Anki, pode significar o cartão gerado a partir de uma nota.

**Nota do Anki:** registro com campos que gera um ou mais cards de estudo.

**Modelo do Anki:** definição dos campos, templates e CSS das notas.

**CORS:** política de navegador que controla quais origens podem chamar a API.

**Endpoint:** rota HTTP da API.

**Request:** requisição enviada ao backend.

**Response:** resposta retornada pelo backend.

**MDFC:** modal double-faced card, carta modal de dupla face em Magic.

**Saga:** tipo de encantamento de Magic com capítulos; o código não tem tratamento específico além da imagem/texto retornados pela Scryfall.

---

## Apêndice A: Arquivos analisados

Foram analisados os principais arquivos do repositório:

- `README.md`
- `package.json`
- `.gitignore`
- `backend/package.json`
- `backend/.env.example`
- `backend/prisma/schema.prisma`
- `backend/prisma/migrations/20260526111421_init/migration.sql`
- `backend/scripts/ensureDatabase.mjs`
- `backend/src/server.ts`
- `backend/src/routes/index.ts`
- `backend/src/routes/deckRoutes.ts`
- `backend/src/routes/exportRoutes.ts`
- `backend/src/controllers/deckController.ts`
- `backend/src/controllers/exportController.ts`
- `backend/src/services/deckService.ts`
- `backend/src/services/cardService.ts`
- `backend/src/services/ankiService.ts`
- `backend/src/repositories/deckRepository.ts`
- `backend/src/repositories/cardRepository.ts`
- `backend/src/repositories/userRepository.ts`
- `backend/src/repositories/ankiRepository.ts`
- `backend/src/lib/scryfallClient.ts`
- `backend/src/lib/prisma.ts`
- `backend/src/types/scryfall.ts`
- `backend/src/utils/parseCardList.ts`
- `backend/src/utils/hash.ts`
- `backend/src/utils/html.ts`
- `backend/src/utils/asyncHandler.ts`
- `backend/anki-generator/generate_apkg.py`
- `backend/anki-generator/requirements.txt`
- `frontend/package.json`
- `frontend/.env.example`
- `frontend/vite.config.ts`
- `frontend/src/main.tsx`
- `frontend/src/App.tsx`
- `frontend/src/services/api.ts`
- `frontend/src/types/api.ts`
- `frontend/src/styles.css`
- `docs/schema.dbml`
- `docs/regras-negocio-oficiais.md`
- `docs/status-implementacao.md`

---

## Apêndice B: Observações finais de arquitetura

O sistema já possui uma espinha dorsal consistente: frontend simples, backend em camadas, Prisma, modelagem rica para Anki e geração real de `.apkg`. A base está adequada para um produto local/experimental funcional.

Os próximos passos mais importantes são tornar explícita a semântica de exclusão, adicionar testes, melhorar status HTTP de erros, endurecer a geração `.apkg` e decidir se o preview deve ou não continuar escrevendo cartas novas no banco.

