import { Router } from "express";
import { requireAuth } from "../middlewares/auth.middleware.js";
import {
  postConversation,
  getConversations,
  getMessages,
  postMessage,
} from "../controllers/conversation.controller.js";

const router = Router();

router.use(requireAuth);

router.post("/", postConversation);
router.get("/", getConversations);
router.get("/:id/messages", getMessages);
router.post("/:id/messages", postMessage);

export default router;
