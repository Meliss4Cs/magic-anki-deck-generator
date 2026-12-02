import "dotenv/config";
import cors from "cors";
import express, { type NextFunction, type Request, type Response } from "express";
import { HttpError } from "./utils/httpError.js";
import { routes } from "./routes/index.js";

const app = express();
const port = Number(process.env.PORT || 3333);

app.use(
  cors({
    origin: process.env.FRONTEND_URL || "http://localhost:5173",
  }),
);
app.use(express.json({ limit: "1mb" }));
app.use("/api", routes);

app.use((error: Error, _req: Request, res: Response, _next: NextFunction) => {
  const status = error instanceof HttpError ? error.status : 500;
  if (status === 500) console.error(error);
  res.status(status).json({
    message: error.message || "Erro interno do servidor.",
  });
});

app.listen(port, () => {
  console.log(`Magic Anki backend running on http://localhost:${port}`);
});
