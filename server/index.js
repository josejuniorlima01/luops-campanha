// Servidor independente do simulador LUOPS Campanha/MG.
// Nao importa nem acessa nenhum banco de dados de outro sistema (ex.: reurb).
const express = require('express');
const path = require('path');
const db = require('./db');

const app = express();
app.use(express.json({ limit: '2mb' }));

const PORT = process.env.PORT || 3000;
const PUBLIC_DIR = path.join(__dirname, '..', 'public');

// ---------- Quadro por zona (edicao compartilhada) ----------
app.get('/api/quadro', (req, res) => {
  const cidade = String(req.query.cidade || '');
  if (!cidade) return res.status(400).json({ erro: 'parametro cidade é obrigatório' });
  const row = db.prepare('SELECT dados, atualizado_em FROM quadros WHERE cidade = ?').get(cidade);
  if (!row) return res.json({ quadro: null });
  res.json({ quadro: JSON.parse(row.dados), atualizadoEm: row.atualizado_em });
});

app.put('/api/quadro', (req, res) => {
  const { cidade, quadro } = req.body || {};
  if (!cidade || !quadro) return res.status(400).json({ erro: 'cidade e quadro são obrigatórios' });
  const agora = new Date().toISOString();
  db.prepare(`
    INSERT INTO quadros (cidade, dados, atualizado_em) VALUES (?, ?, ?)
    ON CONFLICT(cidade) DO UPDATE SET dados = excluded.dados, atualizado_em = excluded.atualizado_em
  `).run(cidade, JSON.stringify(quadro), agora);
  res.json({ ok: true, atualizadoEm: agora });
});

// ---------- Registros (lista compartilhada, cada um é um item separado) ----------
function linhaParaRegistro(row) {
  const dados = JSON.parse(row.dados);
  return Object.assign({}, dados, {
    numero: row.numero,
    status: row.status,
    notas: row.notas,
  });
}

app.get('/api/registros', (req, res) => {
  const rows = db.prepare('SELECT * FROM registros ORDER BY emitido_em DESC').all();
  res.json(rows.map(linhaParaRegistro));
});

app.put('/api/registros/:numero', (req, res) => {
  const numero = req.params.numero;
  const dados = req.body || {};
  const agora = new Date().toISOString();
  db.prepare(`
    INSERT INTO registros (numero, cidade, zona, uso, situacao, status, notas, mes, emitido_em, atualizado_em, dados)
    VALUES (@numero, @cidade, @zona, @uso, @situacao, @status, @notas, @mes, @emitidoEm, @atualizadoEm, @dadosJson)
    ON CONFLICT(numero) DO UPDATE SET
      cidade=excluded.cidade, zona=excluded.zona, uso=excluded.uso, situacao=excluded.situacao,
      status=excluded.status, notas=excluded.notas, mes=excluded.mes,
      atualizado_em=excluded.atualizado_em, dados=excluded.dados
  `).run({
    numero,
    cidade: dados.cidade || null,
    zona: dados.zona || null,
    uso: dados.uso || null,
    situacao: dados.situacao || null,
    status: dados.status || 'Emitido',
    notas: dados.notas || '',
    mes: dados.mes || null,
    emitidoEm: dados.emitidoEm || agora,
    atualizadoEm: agora,
    dadosJson: JSON.stringify(dados),
  });
  res.json({ ok: true });
});

app.patch('/api/registros/:numero', (req, res) => {
  const numero = req.params.numero;
  const existente = db.prepare('SELECT * FROM registros WHERE numero = ?').get(numero);
  if (!existente) return res.status(404).json({ erro: 'registro não encontrado' });
  const dados = JSON.parse(existente.dados);
  const campos = req.body || {};
  Object.assign(dados, campos);
  const agora = new Date().toISOString();
  db.prepare(`
    UPDATE registros SET status=@status, notas=@notas, atualizado_em=@atualizadoEm, dados=@dadosJson WHERE numero=@numero
  `).run({
    numero,
    status: dados.status || existente.status,
    notas: dados.notas != null ? dados.notas : existente.notas,
    atualizadoEm: agora,
    dadosJson: JSON.stringify(dados),
  });
  res.json({ ok: true });
});

app.get('/api/health', (req, res) => res.json({ ok: true, servico: 'luops-campanha', hora: new Date().toISOString() }));

// ---------- Arquivos estaticos do simulador ----------
app.use(express.static(PUBLIC_DIR));
app.get('*', (req, res) => res.sendFile(path.join(PUBLIC_DIR, 'index.html')));

app.listen(PORT, () => console.log(`luops-campanha ouvindo na porta ${PORT}`));
