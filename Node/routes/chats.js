const express = require('express');
const router = express.Router();
const db = require('../config/db');
const AuthMiddleWare = require('../config/middleware');

function isOwner(req) {
  return req.session.userCargo === 'owner';
}

async function getRegrasChat() {
  const r = await db.query(`
    select coalesce(acc.restringir_mesmo_pais, false) as restringir_mesmo_pais,
           acc.nivel_minimo_id,
           coalesce(n.ordem, 0) as nivel_minimo_ordem
    from admin_config ac
    left join admin_config_chat acc on acc.config_id = ac.id
    left join niveis n on n.id = acc.nivel_minimo_id
    where ac.ativo = true
    order by ac.atualizado_em desc
    limit 1
  `);
  return r.rows[0] || { restringir_mesmo_pais: false, nivel_minimo_id: null, nivel_minimo_ordem: 0 };
}

async function getNivelOrdemUsuario(usuarioId) {
  const r = await db.query(
    `select coalesce(n.ordem, 0)::int as ordem, u.pais_id
     from usuarios u
     left join lateral (
       select uc.nivel_atual_id from usuarios_cursos uc
       where uc.usuario_id = u.id
       order by uc.atualizado_em desc nulls last, uc.criado_em desc limit 1
     ) cur on true
     left join niveis n on n.id = cur.nivel_atual_id
     where u.id = $1`,
    [usuarioId]
  );
  return r.rows[0] || { ordem: 0, pais_id: null };
}

// ==========================================
// CHATS & MENSAGENS
// ==========================================
router.get('/conversas', AuthMiddleWare, async (req, res) => {
  try {
    const { busca } = req.query;
    const params = [req.session.userId];
    const filtroBusca = busca
      ? (params.push(`%${busca}%`), ` and (u.nome ilike $2 or u.apelido ilike $2 or u.email ilike $2 or coalesce(um.conteudo, '') ilike $2)`)
      : '';

    const r = await db.query(
      `select c.id as chat_id, c.tipo, c.estado, c.criado_em,
              u.id as contato_id, u.nome as contato_nome, u.apelido as contato_apelido,
              u.perfil as contato_perfil, u.foto as contato_foto, p.nome as pais_nome,
              um.conteudo as ultima_mensagem, um.enviado_em as ultima_mensagem_em,
              coalesce((
                select count(*)::int from chats_mensagens m
                where m.chat_id = c.id and m.remetente_id <> $1 and m.apagado_em is null
                  and (cp_me.ultima_leitura_em is null or m.enviado_em > cp_me.ultima_leitura_em)
              ), 0) as nao_lidas
       from chats c
       join chats_participantes cp_me on cp_me.chat_id = c.id and cp_me.usuario_id = $1 and cp_me.saiu_em is null
       join chats_participantes cp_other on cp_other.chat_id = c.id and cp_other.usuario_id <> $1 and cp_other.saiu_em is null
       join usuarios u on u.id = cp_other.usuario_id
       left join b_paises p on p.id = u.pais_id
       left join lateral (
         select m.conteudo, m.enviado_em from chats_mensagens m
         where m.chat_id = c.id and m.apagado_em is null
         order by m.enviado_em desc, m.id desc limit 1
       ) um on true
       where c.estado <> 'arquivado' ${filtroBusca}
       order by (case when u.perfil = 'owner' then 0 else 1 end), um.enviado_em desc nulls last, c.criado_em desc`,
      params
    );
    return res.json({ success: true, dados: r.rows });
  } catch (e) {
    return res.status(500).json({ success: false, message: 'Erro Blingua: ' + e.message });
  }
});

