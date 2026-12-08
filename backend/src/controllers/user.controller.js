import { listUsers } from "../services/user.service.js";

export async function getUsers(req, res) {
  const users = await listUsers(req.userId);
  res.json({ users });
}
