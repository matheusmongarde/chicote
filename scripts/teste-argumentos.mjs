#!/usr/bin/env node
/**
 * teste-argumentos.mjs: confere que flag errada falha com erro claro, em vez de gerar lixo silencioso.
 *
 *   node scripts/teste-argumentos.mjs
 *
 * Cobre os casos que já morderam:
 *   - medidas.mjs --base abc|0|sem valor → NaNpx/0px e uma escala inteira errada;
 *   - pexels.mjs --busca --quantos 6 → a busca engolia a flag seguinte;
 *   - pexels.mjs --quantos abc → NaN.
 *
 * Sem rede e sem Playwright: os casos de pexels falham antes de abrir o navegador.
 */
import { spawnSync } from "node:child_process";
import path from "node:path";
import { fileURLToPath } from "node:url";

const RAIZ = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");

const rodar = (script, args) => {
  const r = spawnSync(process.execPath, [path.join(RAIZ, "scripts", script), ...args], {
    cwd: RAIZ,
    encoding: "utf8",
  });
  return { codigo: r.status, saida: `${r.stdout ?? ""}${r.stderr ?? ""}` };
};

const CASOS = [
  {
    nome: "medidas: --base não numérico",
    script: "medidas.mjs",
    args: ["--base", "abc"],
    codigo: 1,
    contem: "--base inválido",
  },
  {
    nome: "medidas: --base zero",
    script: "medidas.mjs",
    args: ["--base", "0"],
    codigo: 1,
    contem: "--base inválido",
  },
  {
    nome: "medidas: --base sem valor",
    script: "medidas.mjs",
    args: ["--base"],
    codigo: 1,
    contem: "(sem valor)",
  },
  {
    nome: "medidas: --base 18 gera 18px",
    script: "medidas.mjs",
    args: ["--base", "18"],
    codigo: 0,
    contem: "--t-corpo: 18px",
    naoContem: "NaN",
  },
  {
    nome: "pexels: --busca sem valor não engole --quantos",
    script: "pexels.mjs",
    args: ["--busca", "--quantos", "6"],
    codigo: 1,
    contem: "uso: node scripts/pexels.mjs",
  },
  {
    nome: "pexels: --quantos não numérico",
    script: "pexels.mjs",
    args: ["--busca", "barber shop", "--quantos", "abc"],
    codigo: 1,
    contem: "--quantos inválido",
  },
  {
    nome: "pexels: --quantos zero",
    script: "pexels.mjs",
    args: ["--busca", "barber shop", "--quantos", "0"],
    codigo: 1,
    contem: "--quantos inválido",
  },
];

let falhas = 0;
for (const caso of CASOS) {
  const { codigo, saida } = rodar(caso.script, caso.args);
  const erros = [];
  if (codigo !== caso.codigo) erros.push(`código ${codigo}, esperado ${caso.codigo}`);
  if (!saida.includes(caso.contem)) erros.push(`saída sem "${caso.contem}"`);
  if (caso.naoContem && saida.includes(caso.naoContem)) erros.push(`saída com "${caso.naoContem}"`);
  if (erros.length) {
    falhas++;
    console.log(`✗ ${caso.nome}`);
    for (const e of erros) console.log(`   - ${e}`);
    console.log(`   saída: ${saida.trim().split("\n").slice(-4).join(" | ")}`);
  } else console.log(`✓ ${caso.nome}`);
}

console.log(falhas ? `\n${falhas} caso(s) falharam.` : `\n${CASOS.length} casos ok.`);
process.exit(falhas ? 1 : 0);
