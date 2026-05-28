import type { Card, CardFace } from "@prisma/client";
import { prisma } from "../lib/prisma.js";
import type { ScryfallCard, ScryfallCardFace } from "../types/scryfall.js";

function imageFields(images?: ScryfallCard["image_uris"]) {
  return {
    imageSmall: images?.small,
    imageNormal: images?.normal,
    imageLarge: images?.large,
    imagePng: images?.png,
    imageArtCrop: images?.art_crop,
    imageBorderCrop: images?.border_crop,
  };
}

export async function findCardByNameInDatabase(name: string) {
  return prisma.card.findFirst({
    where: {
      name: {
        equals: name,
        mode: "insensitive",
      },
    },
    include: {
      faces: true,
    },
  });
}

function faceImageFields(images?: ScryfallCardFace["image_uris"]) {
  return {
    imageSmall: images?.small,
    imageNormal: images?.normal,
    imageLarge: images?.large,
    imagePng: images?.png,
    imageArtCrop: images?.art_crop,
    imageBorderCrop: images?.border_crop,
  };
}

export async function upsertCardFromScryfall(scryfallCard: ScryfallCard): Promise<Card & { faces: CardFace[] }> {
  const card = await prisma.card.upsert({
    where: { scryfallId: scryfallCard.id },
    update: {
      oracleId: scryfallCard.oracle_id,
      name: scryfallCard.name,
      lang: scryfallCard.lang,
      layout: scryfallCard.layout,
      typeLine: scryfallCard.type_line,
      manaCost: scryfallCard.mana_cost,
      cmc: scryfallCard.cmc,
      oracleText: scryfallCard.oracle_text,
      colors: scryfallCard.colors,
      colorIdentity: scryfallCard.color_identity,
      setCode: scryfallCard.set,
      collectorNumber: scryfallCard.collector_number,
      rarity: scryfallCard.rarity,
      scryfallUri: scryfallCard.scryfall_uri,
      uri: scryfallCard.uri,
      ...imageFields(scryfallCard.image_uris),
      rawScryfallJson: scryfallCard as never,
      lastSyncedAt: new Date(),
    },
    create: {
      scryfallId: scryfallCard.id,
      oracleId: scryfallCard.oracle_id,
      name: scryfallCard.name,
      lang: scryfallCard.lang,
      layout: scryfallCard.layout,
      typeLine: scryfallCard.type_line,
      manaCost: scryfallCard.mana_cost,
      cmc: scryfallCard.cmc,
      oracleText: scryfallCard.oracle_text,
      colors: scryfallCard.colors,
      colorIdentity: scryfallCard.color_identity,
      setCode: scryfallCard.set,
      collectorNumber: scryfallCard.collector_number,
      rarity: scryfallCard.rarity,
      scryfallUri: scryfallCard.scryfall_uri,
      uri: scryfallCard.uri,
      ...imageFields(scryfallCard.image_uris),
      rawScryfallJson: scryfallCard as never,
      lastSyncedAt: new Date(),
    },
  });

  await Promise.all(
    (scryfallCard.card_faces || []).map((face, index) =>
      prisma.cardFace.upsert({
        where: {
          cardId_faceIndex: {
            cardId: card.id,
            faceIndex: index + 1,
          },
        },
        update: {
          name: face.name,
          manaCost: face.mana_cost,
          typeLine: face.type_line,
          oracleText: face.oracle_text,
          colors: face.colors,
          power: face.power,
          toughness: face.toughness,
          loyalty: face.loyalty,
          ...faceImageFields(face.image_uris),
          rawFaceJson: face as never,
        },
        create: {
          cardId: card.id,
          faceIndex: index + 1,
          name: face.name,
          manaCost: face.mana_cost,
          typeLine: face.type_line,
          oracleText: face.oracle_text,
          colors: face.colors,
          power: face.power,
          toughness: face.toughness,
          loyalty: face.loyalty,
          ...faceImageFields(face.image_uris),
          rawFaceJson: face as never,
        },
      }),
    ),
  );

  return prisma.card.findUniqueOrThrow({
    where: { id: card.id },
    include: { faces: { orderBy: { faceIndex: "asc" } } },
  });
}

export async function findCardsByDeck(deckId: string) {
  return prisma.deckCard.findMany({
    where: { deckId },
    orderBy: { inputOrder: "asc" },
    include: { card: { include: { faces: { orderBy: { faceIndex: "asc" } } } } },
  });
}
