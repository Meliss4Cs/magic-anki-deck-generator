import { Router } from "express";
import {
  createDeckController,
  deleteDeckController,
  editDeckController,
  generateDeckController,
  getDeckController,
  listDecksController,
  listTrashController,
  previewDeckController,
  previewDeckUpdateController,
  restoreDeckController,
  updateDeckController,
} from "../controllers/deckController.js";
import { asyncHandler } from "../utils/asyncHandler.js";

export const deckRoutes = Router();

// Um identificador fora do formato nunca existe no banco: responde 404 em vez de erro interno.
deckRoutes.param("deckId", (_req, res, next, deckId) => {
  if (/^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i.test(deckId)) return next();
  return res.status(404).json({ message: "Deck nao encontrado." });
});

deckRoutes.get("/", asyncHandler(listDecksController));
deckRoutes.post("/preview", asyncHandler(previewDeckController));
deckRoutes.post("/", asyncHandler(createDeckController));
deckRoutes.get("/trash", asyncHandler(listTrashController));
deckRoutes.get("/:deckId", asyncHandler(getDeckController));
deckRoutes.post("/:deckId/preview", asyncHandler(previewDeckUpdateController));
deckRoutes.put("/:deckId", asyncHandler(updateDeckController));
deckRoutes.patch("/:deckId", asyncHandler(editDeckController));
deckRoutes.post("/:deckId/restore", asyncHandler(restoreDeckController));
deckRoutes.delete("/:deckId", asyncHandler(deleteDeckController));
deckRoutes.post("/:deckId/generate", asyncHandler(generateDeckController));