router.get('/contatos', AuthMiddleWare, async (req, res) => {
  try {
    const { pais_id, busca } = req.query;
    const params = [req.session.userId];
    let q = `select u.id, u.nome, u.apelido, u.email, u.perfil, u.foto, u.pais_id, p.nome as pais_nome
             from usuarios u left join b_paises p on p.id = u.pais_id
             where u.id <> $1 and u.ativo = true`;

    if (!isOwner(req)) {
      const regras = await getRegrasChat();
      const eu = await getNivelOrdemUsuario(req.session.userId);
      if (regras.nivel_minimo_id && eu.ordem < regras.nivel_minimo_ordem) q += ` and u.perfil = 'owner'`;
      else if (regras.restringir_mesmo_pais && eu.pais_id) {
        params.push(eu.pais_id);
        q += ` and (u.perfil = 'owner' or u.pais_id = $${params.length})`;
      }
    }
    if (pais_id) { params.push(pais_id); q += ` and u.pais_id = $${params.length}`; }
    if (busca) { params.push(`%${busca}%`); q += ` and (u.nome ilike $${params.length} or u.apelido ilike $${params.length} or u.email ilike $${params.length})`; }
    q += ` order by (case when u.perfil = 'owner' then 0 else 1 end), u.nome asc`;

    const r = await db.query(q, params);
    return res.json({ success: true, dados: r.rows });
  } catch (e) {
    return res.status(500).json({ success: false, message: 'Erro Blingua: ' + e.message });
  }
});

router.post('/abrir', AuthMiddleWare, async (req, res) => {
  try {
    const { destinatario_id } = req.body;
    if (!destinatario_id) return res.status(400).json({ success: false, message: 'destinatario_id em falta!' });
    if (destinatario_id === req.session.userId) return res.status(400).json({ success: false, message: 'Chat inválido' });

    const alvoRes = await db.query('select id, perfil, pais_id, ativo from usuarios where id=$1', [destinatario_id]);
    const alvo = alvoRes.rows[0];
    if (!alvo || !alvo.ativo) return res.status(404).json({ success: false, message: 'Usuário não encontrado' });

    if (!isOwner(req) && alvo.perfil !== 'owner') {
      const regras = await getRegrasChat();
      const eu = await getNivelOrdemUsuario(req.session.userId);
      if (regras.nivel_minimo_id && eu.ordem < regras.nivel_minimo_ordem) return res.status(403).json({ success: false, message: 'Nível insuficiente.' });
      if (regras.restringir_mesmo_pais && eu.pais_id && alvo.pais_id && eu.pais_id !== alvo.pais_id) return res.status(403).json({ success: false, message: 'Restrito ao mesmo país.' });
    }

    const existente = await db.query(
      `select c.* from chats c
       join chats_participantes cp1 on cp1.chat_id = c.id and cp1.usuario_id = $1
       join chats_participantes cp2 on cp2.chat_id = c.id and cp2.usuario_id = $2
       where c.tipo = 'privado' limit 1`,
      [req.session.userId, destinatario_id]
    );
    if (existente.rows[0]) return res.json({ success: true, dados: existente.rows[0] });

    const criado = await db.query(`insert into chats (tipo, estado, criado_em) values ('privado', 'ativo', now()) returning *`);
    const chat = criado.rows[0];
    await db.query(`insert into chats_participantes (chat_id, usuario_id, entrou_em) values ($1, $2, now()), ($1, $3, now())`, [chat.id, req.session.userId, destinatario_id]);

    if (isOwner(req)) {
      await db.query(`insert into b_logs (usuario_id, acao, entidade, entidade_id, dados, criado_em) values ($1, 'abrir_chat_owner', 'chats', $2, $3::jsonb, now())`, [req.session.userId, chat.id, JSON.stringify({ destinatario_id })]);
    }
    return res.status(201).json({ success: true, dados: chat });
  } catch (e) {
    return res.status(500).json({ success: false, message: 'Erro Blingua: ' + e.message });
  }
});

