# LUOPS Campanha/MG — sistema independente

Simulador de parâmetros urbanísticos de Campanha/MG, com quadro de zonas
editável em grupo e lista compartilhada de registros (lotes simulados).

**Importante:** este sistema é totalmente independente. Tem seu próprio
código, seu próprio banco de dados (SQLite, em `server/data/`) e seu
próprio container Docker. Não compartilha nada com o sistema de reurb
nem com qualquer outro serviço que já rode no VPS.

## Estrutura

- `public/` — front-end (HTML/JS, uma página só)
- `server/` — backend Node.js + Express + SQLite (`server/index.js`, `server/db.js`)
- `Dockerfile`, `docker-compose.yml` — empacotamento isolado
- `.github/workflows/deploy.yml` — deploy automático a cada push na `main`

## Rodando localmente (teste)

```bash
cd server
npm install
PORT=3000 node index.js
```
Depois abra `http://localhost:3000`.

## Deploy automático (GitHub Actions)

A cada push na branch `main`, o workflow `.github/workflows/deploy.yml`
conecta no VPS via SSH e roda `docker compose up -d --build` na pasta do
projeto. A chave SSH nunca aparece no código nem em nenhuma conversa —
fica guardada como *secret* do repositório no GitHub.

### Configurar os secrets (uma vez só)

No GitHub, acesse o repositório → **Settings → Secrets and variables →
Actions → New repository secret** e cadastre:

| Secret | Valor |
|---|---|
| `VPS_HOST` | IP ou domínio do VPS (ex.: `123.45.67.89`) |
| `VPS_USER` | usuário SSH (ex.: `deploy` — recomendado não ser `root`) |
| `VPS_SSH_KEY` | chave SSH privada **dedicada a este deploy** (gere uma nova, não reaproveite a que você já usa para acessar o servidor) |
| `VPS_PORT` | porta SSH, só se não for a 22 (opcional) |
| `VPS_DEPLOY_PATH` | pasta no VPS onde este projeto vai ficar, ex.: `/opt/luops-campanha` (**precisa ser uma pasta nova, separada da do reurb**) |

Para gerar a chave SSH dedicada, no seu computador:
```bash
ssh-keygen -t ed25519 -C "deploy-luops-campanha" -f luops_deploy_key -N ""
```
Isso cria dois arquivos: `luops_deploy_key` (privada — vai no secret
`VPS_SSH_KEY`, conteúdo completo incluindo as linhas `BEGIN`/`END`) e
`luops_deploy_key.pub` (pública — precisa ir para o VPS, no passo abaixo).

## Passo a passo único no VPS (preciso que você ou seu técnico façam isso)

Eu não tenho acesso direto ao seu VPS, então estes passos precisam ser
feitos manualmente, uma única vez:

1. **Autorizar a chave de deploy.** Com acesso SSH normal ao VPS, adicione
   o conteúdo de `luops_deploy_key.pub` ao arquivo
   `~/.ssh/authorized_keys` do usuário que o GitHub Actions vai usar
   (`VPS_USER` acima).

2. **Instalar Docker e Docker Compose**, se ainda não houver:
   ```bash
   curl -fsSL https://get.docker.com | sh
   ```
   (o Docker moderno já inclui `docker compose` embutido)

3. **Criar a pasta de deploy** (a mesma de `VPS_DEPLOY_PATH`):
   ```bash
   sudo mkdir -p /opt/luops-campanha
   sudo chown $VPS_USER:$VPS_USER /opt/luops-campanha
   ```

4. **Apontar o DNS**: no painel do domínio `reurbdigital.com.br`
   (Hostinger), crie um registro **A** para o subdomínio `luops`
   apontando para o IP do VPS:
   ```
   Tipo: A
   Nome: luops
   Valor: <IP do VPS>
   TTL: automático
   ```

5. **Configurar o reverse proxy** (Nginx) para expor o container na
   porta `8130` (conforme `docker-compose.yml`) publicamente, com
   HTTPS. Exemplo de bloco de servidor, a ser salvo em
   `/etc/nginx/sites-available/luops.reurbdigital.com.br` e ativado com
   `ln -s` para `sites-enabled`:
   ```nginx
   server {
       listen 80;
       server_name luops.reurbdigital.com.br;
       location / {
           proxy_pass http://127.0.0.1:8130;
           proxy_set_header Host $host;
           proxy_set_header X-Real-IP $remote_addr;
           proxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for;
           proxy_set_header X-Forwarded-Proto $scheme;
       }
   }
   ```
   Depois rode `sudo nginx -t && sudo systemctl reload nginx` e gere o
   certificado HTTPS (se usar Certbot):
   ```bash
   sudo certbot --nginx -d luops.reurbdigital.com.br
   ```

6. **Fazer o primeiro push** na branch `main` deste repositório — a
   partir daí, o GitHub Actions cuida de tudo automaticamente a cada
   atualização.

## Backup do banco de dados

Os dados ficam no volume Docker `luops_campanha_data` (arquivo SQLite).
Para fazer backup periodicamente:
```bash
docker run --rm -v luops_campanha_data:/data -v $(pwd):/backup \
  alpine cp /data/luops_campanha.db /backup/luops_campanha_$(date +%Y%m%d).db
```
