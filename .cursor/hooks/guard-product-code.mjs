#!/usr/bin/env node
/**
 * Bloquea escritura en código de producto sin pipeline activo (pasos 3–4).
 * Lee JSON de preToolUse por stdin; responde JSON con permission allow/deny.
 */
import { readFileSync, existsSync } from "node:fs";
import { join, relative, resolve } from "node:path";

const ALLOW = JSON.stringify({ permission: "allow" });

function readStdin() {
  return new Promise((resolvePromise) => {
    let data = "";
    process.stdin.setEncoding("utf8");
    process.stdin.on("data", (chunk) => {
      data += chunk;
    });
    process.stdin.on("end", () => resolvePromise(data));
  });
}

function normalizePath(filePath) {
  return filePath.replace(/\\/g, "/").replace(/^\.\//, "");
}

function isProductCodePath(filePath) {
  const p = normalizePath(filePath);
  if (p.startsWith("src/")) return true;
  if (p === "index.html") return true;
  return false;
}

function extractReqId(objetivosContent) {
  const match = objetivosContent.match(/\*\*req_id\*\*:\s*(\S+)/);
  return match?.[1]?.trim() || null;
}

function parseMetaField(content, field) {
  const re = new RegExp(`\\*\\*${field}\\*\\*\\s*\\|\\s*([^|\\n]+)`, "i");
  const match = content.match(re);
  return match?.[1]?.trim() || null;
}

function pipelineAllowsCodeWrites(projectRoot) {
  const objetivosPath = join(projectRoot, "system/work/objetivos.md");
  if (!existsSync(objetivosPath)) return false;

  const objetivos = readFileSync(objetivosPath, "utf8");
  const reqId = extractReqId(objetivos);
  if (!reqId || reqId.startsWith("req-") === false) return false;

  const metaPath = join(projectRoot, "system/requerimientos", reqId, "meta.md");
  if (!existsSync(metaPath)) return false;

  const meta = readFileSync(metaPath, "utf8");
  const estado = parseMetaField(meta, "estado");
  const paso = parseMetaField(meta, "paso_actual");

  const allowedSteps = new Set(["3-desarrollador", "4-qa"]);
  if (estado === "en_progreso" && allowedSteps.has(paso)) return true;
  if (estado === "rechazado" && allowedSteps.has(paso)) return true;

  return false;
}

function getTargetPath(input) {
  const args = input.tool_input ?? input.arguments ?? input.input ?? {};
  return args.path ?? args.file_path ?? args.filePath ?? null;
}

function deny(reason) {
  const payload = {
    permission: "deny",
    user_message:
      "Escritura en código de producto bloqueada: no hay pipeline activo en paso desarrollador/qa.",
    agent_message: reason,
  };
  process.stdout.write(JSON.stringify(payload));
}

async function main() {
  const raw = await readStdin();
  if (!raw.trim()) {
    process.stdout.write(ALLOW);
    return;
  }

  let input;
  try {
    input = JSON.parse(raw);
  } catch {
    process.stdout.write(ALLOW);
    return;
  }

  const targetPath = getTargetPath(input);
  if (!targetPath || !isProductCodePath(targetPath)) {
    process.stdout.write(ALLOW);
    return;
  }

  const cwd = input.cwd ?? input.workspace_roots?.[0] ?? process.cwd();
  const projectRoot = resolve(cwd);
  const rel = normalizePath(relative(projectRoot, resolve(projectRoot, targetPath)));

  if (!isProductCodePath(rel)) {
    process.stdout.write(ALLOW);
    return;
  }

  if (pipelineAllowsCodeWrites(projectRoot)) {
    process.stdout.write(ALLOW);
    return;
  }

  deny(
    `No se puede escribir en \`${rel}\` sin arnés activo. ` +
      `Invoca coordinador-alineamiento (y luego coordinador-implementacion) ` +
      `o pide al usuario excepción «sin pipeline». ` +
      `Detalle: system/work/objetivos.md debe tener req_id y meta.md en paso 3-desarrollador o 4-qa.`
  );
}

main().catch(() => {
  process.stdout.write(ALLOW);
});