router.get('/mensagens', AuthMiddleWare, async (req, res) => {
  try {
    const { chat_id, limit, antes_id } = req.query;
    if (!chat_id) return res.status(400).json({ success: false, message: 'chat_id em falta!' });

    const part = await db.query('select id from chats_participantes where chat_id=$1 and usuario_id=$2 and saiu_em is null limit 1', [chat_id, req.session.userId]);
    if (!part.rows[0]) return res.status(403).json({ success: false, message: 'Sem acesso ao chat' });

    const params = [chat_id];
    let q = `select m.id, m.chat_id, m.remetente_id, m.conteudo, m.ficheiro_url, m.enviado_em, m.editado_em, m.apagado_em, m.entregue_em, m.vista_em,
                    u.nome as remetente_nome, u.perfil as remetente_perfil
             from chats_mensagens m left join usuarios u on u.id = m.remetente_id
             where m.chat_id = $1 and m.apagado_em is null`;
    if (antes_id) { params.push(Number(antes_id)); q += ` and m.id < $${params.length}`; }
    params.push(Math.min(Math.max(Number(limit) || 50, 1), 100));
    q += ` order by m.enviado_em desc, m.id desc limit $${params.length}`;

    const r = await db.query(q, params);
    return res.json({ success: true, dados: r.rows.reverse() });
  } catch (e) {
    return res.status(500).json({ success: false, message: 'Erro Blingua: ' + e.message });
  }
});

router.post('/mensagens', AuthMiddleWare, async (req, res) => {
  try {
    const { chat_id, conteudo, ficheiro_url } = req.body;
    const texto = String(conteudo || '').trim();
    if (!chat_id || (!texto && !ficheiro_url)) return res.status(400).json({ success: false, message: 'Informações incompletas!' });

    const chatRes = await db.query('select estado from chats where id=$1 limit 1', [chat_id]);
    if (!chatRes.rows[0]) return res.status(404).json({ success: false, message: 'Chat não encontrado' });
    if (chatRes.rows[0].estado !== 'ativo' && !isOwner(req)) return res.status(403).json({ success: false, message: 'Chat bloqueado ou arquivado' });

    const part = await db.query('select id from chats_participantes where chat_id=$1 and usuario_id=$2 and saiu_em is null limit 1', [chat_id, req.session.userId]);
    if (!part.rows[0]) return res.status(403).json({ success: false, message: 'Sem acesso ao chat' });

    const msgRes = await db.query(
      `insert into chats_mensagens (chat_id, remetente_id, conteudo, ficheiro_url, enviado_em, entregue_em)
       values ($1, $2, $3, $4, now(), now()) returning *`,
      [chat_id, req.session.userId, texto || null, ficheiro_url || null]
    );
    await db.query('update chats_participantes set ultima_leitura_em = now() where chat_id=$1 and usuario_id=$2', [chat_id, req.session.userId]);
    return res.status(201).json({ success: true, dados: msgRes.rows[0] });
  } catch (e) {
    return res.status(500).json({ success: false, message: 'Erro Blingua: ' + e.message });
  }
});

router.put('/mensagens/lidas', AuthMiddleWare, async (req, res) => {
  try {
    const { chat_id } = req.body;
    if (!chat_id) return res.status(400).json({ success: false, message: 'chat_id em falta!' });
    await db.query('update chats_participantes set ultima_leitura_em = now() where chat_id=$1 and usuario_id=$2', [chat_id, req.session.userId]);
    await db.query(`update chats_mensagens set vista_em = coalesce(vista_em, now()) where chat_id = $1 and remetente_id <> $2 and vista_em is null`, [chat_id, req.session.userId]);
    return res.json({ success: true });
  } catch (e) {
    return res.status(500).json({ success: false, message: 'Erro Blingua: ' + e.message });
  }
});

