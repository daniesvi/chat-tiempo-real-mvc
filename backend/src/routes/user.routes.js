import { Router } from "express";
import { requireAuth } from "../middlewares/auth.middleware.js";
import { getUsers } from "../controllers/user.controller.js";

const router = Router();

router.get("/", requireAuth, getUsers);

export default router;
