#!/usr/bin/env node
// Inventário barato dos repositórios: sem LLM, sem rede.
// Uso: node inventory.mjs <pasta-raiz> [saida.json]
//   pasta-raiz: onde estão os repos (procura até 3 níveis, ex.: home-repo/projects/<repo>)
//   saída padrão: product-docs/data/inventory.json
// Para cada repo: nome, caminho, stack, primeira linha útil do README, relatório do graphify,
// commit atual e nomes de filas/tópicos citados. Repos que citam o mesmo recurso viram
// candidatos a conexão (sem direção; o agente confirma depois).

import { readdirSync, readFileSync, statSync, existsSync, writeFileSync, mkdirSync } from 'node:fs';
import { join, relative, resolve, dirname, extname, basename } from 'node:path';
import { execFileSync } from 'node:child_process';

const root = resolve(process.argv[2] || '.');
const out = resolve(process.argv[3] || 'product-docs/data/inventory.json');

const SKIP_DIRS = new Set(['node_modules', 'dist', 'build', 'bin', 'obj', 'vendor', 'coverage', '.next', '.turbo',
  'target', '.venv', 'venv', '__pycache__', 'graphify-out', 'product-docs', '.terraform', '.idea', '.vscode']);
const CODE_EXT = new Set(['.ts', '.js', '.mjs', '.cjs', '.cs', '.go', '.py', '.java', '.kt', '.tf', '.yml', '.yaml', '.json', '.env', '.properties']);
const MAX_FILE = 200 * 1024, MAX_FILES = 4000;
const INFRA = /(^|[-_.])(infra|terraform|iac|platform|devops|deploy|helm|k8s)([-_.]|$)/i;

// ---------- achar repos (pasta com .git), até 3 níveis ----------
function findRepos(dir, depth) {
  if (existsSync(join(dir, '.git'))) return [dir];
  if (depth === 0) return [];
  let found = [];
  let entries = [];
  try { entries = readdirSync(dir, { withFileTypes: true }); } catch { return []; }
  for (const e of entries) {
    if (!e.isDirectory() || e.name.startsWith('.') || SKIP_DIRS.has(e.name)) continue;
    found = found.concat(findRepos(join(dir, e.name), depth - 1));
  }
  return found;
}

