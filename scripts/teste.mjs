#!/usr/bin/env node
/**
 * teste.mjs: roda a chicotada nos três exemplos e confere que a nota bate com a documentada.
 *
 *   npm run teste
 *
 * Cada exemplo roda do zero (a chicotada já escreve relatorio.json) e o teste falha se:
 *   - a chicotada quebrar (código de saída diferente de 0 — "não chegou a 100" — e de 3);
 *   - faltar relatorio.json/md ou os prints;
 *   - a soma dos portões estáveis fugir do documentado;
 *   - algum portão vier com nota fora de 0..máximo.
 *
 * Os portões `lcp`, `cls` e `peso` medem a máquina e a rede de quem roda, então ficam
 * fora da comparação: eles aparecem no relatório, mas não reprovam o teste.
 * `npm run teste` precisa de rede: os exemplos carregam as fontes do Google Fonts.
 */
import { spawn } from "node:child_process";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const AQUI = path.dirname(fileURLToPath(import.meta.url));
const RAIZ = path.resolve(AQUI, "..");
const SAIDA = path.join(RAIZ, "exemplos");

// portões que dependem da máquina e da rede: medidos, mas não comparados
const INSTAVEIS = new Set(["lcp", "cls", "peso"]);

// a lista fixa pega portão removido, renomeado ou novo sem atualizar o teste e a documentação
const PORTOES = [
  "cta-360", "cta-desktop", "sem-rolagem-lateral", "contraste", "alvos", "fonte",
  "lcp", "cls", "peso", "seo", "movimento", "atmosfera", "visual", "tipografia",
  "profundidade", "eixo", "enxuto",
];

const CASOS = [
  {
    nome: "ruim",
    arquivo: "exemplos/ruim.html",
    notas: [],
    // documentado no README: 32,6 de 70 nos portões (reprovada de propósito)
    total: [26, 40],
    estavel: [19.5, 25.5],
    porque: "página ruim: tem que continuar reprovando",
  },
  {
    nome: "barbearia",
    arquivo: "exemplos/barbearia.html",
    notas: ["--publico", "geral", "--rubrica", "exemplos/barbearia-rubrica.json"],
    total: [100, 100],
    estavel: [60, 60],
    todosMax: true,
    porque: "página 100: os 17 portões têm que fechar",
  },
  {
    nome: "efeitos",
    arquivo: "exemplos/efeitos.html",
    notas: ["--publico", "jovem", "--aparelho", "forte"],
    total: [70, 70],
    estavel: [60, 60],
    todosMax: true,
    porque: "vitrine de efeitos: 70/70 nos portões",
  },
];

function rodar(caso) {
  return new Promise((resolve) => {
    const saida = path.join(SAIDA, `saida-${caso.nome}`);
    const args = [path.join(AQUI, "chicotada.mjs"), caso.arquivo, ...caso.notas, "--saida", saida];
    const p = spawn(process.execPath, args, { cwd: RAIZ, stdio: ["ignore", "pipe", "pipe"] });
    let out = "";
    p.stdout.on("data", (d) => (out += d));
    p.stderr.on("data", (d) => (out += d));
    p.on("error", (e) => resolve({ codigo: -1, saida, log: String(e) }));
    p.on("close", (codigo) => resolve({ codigo, saida, log: out }));
  });
}

function conferir(caso, { codigo, saida, log }) {
  const erros = [];
  if (codigo === 2) return { erros: ["Playwright não encontrado (código 2): rode npm install && npx playwright install chromium"], dica: "instale as dependências antes do teste" };
  if (codigo !== 0 && codigo !== 3) {
    return { erros: [`a chicotada quebrou (código ${codigo})`, ...log.trim().split("\n").slice(-6)] };
  }

  const arqJson = path.join(saida, "relatorio.json");
  const arqMd = path.join(saida, "relatorio.md");
  if (!fs.existsSync(arqJson)) return { erros: [`sem ${path.relative(RAIZ, arqJson)}`] };
  if (!fs.existsSync(arqMd)) erros.push(`sem ${path.relative(RAIZ, arqMd)}`);
  for (const ap of ["360", "390", "1440"]) {
    if (!fs.existsSync(path.join(saida, `${ap}-dobra.png`))) erros.push(`sem print ${ap}-dobra.png`);
  }

  let rel;
  try {
    rel = JSON.parse(fs.readFileSync(arqJson, "utf8"));
  } catch (e) {
    return { erros: [`relatorio.json inválido: ${e.message}`] };
  }

  const portoes = rel.portoes ?? [];
  const ids = portoes.map((p) => p.id);
  if (ids.join(",") !== PORTOES.join(",")) {
    erros.push(`portões fora do esperado: ${ids.join(", ")}`);
  }
  for (const p of portoes) {
    if (!Number.isFinite(p.pontos) || p.pontos < 0 || p.pontos > p.max) erros.push(`${p.id}: nota ${p.pontos} fora de 0..${p.max}`);
  }

  const soma = portoes.filter((p) => !INSTAVEIS.has(p.id)).reduce((a, p) => a + p.pontos, 0);
  const maxEstavel = portoes.filter((p) => !INSTAVEIS.has(p.id)).reduce((a, p) => a + p.max, 0);
  const [minTotal, maxTotal] = caso.total;
  const [minEstavel, maxEstavelCaso] = caso.estavel;

  if (rel.total < minTotal || rel.total > maxTotal) {
    erros.push(`nota ${rel.total}/100 fora do esperado (${minTotal}..${maxTotal}): ${caso.porque}`);
  }
  if (soma < minEstavel || soma > maxEstavelCaso) {
    erros.push(`portões estáveis ${+soma.toFixed(1)}/${maxEstavel} fora do esperado (${minEstavel}..${maxEstavelCaso})`);
  }
  for (const p of portoes) {
    if (INSTAVEIS.has(p.id)) continue;
    if (caso.todosMax && p.pontos < p.max) erros.push(`portão ${p.id}: ${p.pontos}/${p.max} — ${p.detalhe}`);
  }
  // um portão de fonte reprovado num exemplo que tem que fechar 100 costuma ser falta de rede, não regressão
  const tip = portoes.find((p) => p.id === "tipografia");
  const dica = caso.todosMax && tip && tip.pontos < tip.max ? "os exemplos carregam a fonte do Google Fonts: sem rede o portão tipografia reprova" : undefined;
  return { erros, dica, rel, soma, maxEstavel };
}

console.log("chicote · teste\n");
let falhas = 0;
for (const caso of CASOS) {
  process.stdout.write(`▸ ${caso.arquivo} … `);
  const r = await rodar(caso);
  const c = conferir(caso, r);
  if (c.erros.length) {
    falhas++;
    console.log("FALHOU");
    for (const e of c.erros) console.log(`   - ${e}`);
    if (c.dica) console.log(`   dica: ${c.dica}`);
  } else {
    console.log(`ok (${c.rel.rubrica ? `${c.rel.total}/100` : `${c.rel.notaPortoes}/70 nos portões`} · estáveis ${+c.soma.toFixed(1)}/${c.maxEstavel})`);
  }
}
console.log(falhas ? `\n${falhas} de ${CASOS.length} exemplos fora do documentado.` : `\n${CASOS.length}/${CASOS.length} exemplos batem com o documentado.`);
process.exit(falhas ? 1 : 0);
