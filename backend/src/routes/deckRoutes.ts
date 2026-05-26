import { Router } from "express";
import {
  createDeckController,
  deleteDeckController,
  generateDeckController,
  getDeckController,
  listDecksController,
  previewDeckController,
} from "../controllers/deckController.js";
import { asyncHandler } from "../utils/asyncHandler.js";

export const deckRoutes = Router();

deckRoutes.get("/", asyncHandler(listDecksController));
deckRoutes.post("/preview", asyncHandler(previewDeckController));
deckRoutes.post("/", asyncHandler(createDeckController));
deckRoutes.get("/:deckId", asyncHandler(getDeckController));
deckRoutes.delete("/:deckId", asyncHandler(deleteDeckController));
deckRoutes.post("/:deckId/generate", asyncHandler(generateDeckController));
