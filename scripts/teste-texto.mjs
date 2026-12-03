#!/usr/bin/env node
/**
 * teste-texto.mjs: texto de fora não vira HTML/link vivo nos arquivos gerados.
 *
 *   node --test scripts/teste-texto.mjs
 *
 * Cobre:
 *   - textoMd escapa tag, pipe, colchete e caractere de controle;
 *   - medidas.mjs --titulo com HTML/link não injeta Markdown/HTML em medidas.md.
 */
import { test } from "node:test";
import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { mkdtempSync, readFileSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

import { textoMd } from "./md.mjs";

const RAIZ = join(dirname(fileURLToPath(import.meta.url)), "..");
const MEDIDAS = join(RAIZ, "scripts", "medidas.mjs");

const rodar = (args) =>
  spawnSync(process.execPath, [MEDIDAS, ...args], { encoding: "utf8" });

test("textoMd neutraliza tag, pipe, colchete e controle", () => {
  const saida = textoMd('<img src=x onerror="alert(1)">|a]b[\u0007c');
  assert.doesNotMatch(saida, /<img/);
  assert.match(saida, /&lt;img/);
  assert.ok(!/(?<!\\)\|/.test(saida), "pipe escapado");
  assert.ok(!saida.includes("]b"), "colchete vira entidade");
  assert.ok(saida.includes("&#93;b&#91;"), "colchetes escapados como entidade");
  assert.ok(!/[\u0000-\u001f]/.test(saida), "sem caractere de controle");
});

test("textoMd mantém texto normal intacto", () => {
  assert.equal(textoMd("Barba feita em 30 min, sem fila"), "Barba feita em 30 min, sem fila");
  assert.equal(textoMd(undefined), "");
});

test("medidas: --titulo com HTML e link não injeta em medidas.md", (t) => {
  const saida = mkdtempSync(join(tmpdir(), "medidas-"));
  t.after(() => rmSync(saida, { recursive: true, force: true }));
  const titulo = "Barba | <img src=x onerror=alert(1)> [clique](javascript:alert(2))";
  const r = rodar(["--titulo", titulo, "--saida", saida]);
  assert.equal(r.status, 0, r.stderr);
  const md = readFileSync(join(saida, "medidas.md"), "utf8");
  assert.doesNotMatch(md, /<img src=x/);
  assert.doesNotMatch(md, /\]\(javascript:/);
  assert.match(md, /&lt;img src=x/);
});
