// Testes do fluxo completo pela API, em um banco descartavel. Como rodar: ver README dos testes.
import assert from "node:assert/strict";
import { spawn, type ChildProcess } from "node:child_process";
import { promises as fs, readFileSync, writeFileSync } from "node:fs";
import os from "node:os";
import path from "node:path";
import { after, before, test } from "node:test";
import { fileURLToPath } from "node:url";
import { PrismaClient } from "@prisma/client";
import { SCRYFALL_USER_AGENT } from "../src/lib/scryfallClient.js";
import { nameKey, nameSimilarity } from "../src/utils/cardNames.js";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const databaseName = new URL(process.env.TEST_DATABASE_URL || "http://x/ausente").pathname.slice(1);
if (!/^magic_anki_test_\w+$/.test(databaseName)) {
  throw new Error('Defina TEST_DATABASE_URL apontando para um banco descartavel "magic_anki_test_...".');
}

const prisma = new PrismaClient({ datasourceUrl: process.env.TEST_DATABASE_URL });
const port = Number(process.env.TEST_PORT || 3397);
const api = `http://localhost:${port}/api`;
const log = path.join(os.tmpdir(), `${databaseName}.log`);
const created: string[] = [];
let server: ChildProcess;
let deckId = "";

async function call(method: string, url: string, body?: unknown) {
  const response = await fetch(`${api}${url}`, {
    method,
    headers: { "content-type": "application/json" },
    body: body === undefined ? undefined : JSON.stringify(body),
  });
  return { status: response.status, data: await response.json() };
}
const preview = (cardList: string) => call("POST", "/decks/preview", { cardList }).then((r) => r.data);
const calls = () => readFileSync(log, "utf8").split("\n").filter((line) => line.startsWith("/cards/"));
const resetCalls = () => writeFileSync(log, "");

before(async () => {
  const [{ current_database: connected }] = await prisma.$queryRawUnsafe<Array<{ current_database: string }>>("select current_database()");
  assert.equal(connected, databaseName);
  assert.equal(await prisma.deck.count(), 0, "o banco de teste precisa estar vazio");
  resetCalls();
  server = spawn(process.execPath, ["--import", "./tests/fakeScryfall.mjs", "--import", "tsx", "src/server.ts"], {
    cwd: root,
    env: { ...process.env, DATABASE_URL: process.env.TEST_DATABASE_URL, PORT: String(port), SCRYFALL_INTERVAL_MS: "0", FAKE_LOG: log },
    stdio: ["ignore", "ignore", "inherit"],
  });
  for (let attempt = 0; ; attempt++) {
    try {
      if ((await fetch(`${api}/health`)).ok) break;
    } catch {
      if (attempt > 60) throw new Error("servidor de teste nao subiu");
      await new Promise((resolve) => setTimeout(resolve, 200));
    }
  }
});

after(async () => {
  server?.kill();
  const ids = [...created, ...(await prisma.card.findMany({ select: { id: true } })).map((card) => card.id)];
  for (const folder of ["anki-generator/output", "tmp", "tmp/media"]) {
    for (const file of await fs.readdir(path.join(root, folder)).catch(() => [])) {
      if (ids.some((id) => file.includes(id))) await fs.rm(path.join(root, folder, file));
    }
  }
  await prisma.$disconnect();
  await fs.rm(log, { force: true });
});

test("comparacao de nomes", () => {
  assert.equal(nameKey("Lim-Dûl’s  VAULT"), nameKey("lim-dul's vault"));
  assert.equal(nameKey("Æther Vial"), nameKey("aether vial"));
  assert.equal(nameKey("Fire//Ice"), nameKey("Fire // Ice"));
  assert.notEqual(nameKey("Sol Rng"), nameKey("Sol Ring"));
  assert.equal(nameKey("_____"), "_____");
  assert.ok(nameSimilarity("Sol Rng", "Sol Ring") > 0.55);
});

test("exato no Scryfall, depois no banco sem nova chamada", async () => {
  const first = await preview("4 Lightning Bolt\n1 Sol Ring");
  assert.deepEqual(first.errors, []);
  assert.deepEqual(first.cards.map((c: any) => [c.card.name, c.resolutionSource]), [["Lightning Bolt", "scryfall"], ["Sol Ring", "scryfall"]]);
  assert.ok(calls().every((line) => line.includes("exact=")));
  resetCalls();
  const second = await preview("1 LIGHTNING bolt\n1 sól ring");
  assert.deepEqual(second.cards.map((c: any) => c.resolutionSource), ["database", "database"]);
  assert.deepEqual(calls(), []);
});

