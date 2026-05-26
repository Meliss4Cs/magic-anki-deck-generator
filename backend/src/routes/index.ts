import { Router } from "express";
import { deckRoutes } from "./deckRoutes.js";
import { exportRoutes } from "./exportRoutes.js";

export const routes = Router();

routes.get("/health", (_req, res) => {
  res.json({ ok: true });
});

routes.use("/decks", deckRoutes);
routes.use("/exports", exportRoutes);
