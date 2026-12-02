# Testes do backend

Rodam a API inteira em um banco PostgreSQL descartável, com o Scryfall simulado. Eles se recusam a rodar se o nome do banco não começar com `magic_anki_test_` ou se já houver decks nele.

```
createdb magic_anki_test_meu
DATABASE_URL=postgresql://USUARIO:SENHA@localhost:5432/magic_anki_test_meu npx prisma migrate deploy
TEST_DATABASE_URL=postgresql://USUARIO:SENHA@localhost:5432/magic_anki_test_meu npm test
dropdb magic_anki_test_meu
```

A geração é real (Python) e usa imagens fictícias. Os arquivos criados pelos testes são removidos no fim.