test("acento, apostrofo e faces da carta contam como exato", async () => {
  const first = await preview("1 Lim-Dul’s Vault\n1 insectile aberration");
  assert.deepEqual(first.errors, []);
  assert.deepEqual(first.cards.map((c: any) => c.card.name), ["Lim-Dûl's Vault", "Delver of Secrets // Insectile Aberration"]);
  resetCalls();
  const second = await preview("1 lim-dul's vault\n1 Delver of Secrets\n1 Delver of Secrets // Insectile Aberration");
  assert.ok(second.cards.length === 3 && second.cards.every((c: any) => c.resolutionSource === "database"));
  assert.deepEqual(calls(), []);
});

test("mesma carta escrita de dois jeitos na lista nao consulta duas vezes", async () => {
  resetCalls();
  const result = await preview("1 Arcane Signet\n2 ARCANE  SIGNET");
  assert.equal(result.cards.length, 2);
  assert.equal(calls().length, 1);
});

test("aproximado so sugere e nao salva carta", async () => {
  const total = await prisma.card.count();
  const result = await preview("1 Countrspel\n1 Sol Rng\n1 Ligh");
  assert.deepEqual(result.cards, []);
  assert.deepEqual(result.errors.map((e: any) => e.code), ["not_exact", "not_exact", "not_exact"]);
  assert.deepEqual(result.errors[0].suggestions.map((s: any) => [s.name, s.source]), [["Counterspell", "scryfall"]]);
  assert.deepEqual(result.errors[1].suggestions.map((s: any) => [s.name, s.source]), [["Sol Ring", "database"]]);
  assert.ok(result.errors[2].suggestions.some((s: any) => s.name === "Lightning Helix"));
  assert.equal(await prisma.card.count(), total);
});

test("erro de digitacao no meio usa o comeco do nome", async () => {
  const result = await preview("1 Arcne Denial");
  assert.deepEqual(result.cards, []);
  assert.ok(result.errors[0].suggestions.some((s: any) => s.name === "Arcane Denial" && s.source === "scryfall"));
});

test("resposta exata com outro nome nao e aceita", async () => {
  const result = await preview("1 Impostor");
  assert.deepEqual(result.cards, []);
  assert.deepEqual(result.errors[0].suggestions.map((s: any) => s.name), ["Counterspell"]);
});

test("sem resultado e falha de rede", async () => {
  const result = await preview("1 Zzzqqq\n1 Quebrado");
  assert.deepEqual(result.errors.map((e: any) => e.code), ["not_found", "lookup_failed"]);
  assert.deepEqual(result.errors[0].suggestions, []);
});

test("curinga do banco nao casa com carta nenhuma", async () => {
  const result = await preview("1 %\n1 Sol_Ring%x");
  assert.deepEqual(result.cards, []);
});

test("face repetida em duas cartas pede escolha", async () => {
  assert.equal((await preview("1 Twin Face // Alpha\n1 Twin Face // Beta")).errors.length, 0);
  const result = await preview("1 Twin Face");
  assert.equal(result.errors[0].code, "ambiguous");
  assert.deepEqual(result.errors[0].suggestions.map((s: any) => s.name).sort(), ["Twin Face // Alpha", "Twin Face // Beta"]);
});

test("criar: nome, lista e cartas invalidas barram", async () => {
  assert.equal((await call("POST", "/decks", { name: "   ", cardList: "1 Sol Ring" })).data.message, "Informe um nome para o deck antes de continuar.");
  assert.equal((await call("POST", "/decks", { name: "A", cardList: " " })).status, 400);
  assert.equal((await call("POST", "/decks", { name: "x".repeat(181), cardList: "1 Sol Ring" })).status, 400);
  assert.equal((await call("POST", "/decks", { name: "A", cardList: "1 Sol Ring\n1 Sol Rng" })).status, 500);
  assert.equal(await prisma.deck.count(), 0);
});

test("criar e somar repetidas", async () => {
  const { status, data } = await call("POST", "/decks", { name: "  Deck Um  ", description: " desc ", cardList: "1 Sol Ring\n2 sol ring\n1 Lightning Bolt\n1 Delver of Secrets" });
  assert.equal(status, 201);
  assert.deepEqual([data.deck.name, data.deck.description], ["Deck Um", "desc"]);
  deckId = data.deck.id;
  created.push(deckId);
  const details = (await call("GET", `/decks/${deckId}`)).data;
  assert.equal(details.preview.cards.length, 3);
  assert.equal(details.preview.cards[0].quantity, 3);
});

