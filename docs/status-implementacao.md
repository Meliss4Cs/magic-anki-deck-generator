# Magic Anki Deck Generator - Status de Implementacao

## 1. Escopo analisado

Foram analisados:

- Backend Express + TypeScript;
- Prisma + PostgreSQL;
- Repositorios e servicos de cartas, decks e Anki;
- Gerador Python de `.apkg` com `genanki`;
- Frontend React + Vite;
- Modelagem em `docs/schema.dbml`;
- Documentacao atual em `README.md`.

## 2. O que ja existia antes desta entrega

### 2.1. Banco e modelagem

Ja existiam tabelas para:

- Usuarios;
- Decks;
- Cartas;
- Faces de cartas;
- Vinculos entre decks e cartas;
- Notas Anki;
- Midias Anki;
- Versoes de deck;
- Exportacoes Anki.

Pontos ja alinhados com a regra de negocio:

- `cards.scryfall_id` e unico;
- `deck_cards` permite a mesma carta em decks diferentes;
- `deck_cards` impede duplicidade da mesma carta no mesmo deck e secao;
- Decks possuem `anki_deck_id` e `anki_model_id`;
- Notas Anki possuem GUID unico.

### 2.2. Resolucao de cartas

Ja existia a busca local por nome antes da busca no Scryfall.

Fluxo existente:

1. Recebia a lista de cartas;
2. Fazia parse linha a linha;
3. Procurava a carta no banco;
4. Se nao encontrasse, buscava no Scryfall;
5. Salvava a carta e suas faces;
6. Retornava previa com cartas e erros.

### 2.3. Criacao de deck

Ja existia endpoint para criar deck:

```text
POST /api/decks
```

O backend ja:

- Criava o deck;
- Associava cartas por `deck_cards`;
- Usava upsert no vinculo para evitar duplicidade no mesmo deck;
- Gerava IDs do Anki.

### 2.4. Listagem e consulta de decks

Ja existiam endpoints para:

```text
GET /api/decks
GET /api/decks/:deckId
DELETE /api/decks/:deckId
```

### 2.5. Geracao de APKG

Ja existia endpoint para gerar pacote:

```text
POST /api/decks/:deckId/generate
```

O sistema ja:

- Buscava cartas vinculadas ao deck;
- Baixava imagens;
- Criava notas Anki;
- Gerava payload JSON;
- Chamava o script Python;
- Gerava arquivo `.apkg`;
- Criava exportacao no banco.

## 3. Lacunas encontradas

Antes desta entrega, o sistema ainda nao tinha:

- Tela clara de escolha entre criar e atualizar;
- Endpoint para atualizar composicao de deck existente;
- Comparacao entre cartas antigas e nova lista;
- Remocao de cartas que sairam de um deck;
- Resumo de mantidas, adicionadas do banco, adicionadas do Scryfall e removidas;
- Listagem integrada de decks antigos no fluxo de atualizacao;
- Validacao de nome com trim para impedir nome composto apenas por espacos;
- Cache de resolucao dentro da mesma importacao para evitar chamadas repetidas;
- Remocao das notas Anki locais quando uma carta sai do deck.

## 4. Implementado nesta entrega

### 4.1. Backend

Arquivos alterados:

- `backend/src/services/cardService.ts`;
- `backend/src/services/deckService.ts`;
- `backend/src/repositories/deckRepository.ts`;
- `backend/src/controllers/deckController.ts`;
- `backend/src/routes/deckRoutes.ts`.

Funcionalidades adicionadas:

- Novo endpoint:

```text
PUT /api/decks/:deckId
```

- Atualizacao de deck existente a partir de uma nova lista;
- Comparacao entre composicao anterior e nova composicao;
- Classificacao de mudancas:
  - Cartas mantidas;
  - Cartas adicionadas a partir do banco;
  - Cartas adicionadas a partir do Scryfall;
  - Cartas removidas;
