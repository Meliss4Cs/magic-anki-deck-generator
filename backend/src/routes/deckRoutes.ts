import { Router } from "express";
import {
  createDeckController,
  deleteDeckController,
  generateDeckController,
  getDeckController,
  listDecksController,
  previewDeckController,
  previewDeckUpdateController,
  updateDeckController,
} from "../controllers/deckController.js";
import { asyncHandler } from "../utils/asyncHandler.js";

export const deckRoutes = Router();

deckRoutes.get("/", asyncHandler(listDecksController));
deckRoutes.post("/preview", asyncHandler(previewDeckController));
deckRoutes.post("/", asyncHandler(createDeckController));
deckRoutes.get("/:deckId", asyncHandler(getDeckController));
deckRoutes.post("/:deckId/preview", asyncHandler(previewDeckUpdateController));
deckRoutes.put("/:deckId", asyncHandler(updateDeckController));
deckRoutes.delete("/:deckId", asyncHandler(deleteDeckController));
deckRoutes.post("/:deckId/generate", asyncHandler(generateDeckController));