// ---------- helpers ----------
const read = p => { try { return readFileSync(p, 'utf8'); } catch { return ''; } };
function stackOf(repo) {
  const s = [];
  const pkg = read(join(repo, 'package.json'));
  if (pkg) {
    s.push('Node');
    try {
      const j = JSON.parse(pkg); const deps = { ...j.dependencies, ...j.devDependencies };
      for (const [k, v] of [['@nestjs/core', 'Nest'], ['express', 'Express'], ['fastify', 'Fastify'], ['next', 'Next'], ['react', 'React'],
        ['typescript', 'TS'], ['@aws-sdk/client-sqs', 'SQS'], ['@aws-sdk/client-sns', 'SNS'], ['kafkajs', 'Kafka'], ['prisma', 'Prisma'], ['typeorm', 'TypeORM']])
        if (deps && deps[k]) s.push(v);
    } catch {}
  }
  let top = [];
  try { top = readdirSync(repo); } catch {}
  if (top.some(f => f.endsWith('.csproj') || f.endsWith('.sln'))) s.push('.NET');
  if (top.includes('go.mod')) s.push('Go');
  if (top.includes('pyproject.toml') || top.includes('requirements.txt')) s.push('Python');
  if (top.some(f => f.endsWith('.tf'))) s.push('Terraform');
  if (top.includes('serverless.yml') || top.includes('template.yaml')) s.push('Serverless');
  return [...new Set(s)];
}
function readmeLine(repo) {
  const f = ['README.md', 'readme.md', 'README.MD', 'Readme.md'].map(n => join(repo, n)).find(existsSync);
  if (!f) return '';
  const lines = read(f).split('\n').map(l => l.trim()).filter(l => l && !l.startsWith('![') && !l.startsWith('[!') && !l.startsWith('<') && !/^[-=]{3,}$/.test(l));
  const title = (lines.find(l => l.startsWith('#')) || '').replace(/^#+\s*/, '');
  const text = lines.find(l => !l.startsWith('#') && l.length > 20) || '';
  return [title, text].filter(Boolean).join(' — ').slice(0, 220);
}
function graphify(repo) {
  for (const p of ['graphify-out/GRAPH_REPORT.md', 'GRAPH_REPORT.md', 'graphify-out/graph.json', '.graphify/GRAPH_REPORT.md'])
    if (existsSync(join(repo, p))) return p;
  return null;
}
function commit(repo) {
  try { return execFileSync('git', ['-C', repo, 'rev-parse', '--short', 'HEAD'], { encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'] }).trim(); }
  catch { return null; }
}

// filas, tópicos e lambdas citados (heurística barata)
const RES_PATTERNS = [
  /arn:aws:(?:sqs|sns|lambda):[^:\s"'`]*:[^:\s"'`]*:(?:function:)?([A-Za-z0-9_.-]{3,80})/g,
  /https:\/\/sqs\.[^/\s"'`]+\/\d+\/([A-Za-z0-9_.-]{3,80})/g,
  /["'`]([a-z0-9][a-z0-9_.-]{2,79}(?:[-_.](?:queue|topic|dlq|events?)|\.fifo))["'`]/gi,
  /["'`]((?:queue|topic)[-_][a-z0-9][a-z0-9_.-]{2,79})["'`]/gi,
];
const TF_RES = /resource\s+"aws_(sqs_queue|sns_topic|lambda_function)"\s+"[^"]+"\s*\{[^}]*?\b(?:name|function_name)\s*=\s*"([^"$]{3,80})"/gs;
function resources(repo) {
  const found = new Map(); let n = 0;
  const walk = dir => {
    let entries = [];
    try { entries = readdirSync(dir, { withFileTypes: true }); } catch { return; }
    for (const e of entries) {
      if (n >= MAX_FILES) return;
      if (e.name.startsWith('.') && e.name !== '.env.example') continue;
      const p = join(dir, e.name);
      if (e.isDirectory()) { if (!SKIP_DIRS.has(e.name)) walk(p); continue; }
      const ext = extname(e.name) || (e.name === '.env.example' ? '.env' : '');
      if (!CODE_EXT.has(ext) || /lock|\.min\./.test(e.name)) continue;
      let size = 0; try { size = statSync(p).size; } catch {}
      if (size > MAX_FILE) continue;
      n++;
      const txt = read(p), rel = relative(repo, p);
      const add = (name, kind) => {
        name = name.replace(/\$\{[^}]*\}/g, '').replace(/^[-_.]+|[-_.]+$/g, '');
        if (name.length < 3 || /^(queue|topic|events?)$/i.test(name) || /^aws_/i.test(name)) return;
        if (!found.has(name)) found.set(name, { name, kind, files: [] });
        const r = found.get(name); if (r.files.length < 3 && !r.files.includes(rel)) r.files.push(rel);
      };
      if (ext === '.tf') for (const m of txt.matchAll(TF_RES)) add(m[2], m[1].replace('_function', '').replace('_queue', '').replace('_topic', ''));
      for (const re of RES_PATTERNS) for (const m of txt.matchAll(re)) add(m[1], /sns|topic/i.test(m[0]) ? 'sns' : /lambda|function/i.test(m[0]) ? 'lambda' : 'sqs');
    }
  };
  walk(repo);
  return [...found.values()].slice(0, 80);
}

// ---------- montar ----------
if (!existsSync(root)) { console.error(`ERRO: pasta não existe: ${root}`); process.exit(1); }
const repoDirs = findRepos(root, 3).sort();
const repos = repoDirs.map(dir => ({
  name: basename(dir),
  path: relative(root, dir) || '.',
  stack: stackOf(dir),
  readme: readmeLine(dir),
  graphify: graphify(dir),
  commit: commit(dir),
  infra: INFRA.test(basename(dir)),
  resources: resources(dir),
}));

// candidatos a conexão: mesmo recurso citado em 2+ repos que não são de infra
const byRes = new Map();
for (const r of repos) for (const res of r.resources) {
  if (!byRes.has(res.name)) byRes.set(res.name, { kind: res.kind, repos: new Set(), infra: new Set() });
  (r.infra ? byRes.get(res.name).infra : byRes.get(res.name).repos).add(r.name);
}
const links = [...byRes.entries()].filter(([, v]) => v.repos.size >= 2)
  .map(([name, v]) => ({ resource: name, kind: v.kind, repos: [...v.repos].sort(), definedIn: [...v.infra].sort() }))
  .sort((a, b) => b.repos.length - a.repos.length || a.resource.localeCompare(b.resource));

const inv = { root, generatedAt: new Date().toISOString().slice(0, 10), repos, links };
mkdirSync(dirname(out), { recursive: true });
writeFileSync(out, JSON.stringify(inv, null, 1));

const g = repos.filter(r => r.graphify).length, inf = repos.filter(r => r.infra).length;
console.log(`OK  ${out}`);
console.log(`${repos.length} repos (${inf} de infra, ${g} com graphify) · ${links.length} recursos compartilhados entre repos`);
if (!repos.length) console.log('Nenhum repo achado. Confira a pasta: ela deve ter repos (pastas com .git) até 3 níveis abaixo.');
