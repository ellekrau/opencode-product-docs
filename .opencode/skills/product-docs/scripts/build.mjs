#!/usr/bin/env node
// Monta o HTML da documentação a partir dos JSONs.
// Uso: node build.mjs <pasta-dos-dados> [arquivo-de-saida]
//   pasta-dos-dados deve ter meta.json, product.json e tech.json
//   saída padrão: <pasta-dos-dados>/../index.html
// Sem dependências. Node 18+.

import { readFileSync, writeFileSync, existsSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const here = dirname(fileURLToPath(import.meta.url));
const dataDir = resolve(process.argv[2] || 'product-docs/data');
const out = resolve(process.argv[3] || join(dataDir, '..', 'index.html'));

const load = (name, required) => {
  const p = join(dataDir, name);
  if (!existsSync(p)) {
    if (required) { console.error(`ERRO: falta ${p}`); process.exit(1); }
    return {};
  }
  try { return JSON.parse(readFileSync(p, 'utf8')); }
  catch (e) { console.error(`ERRO: JSON inválido em ${p}: ${e.message}`); process.exit(1); }
};

const docs = { meta: load('meta.json', true), product: load('product.json', true), tech: load('tech.json', false), system: load('system.json', false) };

// ---------- validação barata (sem LLM) ----------
const warn = [];
const arr = a => (Array.isArray(a) ? a : []);
const P = docs.product, T = docs.tech;
const hasSrc = o => typeof o === 'object' && o && (o.source || arr(o.sources).length);

if (!docs.meta.product) warn.push('meta.product vazio');
if (!docs.meta.oneLiner) warn.push('meta.oneLiner vazio (a frase que explica o produto)');
if (!arr(P.overview?.howItWorks).length) warn.push('product.overview.howItWorks vazio (visão ponta a ponta)');
if (!arr(P.journeys).length) warn.push('nenhuma jornada em product.journeys');

const journeyIds = new Set(arr(P.journeys).map(j => j.id));
const flowIds = new Set(arr(T.flows).map(f => f.id));

let rules = 0, rulesNoSrc = 0, lowConf = 0;
const checkRule = (r, where) => {
  rules++;
  if (typeof r === 'string' || !hasSrc(r)) { rulesNoSrc++; warn.push(`regra sem fonte em ${where}: "${(r.text || r).toString().slice(0, 60)}"`); }
  if (r && r.confidence === 'baixa') lowConf++;
};
arr(P.journeys).forEach(j => {
  if (!j.id) warn.push(`jornada sem id: ${j.name}`);
  if (j.techFlow && !flowIds.has(j.techFlow)) warn.push(`jornada ${j.id} aponta para fluxo inexistente: ${j.techFlow}`);
  arr(j.rules).forEach(r => checkRule(r, `jornada ${j.id}`));
});
arr(P.features).forEach(f => arr(f.rules).forEach(r => checkRule(r, `funcionalidade ${f.id || f.name}`)));
arr(T.flows).forEach(f => { if (f.journey && !journeyIds.has(f.journey)) warn.push(`fluxo ${f.id} aponta para jornada inexistente: ${f.journey}`); });
arr(T.impactMap).forEach(r => arr(r.journeys).forEach(j => { if (!journeyIds.has(j)) warn.push(`mapa de impacto (${r.repo}) cita jornada inexistente: ${j}`); }));

// visão geral do sistema
const S = docs.system || {};
const domIds = new Set(arr(S.domains).map(d => d.id));
arr(S.domains).forEach(d => {
  if (!d.id) warn.push(`domínio sem id: ${d.name}`);
  if (d.status && !['ok', 'parcial', 'falta'].includes(d.status)) warn.push(`domínio ${d.id}: status deve ser ok, parcial ou falta`);
});
arr(S.connections).forEach(c => {
  if (!domIds.has(c.from)) warn.push(`conexão com domínio inexistente (from): ${c.from}`);
  if (!domIds.has(c.to)) warn.push(`conexão com domínio inexistente (to): ${c.to}`);
});

// jargão no lado de produto: avisa, não bloqueia
const jargon = /\b(endpoint|payload|lambda|sqs|sns|kafka|handler|controller|microservi[cç]o|deploy|schema|query|api|webhook|dto|enum)\b/i;
const scan = (o, path) => {
  if (typeof o === 'string') { if (jargon.test(o) && !/techName|source/.test(path)) warn.push(`jargão no texto de produto (${path}): "${o.slice(0, 70)}"`); return; }
  if (Array.isArray(o)) return o.forEach((x, i) => scan(x, `${path}[${i}]`));
  if (o && typeof o === 'object') for (const [k, v] of Object.entries(o)) if (!['source', 'sources', 'techName', 'techFlow', 'id', 'confidence', 'systems', 'journey'].includes(k)) scan(v, `${path}.${k}`);
};
const { glossary, ...prodNoGloss } = P; // glossário pode citar o nome técnico
scan(prodNoGloss, 'product');

// ---------- render ----------
const tpl = readFileSync(join(here, '..', 'assets', 'template.html'), 'utf8');
const json = JSON.stringify(docs).replace(/</g, '\\u003c');
const title = `${docs.meta.product || 'Produto'} — Documentação`.replace(/[<&]/g, '');
writeFileSync(out, tpl.replace('__TITLE__', title).replace('__DOCS_DATA__', json));

// ---------- relatório curto ----------
const n = a => arr(a).length;
console.log(`OK  ${out}`);
console.log(`Produto: ${n(P.personas)} personas · ${n(P.journeys)} jornadas · ${n(P.features)} funcionalidades · ${n(P.lifecycles)} ciclos · ${n(P.glossary)} termos · ${n(P.openQuestions)} perguntas em aberto`);
if (n(S.domains)) { const ok = arr(S.domains).filter(d => d.status === 'ok').length; console.log(`Visão geral: ${n(S.domains)} domínios (${ok} com doc completa) · ${n(S.connections)} conexões`); }
console.log(`Técnico: ${n(T.services)} serviços · ${n(T.contracts)} contratos · ${n(T.flows)} fluxos · ${n(T.impactMap)} repos no mapa de impacto`);
console.log(`Regras: ${rules} (${rulesNoSrc} sem fonte, ${lowConf} com confiança baixa)`);
if (warn.length) {
  console.log(`\n${warn.length} avisos:`);
  warn.slice(0, 40).forEach(w => console.log('  - ' + w));
  if (warn.length > 40) console.log(`  ... e mais ${warn.length - 40}`);
}