router.put('/estado', AuthMiddleWare, async (req, res) => {
  if (!isOwner(req)) return res.status(401).json({ success: false, message: 'Acesso Negado' });
  try {
    const { chat_id, estado } = req.body;
    if (!chat_id || !['ativo', 'bloqueado', 'arquivado'].includes(estado)) return res.status(400).json({ success: false, message: 'Estado inválido' });
    const r = await db.query('update chats set estado = $1 where id = $2 returning *', [estado, chat_id]);
    if (!r.rows[0]) return res.status(404).json({ success: false, message: 'Chat não encontrado' });
    await db.query(`insert into b_logs (usuario_id, acao, entidade, entidade_id, dados, criado_em) values ($1, 'alterar_estado_chat', 'chats', $2, $3::jsonb, now())`, [req.session.userId, chat_id, JSON.stringify({ estado })]);
    return res.json({ success: true, dados: r.rows[0] });
  } catch (e) {
    return res.status(500).json({ success: false, message: 'Erro Blingua: ' + e.message });
  }
});

router.get('/pedidos', AuthMiddleWare, async (req, res) => {
  if (!isOwner(req)) return res.status(401).json({ success: false, message: 'Acesso Negado' });
  try {
    const { estado } = req.query;
    const params = [];
    let q = `select cp.*, us.nome as solicitante_nome, ud.nome as destinatario_nome, m.titulo as modulo_titulo
             from chats_pedidos cp
             left join usuarios us on us.id = cp.solicitante_id
             left join usuarios ud on ud.id = cp.destinatario_id
             left join modulos m on m.id = cp.modulo_id where 1=1`;
    if (estado) { params.push(estado); q += ` and cp.estado = $${params.length}`; }
    q += ' order by cp.solicitado_em desc';
    const r = await db.query(q, params);
    return res.json({ success: true, dados: r.rows });
  } catch (e) {
    return res.status(500).json({ success: false, message: 'Erro Blingua: ' + e.message });
  }
});

router.put('/pedidos', AuthMiddleWare, async (req, res) => {
  if (!isOwner(req)) return res.status(401).json({ success: false, message: 'Acesso Negado' });
  try {
    const { id, estado } = req.body;
    if (!id || !['aprovado', 'rejeitado'].includes(estado)) return res.status(400).json({ success: false, message: 'Dados inválidos' });
    const r = await db.query(`update chats_pedidos set estado = $1, respondido_em = now() where id = $2 returning *`, [estado, Number(id)]);
    if (!r.rows[0]) return res.status(404).json({ success: false, message: 'Pedido não encontrado' });
    return res.json({ success: true, dados: r.rows[0] });
  } catch (e) {
    return res.status(500).json({ success: false, message: 'Erro Blingua: ' + e.message });
  }
});

// ==========================================
// NOTIFICAÇÕES (tabela: notificacoes)
// ==========================================
router.get('/notificacoes', AuthMiddleWare, async (req, res) => {
  try {
    const params = [req.session.userId];
    const extra = isOwner(req) ? ' or usuario_id is null' : '';
    const r = await db.query(
      `select id, usuario_id, tipo, titulo, conteudo, referencia_tipo, referencia_id, lida, criada_em
       from notificacoes
       where usuario_id = $1 ${extra}
       order by criada_em desc limit 100`,
      params
    );
    return res.json({ success: true, dados: r.rows });
  } catch (e) {
    return res.status(500).json({ success: false, message: 'Erro Blingua: ' + e.message });
  }
});

router.post('/notificacoes', AuthMiddleWare, async (req, res) => {
  if (!isOwner(req)) return res.status(401).json({ success: false, message: 'Acesso Negado' });
  try {
    const { usuario_id, tipo = 'aviso', titulo, conteudo } = req.body;
    if (!titulo && !conteudo) return res.status(400).json({ success: false, message: 'Título ou conteúdo obrigatório' });

    if (!usuario_id || usuario_id === 'todos') {
      const users = await db.query('select id from usuarios where ativo = true');
      for (const u of users.rows) {
        await db.query(
          `insert into notificacoes (usuario_id, tipo, titulo, conteudo, lida, criada_em)
           values ($1, $2, $3, $4, false, now())`,
          [u.id, tipo, titulo || 'Aviso da plataforma', conteudo || '']
        );
      }
      await db.query(`insert into b_logs (usuario_id, acao, entidade, entidade_id, dados, criado_em) values ($1, 'enviar_aviso_global', 'notificacoes', 'todos', $2::jsonb, now())`, [req.session.userId, JSON.stringify({ titulo, total: users.rows.length })]);
      return res.status(201).json({ success: true, message: 'Aviso enviado a todos os usuários' });
    }

    const r = await db.query(
      `insert into notificacoes (usuario_id, tipo, titulo, conteudo, lida, criada_em)
       values ($1, $2, $3, $4, false, now()) returning *`,
      [usuario_id, tipo, titulo || 'Aviso', conteudo || '']
    );
    return res.status(201).json({ success: true, dados: r.rows[0] });
  } catch (e) {
    return res.status(500).json({ success: false, message: 'Erro Blingua: ' + e.message });
  }
});