test("gerar .apkg de verdade", async () => {
  const { status, data } = await call("POST", `/decks/${deckId}/generate`);
  assert.equal(status, 201, JSON.stringify(data));
  const agents = readFileSync(log, "utf8").split("\n").filter((line) => line.startsWith("IMG "));
  assert.ok(agents.length >= 6);
  assert.deepEqual([...new Set(agents)], [`IMG ${SCRYFALL_USER_AGENT}`]);
  const file = await fetch(`http://localhost:${port}${data.downloadUrl}`);
  assert.equal(file.status, 200);
  const bytes = Buffer.from(await file.arrayBuffer());
  assert.equal(bytes.subarray(0, 2).toString(), "PK");
  if (process.env.TEST_APKG_DIR) writeFileSync(path.join(process.env.TEST_APKG_DIR, "1-original.apkg"), bytes);
});

test("falha no download diz qual carta e por que", async () => {
  const cases = [
    ["Imagem Recusada", 'a imagem da carta "Imagem Recusada": o Scryfall recusou (erro 400: Motivo de teste).'],
    ["Imagem Sumida", 'a imagem da carta "Imagem Sumida": a imagem nao existe mais no Scryfall (erro 404).'],
    ["Imagem Sem Rede", 'a imagem da carta "Imagem Sem Rede": sem conexao com o Scryfall.'],
  ];
  for (const [name, reason] of cases) {
    const deck = (await call("POST", "/decks", { name, cardList: `1 ${name}` })).data.deck;
    created.push(deck.id);
    const { status, data } = await call("POST", `/decks/${deck.id}/generate`);
    assert.deepEqual([status, data.message], [500, `Nao foi possivel baixar ${reason}`]);
    const failed = await prisma.ankiExport.findFirstOrThrow({ where: { deckId: deck.id } });
    assert.deepEqual([failed.status, failed.errorMessage], ["failed", data.message]);
    await prisma.deck.delete({ where: { id: deck.id } });
  }
});

test("identificacao nao tem dados pessoais", () => {
  assert.match(SCRYFALL_USER_AGENT, /^magic-anki-deck-generator\/[\d.]+$/);
});

test("editar preserva identificadores do Anki, notas e cartas", async () => {
  const before = await prisma.deck.findUniqueOrThrow({ where: { id: deckId }, include: { ankiNotes: { orderBy: { id: "asc" } }, deckCards: { orderBy: { id: "asc" } } } });
  assert.equal(before.ankiNotes.length, 3);
  const { status, data } = await call("PATCH", `/decks/${deckId}`, { name: "  Deck Renomeado ", description: "  nova  " });
  assert.equal(status, 200);
  assert.deepEqual([data.name, data.description], ["Deck Renomeado", "nova"]);
  const now = await prisma.deck.findUniqueOrThrow({ where: { id: deckId }, include: { ankiNotes: { orderBy: { id: "asc" } }, deckCards: { orderBy: { id: "asc" } } } });
  assert.equal(now.ankiDeckId, before.ankiDeckId);
  assert.equal(now.ankiModelId, before.ankiModelId);
  assert.deepEqual(now.ankiNotes, before.ankiNotes);
  assert.deepEqual(now.deckCards, before.deckCards);
  assert.equal((await call("PATCH", `/decks/${deckId}`, { name: "Deck Renomeado" })).data.description, "nova");
  assert.equal((await call("PATCH", `/decks/${deckId}`, { name: "Deck Renomeado", description: " " })).data.description, null);
});

test("editar: vazio, longo e inexistente", async () => {
  for (const body of [{}, { name: "" }, { name: "   " }]) {
    const { status, data } = await call("PATCH", `/decks/${deckId}`, body);
    assert.deepEqual([status, data.message], [400, "Informe um nome para o deck antes de continuar."]);
  }
  assert.equal((await call("PATCH", `/decks/${deckId}`, { name: "x".repeat(181) })).status, 400);
  assert.equal((await call("PATCH", "/decks/99999999-9999-4999-8999-999999999999", { name: "A" })).status, 404);
  assert.equal((await call("PATCH", "/decks/nao-e-id", { name: "A" })).status, 404);
});

test("gerar depois de renomear mantem GUIDs", async () => {
  const before = (await prisma.ankiNote.findMany({ where: { deckId } })).map((note) => note.ankiGuid).sort();
  const { status, data } = await call("POST", `/decks/${deckId}/generate`);
  assert.equal(status, 201);
  assert.match(data.export.apkgFilename, /^deck-renomeado-/);
  assert.deepEqual((await prisma.ankiNote.findMany({ where: { deckId } })).map((note) => note.ankiGuid).sort(), before);
});

