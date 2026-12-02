// Carregado antes do servidor de teste: nenhuma chamada sai para a internet.
import { appendFileSync } from "node:fs";

const id = (n) => `00000000-0000-4000-8000-${String(n).padStart(12, "0")}`;
const images = (n) => ({ small: `https://img.test/s${n}.jpg`, normal: `https://img.test/n${n}.jpg`, large: `https://img.test/l${n}.jpg`, art_crop: `https://img.test/a${n}.jpg` });
const card = (n, name, extra = {}) => ({ object: "card", id: id(n), oracle_id: id(n + 500), name, lang: "en", layout: "normal", type_line: "Instant", cmc: 1, colors: [], color_identity: [], image_uris: images(n), ...extra });
const face = (n, name) => ({ name, type_line: "Creature", image_uris: images(n) });

const cards = [
  card(1, "Lightning Bolt"),
  card(2, "Sol Ring"),
  card(3, "Lim-Dûl's Vault"),
  card(4, "Delver of Secrets // Insectile Aberration", { layout: "transform", image_uris: undefined, card_faces: [face(41, "Delver of Secrets"), face(42, "Insectile Aberration")] }),
  card(5, "Arcane Signet"),
  card(6, "Counterspell"),
  card(901, "Imagem Recusada"),
  card(902, "Imagem Sumida"),
  card(903, "Imagem Sem Rede"),
  card(7, "Twin Face // Alpha", { layout: "split", image_uris: undefined, card_faces: [face(71, "Twin Face"), face(72, "Alpha")] }),
  card(8, "Twin Face // Beta", { layout: "split", image_uris: undefined, card_faces: [face(81, "Twin Face"), face(82, "Beta")] }),
];
const key = (value) => value.normalize("NFD").replace(/\p{Diacritic}/gu, "").toLowerCase().replace(/[^a-z0-9]/g, "");
const names = (item) => [item.name, ...(item.card_faces || []).map((f) => f.name)].map(key);
const json = (body, status = 200) => new Response(JSON.stringify(body), { status, headers: { "content-type": "application/json" } });
const missing = () => json({ object: "error", code: "not_found", status: 404, details: "No cards found" }, 404);

globalThis.fetch = async (input, init) => {
  const url = new URL(String(input));
  appendFileSync(process.env.FAKE_LOG, `${url.pathname}${url.search}\n`);
  if (url.hostname === "img.test") {
    // Como o Scryfall de verdade: recusa quem nao se identifica.
    const headers = new Headers(init?.headers);
    const agent = headers.get("user-agent") || "";
    appendFileSync(process.env.FAKE_LOG, `IMG ${agent}\n`);
    if (!agent.startsWith("magic-anki-deck-generator/")) return json({ details: "generic user agent" }, 400);
    if (url.pathname.endsWith("901.jpg")) return json({ details: "Motivo de teste." }, 400);
    if (url.pathname.endsWith("902.jpg")) return json({}, 404);
    if (url.pathname.endsWith("903.jpg")) throw new TypeError("rede fora");
  }
  if (url.hostname === "img.test") return new Response(Buffer.from("/9j/4AAQSkZJRgABAQEASABIAAD/2wBDAP//////////////////////////////////////////////////////////////////////////////////////wAALCAABAAEBAREA/8QAFAABAAAAAAAAAAAAAAAAAAAAA//EABQQAQAAAAAAAAAAAAAAAAAAAAD/2gAIAQEAAD8AN//Z", "base64"), { headers: { "content-type": "image/jpeg" } });
  if (url.hostname !== "api.scryfall.com") throw new Error(`Chamada inesperada: ${url}`);
  const exact = url.searchParams.get("exact");
  const fuzzy = url.searchParams.get("fuzzy");
  if (exact === "Quebrado") throw new TypeError("rede fora");
  if (exact === "Impostor") return json(cards[0]);
  if (exact) return (() => { const found = cards.find((item) => names(item).includes(key(exact))); return found ? json(found) : missing(); })();
  if (fuzzy) return key(fuzzy) === "countrspel" || key(fuzzy) === "impostor" ? json(cards[5]) : missing();
  if (url.pathname === "/cards/autocomplete") return json({ object: "catalog", data: key(url.searchParams.get("q")) === "ligh" ? ["Lightning Bolt", "Lightning Helix"] : url.searchParams.get("q") === "Arcne" ? ["Arcane Signet", "Arcane Denial"] : [] });
  return missing();
};
