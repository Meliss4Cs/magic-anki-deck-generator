import type { Request, Response } from "express";
import { z } from "zod";
import {
  allDecks,
  createDeck,
  editDeck,
  findDeckDetails,
  moveDeckToTrash,
  previewDeck,
  previewDeckUpdate,
  restoreDeck,
  trashedDecks,
  updateDeck,
} from "../services/deckService.js";
import { generateApkg, toPublicDeck } from "../services/ankiService.js";

const deckDetailsSchema = z.object({
  name: z
    .string({ required_error: "Informe um nome para o deck antes de continuar." })
    .trim()
    .min(1, "Informe um nome para o deck antes de continuar.")
    .max(180, "O nome do deck pode ter ate 180 caracteres."),
  description: z.string().trim().optional(),
});

const deckInputSchema = deckDetailsSchema.extend({
  cardList: z.string().trim().min(1, "Lista de cartas e obrigatoria."),
});

const deckUpdateInputSchema = z.object({
  cardList: z.string().trim().min(1, "Lista de cartas e obrigatoria."),
});

export async function previewDeckController(req: Request, res: Response) {
  const input = deckInputSchema.pick({ cardList: true }).safeParse(req.body);
  if (!input.success) {
    return res.status(400).json({ message: input.error.errors[0]?.message });
  }

  const preview = await previewDeck(input.data.cardList);
  return res.json(preview);
}

export async function previewDeckUpdateController(req: Request, res: Response) {
  const input = deckUpdateInputSchema.safeParse(req.body);
  if (!input.success) {
    return res.status(400).json({ message: input.error.errors[0]?.message });
  }

  const preview = await previewDeckUpdate({
    deckId: String(req.params.deckId),
    cardList: input.data.cardList,
  });

  return res.json(preview);
}

export async function createDeckController(req: Request, res: Response) {
  const input = deckInputSchema.safeParse(req.body);
  if (!input.success) {
    return res.status(400).json({ message: input.error.errors[0]?.message });
  }

  const result = await createDeck({
    name: input.data.name,
    description: input.data.description,
    cardList: input.data.cardList,
  });
  return res.status(201).json({
    deck: toPublicDeck(result.deck),
    preview: result.preview,
  });
}

export async function updateDeckController(req: Request, res: Response) {
  const input = deckUpdateInputSchema.safeParse(req.body);
  if (!input.success) {
    return res.status(400).json({ message: input.error.errors[0]?.message });
  }

  const result = await updateDeck({
    deckId: String(req.params.deckId),
    cardList: input.data.cardList,
  });

  return res.json({
    deck: toPublicDeck(result.deck),
    preview: result.preview,
    changes: result.changes,
  });
}

export async function listDecksController(_req: Request, res: Response) {
  const decks = await allDecks();
  return res.json(decks.map(toPublicDeck));
}

export async function getDeckController(req: Request, res: Response) {
  const details = await findDeckDetails(String(req.params.deckId));
  if (!details) {
    return res.status(404).json({ message: "Deck nao encontrado." });
  }

  return res.json({
    deck: toPublicDeck(details.deck),
    cardList: details.cardList,
    preview: details.preview,
  });
}

export async function deleteDeckController(req: Request, res: Response) {
  const deck = await moveDeckToTrash(String(req.params.deckId));
  return res.json(toPublicDeck(deck));
}

export async function listTrashController(_req: Request, res: Response) {
  const decks = await trashedDecks();
  return res.json(decks.map(toPublicDeck));
}

export async function restoreDeckController(req: Request, res: Response) {
  const deck = await restoreDeck(String(req.params.deckId));
  return res.json(toPublicDeck(deck));
}

export async function editDeckController(req: Request, res: Response) {
  const input = deckDetailsSchema.safeParse(req.body);
  if (!input.success) {
    return res.status(400).json({ message: input.error.errors[0]?.message });
  }

  const deck = await editDeck(String(req.params.deckId), { name: input.data.name, description: input.data.description });
  return res.json(toPublicDeck(deck));
}

export async function generateDeckController(req: Request, res: Response) {
  const result = await generateApkg(String(req.params.deckId));
  return res.status(201).json({
    export: {
      ...result.export,
      id: result.export.id,
    },
    downloadUrl: result.downloadUrl,
  });
}
