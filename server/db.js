// Banco de dados proprio e independente deste sistema (LUOPS Campanha/MG).
// Arquivo SQLite isolado, nao compartilha nada com o sistema de reurb nem com
// qualquer outro banco que ja exista no servidor.
const path = require('path');
const fs = require('fs');
const Database = require('better-sqlite3');

const DATA_DIR = process.env.LUOPS_DATA_DIR || path.join(__dirname, 'data');
if (!fs.existsSync(DATA_DIR)) fs.mkdirSync(DATA_DIR, { recursive: true });
const DB_PATH = path.join(DATA_DIR, 'luops_campanha.db');

const db = new Database(DB_PATH);
db.pragma('journal_mode = WAL');

db.exec(`
CREATE TABLE IF NOT EXISTS quadros (
  cidade TEXT PRIMARY KEY,
  dados TEXT NOT NULL,
  atualizado_em TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS registros (
  numero TEXT PRIMARY KEY,
  cidade TEXT,
  zona TEXT,
  uso TEXT,
  situacao TEXT,
  status TEXT DEFAULT 'Emitido',
  notas TEXT DEFAULT '',
  mes TEXT,
  emitido_em TEXT,
  atualizado_em TEXT,
  dados TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_registros_cidade ON registros(cidade);
CREATE INDEX IF NOT EXISTS idx_registros_mes ON registros(mes);
`);

module.exports = db;
