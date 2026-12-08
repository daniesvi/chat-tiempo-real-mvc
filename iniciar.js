// Prepara y arranca todo: bun iniciar.js
import { existsSync, readFileSync, writeFileSync } from "node:fs";
import { randomBytes } from "node:crypto";
import { join } from "node:path";

const back = join(import.meta.dir, "backend");
const front = join(import.meta.dir, "frontend");
const bun = process.execPath;

async function run(cmd, cwd) {
  const code = await Bun.spawn(cmd, { cwd, stdio: ["inherit", "inherit", "inherit"] }).exited;
  if (code !== 0) {
    console.error(`\nFalló: ${cmd.join(" ")}\nRevisa que Docker Desktop esté abierto y el error de arriba.`);
    process.exit(code);
  }
}

const envFile = join(back, ".env");
if (!existsSync(envFile)) {
  const example = readFileSync(join(back, ".env.example"), "utf8");
  writeFileSync(envFile, example.replace(/^JWT_SECRET=.*$/m, `JWT_SECRET="${randomBytes(48).toString("base64url")}"`));
}

if (!process.env.SIN_DOCKER) await run(["docker", "compose", "up", "-d", "--wait"], import.meta.dir);
await run([bun, "install"], back);
await run([bun, "run", "db:generate"], back);
// La primera vez crea la migración inicial; después solo aplica las existentes.
const migrate = existsSync(join(back, "prisma", "migrations")) ? ["deploy"] : ["dev", "--name", "init"];
await run([bun, "--bun", "x", "prisma", "migrate", ...migrate], back);
await run([bun, "install"], front);
await Promise.all([run([bun, "run", "dev"], back), run([bun, "--bun", "run", "dev"], front)]);