test("atualizar lista: mantidas, adicionadas, removidas e o mesmo deck no Anki", async () => {
  const before = await prisma.deck.findUniqueOrThrow({ where: { id: deckId } });
  const list = "2 Sol Ring\n1 Delver of Secrets\n1 Arcane Signet\n1 Counterspell";
  const summary = (await call("POST", `/decks/${deckId}/preview`, { cardList: list })).data.summary;
  assert.deepEqual([summary.existingInDeck, summary.removed, summary.invalid], [2, 1, 0]);
  const { status, data } = await call("PUT", `/decks/${deckId}`, { cardList: list });
  assert.equal(status, 200);
  assert.equal(data.changes.kept, 2);
  assert.deepEqual(data.changes.removed.map((item: any) => item.name), ["Lightning Bolt"]);
  const now = await prisma.deck.findUniqueOrThrow({ where: { id: deckId }, include: { ankiNotes: true } });
  assert.equal(now.ankiDeckId, before.ankiDeckId);
  assert.equal(now.ankiNotes.length, 2);
  const generated = await call("POST", `/decks/${deckId}/generate`);
  assert.equal(generated.status, 201);
  if (process.env.TEST_APKG_DIR) {
    const file = await fetch(`http://localhost:${port}${generated.data.downloadUrl}`);
    writeFileSync(path.join(process.env.TEST_APKG_DIR, "2-renomeado.apkg"), Buffer.from(await file.arrayBuffer()));
  }
});

test("linha antiga aproximada sugere a carta ja vinculada", async () => {
  const link = await prisma.deckCard.findFirstOrThrow({ where: { deckId, card: { name: "Counterspell" } } });
  await prisma.deckCard.update({ where: { id: link.id }, data: { originalInputName: "Zzzqqq" } });
  const result = (await call("POST", `/decks/${deckId}/preview`, { cardList: "1 Zzzqqq" })).data;
  assert.equal(result.errors[0].code, "not_exact");
  assert.equal(result.errors[0].suggestions[0].name, "Counterspell");
  await prisma.deckCard.update({ where: { id: link.id }, data: { originalInputName: "Counterspell" } });
});

test("lixeira: excluir nao apaga nada e bloqueia tudo", async () => {
  const snapshot = async () => ({
    cards: await prisma.deckCard.findMany({ where: { deckId }, orderBy: { id: "asc" } }),
    notes: await prisma.ankiNote.findMany({ where: { deckId }, orderBy: { id: "asc" } }),
    versions: await prisma.deckVersion.findMany({ where: { deckId }, orderBy: { id: "asc" } }),
    exports: await prisma.ankiExport.findMany({ where: { deckId }, orderBy: { id: "asc" } }),
    media: await prisma.ankiMediaFile.count(),
  });
  const before = await snapshot();
  assert.ok(before.notes.length && before.versions.length && before.exports.length && before.media);
  const detailsBefore = (await call("GET", `/decks/${deckId}`)).data;

  assert.equal((await call("DELETE", `/decks/${deckId}`)).status, 200);
  assert.deepEqual(await snapshot(), before);
  assert.deepEqual((await call("GET", "/decks")).data, []);
  assert.deepEqual((await call("GET", "/decks/trash")).data.map((deck: any) => deck.id), [deckId]);
  assert.equal((await call("GET", `/decks/${deckId}`)).status, 404);
  assert.equal((await call("POST", `/decks/${deckId}/preview`, { cardList: "1 Sol Ring" })).status, 404);
  assert.equal((await call("PUT", `/decks/${deckId}`, { cardList: "1 Sol Ring" })).status, 404);
  assert.equal((await call("PATCH", `/decks/${deckId}`, { name: "Nao pode" })).status, 404);
  assert.equal((await call("POST", `/decks/${deckId}/generate`)).status, 409);
  assert.equal((await call("DELETE", `/decks/${deckId}`)).status, 404);
  assert.deepEqual(await snapshot(), before);

  assert.equal((await call("POST", `/decks/${deckId}/restore`)).status, 200);
  assert.deepEqual(await snapshot(), before);
  assert.deepEqual((await call("GET", "/decks/trash")).data, []);
  const detailsAfter = (await call("GET", `/decks/${deckId}`)).data;
  assert.equal(detailsAfter.cardList, detailsBefore.cardList);
  assert.equal(detailsAfter.deck.ankiDeckId, detailsBefore.deck.ankiDeckId);
  assert.equal((await call("POST", `/decks/${deckId}/generate`)).status, 201);
});

test("restaurar deck ativo ou inexistente da 404", async () => {
  assert.equal((await call("POST", `/decks/${deckId}/restore`)).status, 404);
  assert.equal((await call("POST", "/decks/99999999-9999-4999-8999-999999999999/restore")).status, 404);
  assert.equal((await call("DELETE", "/decks/99999999-9999-4999-8999-999999999999")).status, 404);
});
