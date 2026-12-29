-- Pode ser executado mais de uma vez sem apagar nada.
CREATE TABLE IF NOT EXISTS content (
  id INTEGER PRIMARY KEY CHECK (id = 1),
  data TEXT,                       -- NULL = usa o conteúdo padrão de js/data.js
  rev INTEGER NOT NULL DEFAULT 0   -- sobe a cada gravação; evita que um aparelho apague a edição de outro
);
INSERT OR IGNORE INTO content (id, data, rev) VALUES (1, NULL, 0);

CREATE TABLE IF NOT EXISTS login (id INTEGER PRIMARY KEY CHECK (id = 1), hash TEXT NOT NULL);
CREATE TABLE IF NOT EXISTS sessions (token TEXT PRIMARY KEY, expires INTEGER NOT NULL);
CREATE TABLE IF NOT EXISTS attempts (ip TEXT NOT NULL, at INTEGER NOT NULL);
CREATE INDEX IF NOT EXISTS attempts_ip ON attempts (ip, at);
