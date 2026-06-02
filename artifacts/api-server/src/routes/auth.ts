import { Router, type IRouter } from "express";
import { AuthLoginBody, AuthLoginResponse, GetAuthMeResponse } from "@workspace/api-zod";
import { USERS, getUserById } from "../lib/users.js";

const router: IRouter = Router();

router.post("/auth/login", async (req, res): Promise<void> => {
  const parsed = AuthLoginBody.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: "Dados inválidos" });
    return;
  }

  const { username, password } = parsed.data;
  const user = USERS.find((u) => u.username === username && u.password === password);

  if (!user) {
    res.status(401).json({ error: "Usuário ou senha inválidos" });
    return;
  }

  req.session.userId = user.id;

  const { password: _, ...safeUser } = user;
  res.json(AuthLoginResponse.parse(safeUser));
});

router.post("/auth/logout", async (req, res): Promise<void> => {
  req.session.destroy((err) => {
    if (err) req.log.error({ err }, "Session destroy error");
  });
  res.json({ success: true, message: "Desconectado com sucesso" });
});

router.get("/auth/me", async (req, res): Promise<void> => {
  const userId = req.session.userId;
  if (!userId) {
    res.status(401).json({ error: "Não autenticado" });
    return;
  }

  const user = USERS.find((u) => u.id === userId);
  if (!user) {
    res.status(401).json({ error: "Sessão inválida" });
    return;
  }

  const { password: _, ...safeUser } = user;
  res.json(GetAuthMeResponse.parse(safeUser));
});

export default router;