router.patch('/notificacoes/lida', AuthMiddleWare, async (req, res) => {
  try {
    const { id, todas } = req.body;
    if (todas) {
      await db.query('update notificacoes set lida = true where usuario_id = $1', [req.session.userId]);
      return res.json({ success: true });
    }
    if (!id) return res.status(400).json({ success: false, message: 'id em falta' });
    await db.query('update notificacoes set lida = true where id = $1 and (usuario_id = $2 or $3)', [id, req.session.userId, isOwner(req)]);
    return res.json({ success: true });
  } catch (e) {
    return res.status(500).json({ success: false, message: 'Erro Blingua: ' + e.message });
  }
});

// ==========================================
// LOGS (tabela: b_logs) — SOMENTE OWNER
// ==========================================
router.get('/logs', AuthMiddleWare, async (req, res) => {
  if (!isOwner(req)) return res.status(401).json({ success: false, message: 'Acesso Negado' });
  try {
    const { entidade, limit = 100 } = req.query;
    const params = [];
    let q = `select l.id, l.usuario_id, l.acao, l.entidade, l.entidade_id, l.dados, l.criado_em,
                    u.nome as usuario_nome, u.email as usuario_email
             from b_logs l left join usuarios u on u.id = l.usuario_id where 1=1`;
    if (entidade) { params.push(entidade); q += ` and l.entidade = $${params.length}`; }
    params.push(Math.min(Math.max(Number(limit) || 100, 1), 300));
    q += ` order by l.criado_em desc limit $${params.length}`;

    const r = await db.query(q, params);
    return res.json({ success: true, dados: r.rows });
  } catch (e) {
    return res.status(500).json({ success: false, message: 'Erro Blingua: ' + e.message });
  }
});













// ==========================================
// NOTIFICAÇÕES (separadas)
// ==========================================
router.get('/notificacoes', AuthMiddleWare, async (req, res) => {
  try {
    const params = [req.session.userId];
    const extra = isOwner(req) ? ' or usuario_id is null' : '';
    const r = await db.query(
      `select id, usuario_id, tipo, titulo, conteudo, referencia_tipo, referencia_id, lida, criada_em
       from notificacoes
       where usuario_id = $1 ${extra}
       order by criada_em desc limit 100`,
      params
    );
    return res.json({ success: true, dados: r.rows });
  } catch (e) {
    return res.status(500).json({ success: false, message: 'Erro Blingua: ' + e.message });
  }
});

