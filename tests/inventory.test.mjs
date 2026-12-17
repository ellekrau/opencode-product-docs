// Testes do inventário: node --test tests/*.test.mjs
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { mkdtempSync, mkdirSync, writeFileSync, readFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

const inv = join(dirname(fileURLToPath(import.meta.url)), '..', '.opencode/skills/product-docs/scripts/inventory.mjs');
const repo = (root, path, files) => {
  const dir = join(root, path); mkdirSync(join(dir, '.git'), { recursive: true });
  for (const [f, c] of Object.entries(files)) { mkdirSync(dirname(join(dir, f)), { recursive: true }); writeFileSync(join(dir, f), c); }
};

test('acha repos em projects/, lê stack, README, graphify e liga recursos compartilhados', () => {
  const root = mkdtempSync(join(tmpdir(), 'home-'));
  repo(root, 'projects/charges-api', { 'package.json': '{"dependencies":{"@nestjs/core":"1"}}', 'README.md': '# Charges API\n\nCria e consulta cobranças dos lojistas.', 'src/a.ts': 'publish("charge-created-topic")', 'graphify-out/GRAPH_REPORT.md': '#' });
  repo(root, 'projects/bank-gateway', { 'Bank.csproj': '', 'src/A.cs': 'var t = "charge-created-topic";' });
  repo(root, 'projects/infra-billing', { 'main.tf': 'resource "aws_sns_topic" "t" {\n name = "charge-created-topic"\n}' });
  const out = join(root, 'inv.json');
  const log = execFileSync('node', [inv, root, out], { encoding: 'utf8' });
  assert.match(log, /3 repos \(1 de infra, 1 com graphify\)/);
  const d = JSON.parse(readFileSync(out, 'utf8'));
  const charges = d.repos.find(r => r.name === 'charges-api');
  assert.equal(charges.path, 'projects/charges-api');
  assert.deepEqual(charges.stack, ['Node', 'Nest']);
  assert.equal(charges.graphify, 'graphify-out/GRAPH_REPORT.md');
  assert.match(charges.readme, /Charges API — Cria e consulta/);
  assert.ok(d.repos.find(r => r.name === 'infra-billing').infra);
  assert.deepEqual(d.links, [{ resource: 'charge-created-topic', kind: 'sns', repos: ['bank-gateway', 'charges-api'], definedIn: ['infra-billing'] }]);
  assert.ok(!d.repos.some(r => r.resources.some(x => x.name.startsWith('aws_'))), 'tipo do Terraform não vira recurso');
});

test('pasta sem repos avisa', () => {
  const root = mkdtempSync(join(tmpdir(), 'vazio-'));
  const log = execFileSync('node', [inv, root, join(root, 'i.json')], { encoding: 'utf8' });
  assert.match(log, /Nenhum repo achado/);
});
