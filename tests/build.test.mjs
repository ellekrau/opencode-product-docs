// Testes do build: node --test tests/
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { mkdtempSync, writeFileSync, readFileSync, cpSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const skill = join(root, '.opencode/skills/product-docs');
const build = join(skill, 'scripts/build.mjs');
const example = join(skill, 'examples/data');

const run = (dataDir, out) => {
  try { return { code: 0, out: execFileSync('node', [build, dataDir, out], { encoding: 'utf8' }) }; }
  catch (e) { return { code: e.status, out: (e.stdout || '') + (e.stderr || '') }; }
};
const tmpData = (patch = {}) => {
  const dir = mkdtempSync(join(tmpdir(), 'pd-'));
  cpSync(example, dir, { recursive: true });
  for (const [file, fn] of Object.entries(patch)) {
    const p = join(dir, file); const j = JSON.parse(readFileSync(p, 'utf8')); fn(j);
    writeFileSync(p, JSON.stringify(j));
  }
  return dir;
};
const embedded = html => JSON.parse(html.match(/<script id="docs-data" type="application\/json">([\s\S]*?)<\/script>/)[1]);

test('exemplo gera HTML sem avisos', () => {
  const dir = tmpData(); const out = join(dir, 'index.html');
  const r = run(dir, out);
  assert.equal(r.code, 0);
  assert.match(r.out, /0 sem fonte/);
  assert.doesNotMatch(r.out, /avisos:/);
  const html = readFileSync(out, 'utf8');
  assert.match(html, /<title>Cobra Fácil — Documentação<\/title>/);
  assert.equal(embedded(html).meta.product, 'Cobra Fácil');
});

test('falta meta.json: erro', () => {
  const dir = mkdtempSync(join(tmpdir(), 'pd-'));
  writeFileSync(join(dir, 'product.json'), '{}');
  const r = run(dir, join(dir, 'x.html'));
  assert.notEqual(r.code, 0);
  assert.match(r.out, /falta .*meta\.json/);
});

test('JSON inválido: erro claro', () => {
  const dir = tmpData(); writeFileSync(join(dir, 'tech.json'), '{ quebrado');
  const r = run(dir, join(dir, 'x.html'));
  assert.notEqual(r.code, 0);
  assert.match(r.out, /JSON inválido em .*tech\.json/);
});

test('regra sem fonte gera aviso', () => {
  const dir = tmpData({ 'product.json': p => { p.journeys[0].rules.push('Regra solta'); } });
  const r = run(dir, join(dir, 'x.html'));
  assert.match(r.out, /1 sem fonte/);
  assert.match(r.out, /regra sem fonte em jornada j-emitir/);
});

test('link quebrado entre jornada e fluxo gera aviso', () => {
  const dir = tmpData({ 'product.json': p => { p.journeys[0].techFlow = 'f-nao-existe'; } });
  const r = run(dir, join(dir, 'x.html'));
  assert.match(r.out, /fluxo inexistente: f-nao-existe/);
});

test('mapa de impacto com jornada inexistente gera aviso', () => {
  const dir = tmpData({ 'tech.json': t => { t.impactMap[0].journeys.push('j-fantasma'); } });
  const r = run(dir, join(dir, 'x.html'));
  assert.match(r.out, /jornada inexistente: j-fantasma/);
});

test('jargão na aba Produto gera aviso, mas não no glossário', () => {
  const dir = tmpData({ 'product.json': p => {
    p.overview.value = 'Expõe um endpoint para o lojista.';
    p.glossary.push({ term: 'Fila', meaning: 'Onde os pedidos esperam.', techName: 'sqs queue' });
  } });
  const r = run(dir, join(dir, 'x.html'));
  assert.match(r.out, /jargão no texto de produto \(product\.overview\.value\)/);
  assert.doesNotMatch(r.out, /glossary/);
});

test('texto com </script> não quebra o HTML', () => {
  const dir = tmpData({ 'product.json': p => { p.faq.push({ q: 'XSS?', a: '</script><script>alert(1)</script>' }); } });
  const out = join(dir, 'x.html'); run(dir, out);
  const html = readFileSync(out, 'utf8');
  assert.equal(html.match(/<\/script>/g).length, 2); // só os dois scripts do template
  assert.equal(embedded(html).product.faq.at(-1).a, '</script><script>alert(1)</script>');
});

test('só meta e product (sem tech.json) ainda gera', () => {
  const dir = mkdtempSync(join(tmpdir(), 'pd-'));
  cpSync(join(example, 'meta.json'), join(dir, 'meta.json'));
  cpSync(join(example, 'product.json'), join(dir, 'product.json'));
  const r = run(dir, join(dir, 'x.html'));
  assert.equal(r.code, 0);
  assert.match(r.out, /Técnico: 0 serviços/);
});

test('visão geral: conexão com domínio inexistente e status inválido geram aviso', () => {
  const dir = tmpData({ 'system.json': s => { s.connections.push({ from: 'cobranca', to: 'fantasma', what: 'x', how: 'SNS' }); s.domains[0].status = 'quase'; } });
  const r = run(dir, join(dir, 'x.html'));
  assert.match(r.out, /conexão com domínio inexistente \(to\): fantasma/);
  assert.match(r.out, /status deve ser ok, parcial ou falta/);
  assert.match(r.out, /Visão geral: 9 domínios \(3 com doc completa\)/);
});
