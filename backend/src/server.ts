import "dotenv/config";
import cors from "cors";
import express, { type NextFunction, type Request, type Response } from "express";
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
  console.error(error);
  res.status(500).json({
    message: error.message || "Erro interno do servidor.",
  });
});

app.listen(port, () => {
  console.log(`Magic Anki backend running on http://localhost:${port}`);
});
