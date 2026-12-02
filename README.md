# Magic Anki Deck Generator

Aplicacao web para transformar uma lista de cartas de Magic: The Gathering em um pacote `.apkg` importavel no AnkiDroid.

## Estrutura

- `backend/`: API Node.js + Express + TypeScript + Prisma + PostgreSQL.
- `backend/anki-generator/`: script Python com `genanki` para gerar o `.apkg`.
- `frontend/`: React + TypeScript + Vite.
- `docs/schema.dbml`: modelagem base para Dbdiagram.io.

## Requisitos

- Node.js 20+
- PostgreSQL 17
- Python 3.10+ com `genanki`

## Configuracao rapida

```bash
npm install --prefix backend
npm install --prefix frontend
pip install -r backend/anki-generator/requirements.txt
```

Configure `backend/.env` com a URL do PostgreSQL e o binario Python disponivel na sua maquina.

```bash
npm --prefix backend run prisma:generate
npm --prefix backend run db:setup
npm run dev:backend
npm run dev:frontend
```

O frontend usa `VITE_API_URL` e por padrao espera o backend em `http://localhost:3333/api`.

## Status local validado

- Python detectado com `python --version`.
- `genanki` instalado via `python -m pip install -r backend/anki-generator/requirements.txt`.
- Banco `magic_anki_generator` criado no PostgreSQL local.
- Migration inicial aplicada.
- Backend e frontend compilando com sucesso.

## Publicacao em um caminho (VPS)

O site pode rodar em um subcaminho, como `https://servidor/magic/`:

- Gere o frontend com `VITE_BASE=/magic/ npm --prefix frontend run build`; a API passa a ser chamada em `/magic/api`.
- No nginx, `/magic/api/` aponta para o backend (`PORT` do `.env`) e `/magic/` serve `frontend/dist`.
- O gerador precisa de Python com `genanki`; aponte `PYTHON_BIN` para ele.

