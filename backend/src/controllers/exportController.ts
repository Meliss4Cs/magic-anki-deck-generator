import { createReadStream } from "node:fs";
import { promises as fs } from "node:fs";
import path from "node:path";
import type { Request, Response } from "express";
import { findExport } from "../repositories/ankiRepository.js";

export async function downloadExportController(req: Request, res: Response) {
  const ankiExport = await findExport(String(req.params.exportId));

  if (!ankiExport || ankiExport.status !== "completed" || !ankiExport.apkgFilePath) {
    return res.status(404).json({ message: "Exportacao nao encontrada ou ainda nao concluida." });
  }

  const resolvedPath = path.resolve(ankiExport.apkgFilePath);
  const outputRoot = path.resolve(process.cwd(), "anki-generator", "output");

  if (!resolvedPath.startsWith(outputRoot)) {
    return res.status(403).json({ message: "Caminho de exportacao invalido." });
  }

  await fs.access(resolvedPath);
  res.setHeader("Content-Type", "application/octet-stream");
  res.setHeader("Content-Disposition", `attachment; filename="${ankiExport.apkgFilename || "magic-anki.apkg"}"`);
  return createReadStream(resolvedPath).pipe(res);
}