- Consolidacao de cartas repetidas na nova lista;
- Remocao de vinculos antigos em `deck_cards`;
- Remocao de notas locais em `anki_notes` para cartas que sairam;
- Reaproveitamento do mesmo `anki_deck_id` na geracao posterior do `.apkg`;
- `resolutionSource` na previa para indicar se a carta veio do banco ou do Scryfall;
- Cache por nome dentro da mesma importacao;
- Delay de rate limit aplicado apenas apos busca real no Scryfall.

### 4.2. Frontend

Arquivos alterados:

- `frontend/src/App.tsx`;
- `frontend/src/services/api.ts`;
- `frontend/src/types/api.ts`;
- `frontend/src/styles.css`.

Funcionalidades adicionadas:

- Seletor de fluxo:
  - Criar novo deck;
  - Atualizar deck existente;
- Campo de nome obrigatorio apenas no fluxo de criacao;
- Select de decks salvos no fluxo de atualizacao;
- Botao para recarregar decks salvos;
- Acao "Criar e gerar .apkg";
- Acao "Atualizar e gerar .apkg";
- Resumo visual das mudancas apos atualizacao;
- Indicador na previa mostrando se a carta veio do banco local ou do Scryfall.

### 4.3. Documentacao

Foram adicionados:

- `docs/regras-negocio-oficiais.md`;
- `docs/status-implementacao.md`.

## 5. Comportamento atual por regra solicitada

| Regra | Status |
| --- | --- |
| Criar novo deck | Implementado |
| Atualizar deck existente | Implementado |
| Nome obrigatorio para novo deck | Implementado |
| Listar decks antigos na atualizacao | Implementado |
| Verificar banco antes do Scryfall | Implementado |
| Nao duplicar cartas salvas | Implementado |
| Buscar no Scryfall apenas carta ausente | Implementado |
| Associar carta existente a novo deck | Implementado |
| Reconhecer cartas novas na atualizacao | Implementado |
| Diferenciar mantidas, existentes no banco e novas no Scryfall | Implementado |
| Remover do deck cartas que sairam da nova lista | Implementado no banco local |
| Preservar progresso das cartas mantidas no Anki | Preparado por IDs e GUIDs estaveis |
| Excluir automaticamente no app Anki cartas removidas apenas via APKG | Limite tecnico do formato APKG; requer integracao complementar |

## 6. Observacao tecnica sobre exclusao no Anki

O sistema gera um `.apkg` com a composicao atual do deck e mantem GUID estavel para as cartas que permanecem no deck.

Isso e o caminho correto para o Anki reconhecer notas ja existentes e preservar o progresso dessas notas.

Porem, a remocao automatica de notas antigas que nao estao mais no pacote depende do comportamento do cliente Anki durante a importacao. O APKG por si so nao executa uma ordem de exclusao no Anki.

Para garantir exclusao automatica no cliente Anki em uma proxima etapa, a solucao recomendada e adicionar uma integracao com:

- AnkiConnect, quando o Anki Desktop estiver aberto; ou
- Um add-on do Anki dedicado a sincronizar a lista oficial do deck.

## 7. Verificacao realizada

Foi executado:

```text
npm run build
```

Resultado:

- Backend TypeScript compilou com sucesso;
- Frontend TypeScript compilou com sucesso;
- Vite gerou build de producao com sucesso.

## 8. Atualizacao de dezembro de 2026

Sem migracao e sem dependencia nova:

- Nome exato antes do aproximado: `cardService.ts`, `scryfallClient.ts`, `cardNames.ts`;
- `PATCH /api/decks/:deckId`: edita nome e descricao;
- `DELETE /api/decks/:deckId`: agora move para a lixeira;
- `GET /api/decks/trash`: lista a lixeira;
- `POST /api/decks/:deckId/restore`: restaura;
- Erros da previa passam a trazer `suggestions`; os codigos `not_exact` e `ambiguous` sao novos;
- Deck inexistente ou na lixeira responde 404, e 409 ao tentar gerar;
- Testes em `backend/tests`, com `npm test` e banco descartavel.
