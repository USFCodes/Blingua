const express = require("express");
const router = express.Router();
const db = require("../config/db");
const AuthMiddleWare = require("../config/middleware");

function isOwnerOrAdmin(req) {
  return ["owner", "admin"].includes(req.session.userCargo);
}

router.get("/", AuthMiddleWare, async (req, res) => {
  if (!isOwnerOrAdmin(req)) {
    return res.status(401).json({ success: false, message: "Acesso Negado" });
  }
  try {
    const r = await db.query(
      `select id, usuario_id, tipo, titulo, conteudo, referencia_tipo, referencia_id, lida, criada_em
       from notificacoes
       where usuario_id = $1 or usuario_id is null
       order by criada_em desc
       limit 100`,
      [req.session.userId]
    );
    return res.json({ success: true, dados: r.rows });
  } catch (e) {
    return res.status(500).json({ success: false, message: "Erro Blingua: " + e.message });
  }
});

router.get("/alertas", AuthMiddleWare, async (req, res) => {
  if (!isOwnerOrAdmin(req)) {
    return res.status(401).json({ success: false, message: "Acesso Negado" });
  }
  try {
    const r = await db.query(
      `select m.id, m.chat_id, m.conteudo, m.enviado_em as criada_em,
              u.id as remetente_id, u.nome as remetente_nome, u.perfil as remetente_perfil
       from chats_mensagens m
       join chats_participantes cp on cp.chat_id = m.chat_id and cp.usuario_id = $1 and cp.saiu_em is null
       join usuarios u on u.id = m.remetente_id
       where m.remetente_id <> $1 and m.apagado_em is null and u.perfil not in ('owner', 'admin')
       order by m.enviado_em desc
       limit 100`,
      [req.session.userId]
    );
    return res.json({ success: true, dados: r.rows });
  } catch (e) {
    return res.status(500).json({ success: false, message: "Erro Blingua: " + e.message });
  }
});

router.get("/logs", AuthMiddleWare, async (req, res) => {
  if (!isOwnerOrAdmin(req)) {
    return res.status(401).json({ success: false, message: "Acesso Negado" });
  }
  try {
    const r = await db.query(
      `select l.id, l.usuario_id, l.acao, l.entidade, l.entidade_id, l.dados, l.criado_em,
              u.nome as usuario_nome, u.email as usuario_email, u.perfil as usuario_perfil
       from b_logs l
       left join usuarios u on u.id = l.usuario_id
       order by l.criado_em desc
       limit 150`
    );
    return res.json({ success: true, dados: r.rows });
  } catch (e) {
    return res.status(500).json({ success: false, message: "Erro Blingua: " + e.message });
  }
});

router.patch("/lida", AuthMiddleWare, async (req, res) => {
  if (!isOwnerOrAdmin(req)) {
    return res.status(401).json({ success: false, message: "Acesso Negado" });
  }
  try {
    const { id, todas } = req.body || {};
    if (todas) {
      await db.query(
        "update notificacoes set lida = true where usuario_id = $1 or usuario_id is null",
        [req.session.userId]
      );
      return res.json({ success: true });
    }
    if (!id) {
      return res.status(400).json({ success: false, message: "id em falta" });
    }
    await db.query("update notificacoes set lida = true where id = $1", [id]);
    return res.json({ success: true });
  } catch (e) {
    return res.status(500).json({ success: false, message: "Erro Blingua: " + e.message });
  }
});

module.exports = router;