router.post('/notificacoes', AuthMiddleWare, async (req, res) => {
  if (!isOwner(req)) return res.status(401).json({ success: false, message: 'Acesso Negado' });
  try {
    const { usuario_id, tipo = 'aviso', titulo, conteudo } = req.body;
    if (!titulo && !conteudo) return res.status(400).json({ success: false, message: 'Título ou conteúdo obrigatório' });

    if (!usuario_id || usuario_id === 'todos') {
      const users = await db.query('select id from usuarios where ativo = true');
      for (const u of users.rows) {
        await db.query(
          `insert into notificacoes (usuario_id, tipo, titulo, conteudo, lida, criada_em)
           values ($1, $2, $3, $4, false, now())`,
          [u.id, tipo, titulo || 'Aviso da plataforma', conteudo || '']
        );
      }
      await db.query(
        `insert into b_logs (usuario_id, acao, entidade, entidade_id, dados, criado_em)
         values ($1, 'enviar_aviso_global', 'notificacoes', 'todos', $2::jsonb, now())`,
        [req.session.userId, JSON.stringify({ titulo, total: users.rows.length })]
      );
      return res.status(201).json({ success: true, message: 'Aviso enviado a todos os usuários' });
    }

    const r = await db.query(
      `insert into notificacoes (usuario_id, tipo, titulo, conteudo, lida, criada_em)
       values ($1, $2, $3, $4, false, now()) returning *`,
      [usuario_id, tipo, titulo || 'Aviso', conteudo || '']
    );
    return res.status(201).json({ success: true, dados: r.rows[0] });
  } catch (e) {
    return res.status(500).json({ success: false, message: 'Erro Blingua: ' + e.message });
  }
});

router.patch('/notificacoes/lida', AuthMiddleWare, async (req, res) => {
  try {
    const { id, todas } = req.body;
    if (todas) {
      await db.query('update notificacoes set lida = true where usuario_id = $1', [req.session.userId]);
      return res.json({ success: true });
    }
    if (!id) return res.status(400).json({ success: false, message: 'id em falta' });
    await db.query(
      'update notificacoes set lida = true where id = $1 and (usuario_id = $2 or $3)',
      [id, req.session.userId, isOwner(req)]
    );
    return res.json({ success: true });
  } catch (e) {
    return res.status(500).json({ success: false, message: 'Erro Blingua: ' + e.message });
  }
});

// ==========================================
// ALERTAS DE MENSAGENS RECEBIDAS PELO OWNER/ADMIN
// ==========================================
router.get('/alertas-mensagens', AuthMiddleWare, async (req, res) => {
  if (!isOwner(req) && req.session.userCargo !== 'admin') {
    return res.status(401).json({ success: false, message: 'Acesso Negado' });
  }
  try {
    const r = await db.query(
      `select m.id, m.chat_id, m.conteudo, m.enviado_em,
              u.id as remetente_id, u.nome as remetente_nome, u.perfil as remetente_perfil
       from chats_mensagens m
       join chats_participantes cp on cp.chat_id = m.chat_id and cp.usuario_id = $1 and cp.saiu_em is null
       join usuarios u on u.id = m.remetente_id
       where m.remetente_id <> $1 and m.apagado_em is null and u.perfil not in ('owner', 'admin')
       order by m.enviado_em desc limit 50`,
      [req.session.userId]
    );
    return res.json({ success: true, dados: r.rows });
  } catch (e) {
    return res.status(500).json({ success: false, message: 'Erro Blingua: ' + e.message });
  }
});

// ==========================================
// LOGS (b_logs) — SOMENTE OWNER
// ==========================================
router.get('/logs', AuthMiddleWare, async (req, res) => {
  if (!isOwner(req)) return res.status(401).json({ success: false, message: 'Acesso Negado' });
  try {
    const { entidade, limit = 100 } = req.query;
    const params = [];
    let q = `select l.id, l.usuario_id, l.acao, l.entidade, l.entidade_id, l.dados, l.criado_em,
                    u.nome as usuario_nome, u.email as usuario_email
             from b_logs l left join usuarios u on u.id = l.usuario_id where 1=1`;
    if (entidade) {
      params.push(entidade);
      q += ` and l.entidade = $${params.length}`;
    }
    params.push(Math.min(Math.max(Number(limit) || 100, 1), 300));
    q += ` order by l.criado_em desc limit $${params.length}`;

    const r = await db.query(q, params);
    return res.json({ success: true, dados: r.rows });
  } catch (e) {
    return res.status(500).json({ success: false, message: 'Erro Blingua: ' + e.message });
  }
});
module.exports = router;