import { Router } from "express";
import { downloadExportController } from "../controllers/exportController.js";
import { asyncHandler } from "../utils/asyncHandler.js";

export const exportRoutes = Router();

exportRoutes.get("/:exportId/download", asyncHandler(downloadExportController));
