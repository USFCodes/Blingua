const express = require('express');
const router = express.Router();
const db = require('../config/db');
const AuthMiddleWare = require('../config/middleware');

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

function soOwner(req, res, next) {
    if (req.session?.userCargo !== 'owner') {
        return res.status(401).json({ success: false, message: 'Acesso Negado' });
    }
    return next();
}

router.get('/cards', AuthMiddleWare, soOwner, async (req, res) => {
    try {
        const dias = Math.min(Math.max(Number(req.query.dias) || 30, 1), 365);
        const r = await db.query(
            `select
                (select coalesce(sum(total_valor), 0)::numeric from usuarios_pagamentos where estado = 'confirmado') as receita_confirmada,
                (select count(*)::int from usuarios where coalesce(perfil, '') <> 'owner') as contas_registadas,
                (select count(distinct usuario_id)::int from usuarios_atividade where iniciado_em >= now() - ($1 || ' days')::interval) as alunos_ativos,
                (select count(*)::int from usuarios_pagamentos where estado = 'pendente') as faturas_pendentes,
                (select coalesce(sum(total_valor), 0)::numeric from usuarios_pagamentos where estado = 'pendente') as valor_pendente`,
            [dias]
        );
        return res.status(200).json({ success: true, dados: r.rows[0] });
    } catch (e) {
        return res.status(500).json({ success: false, message: 'Erro Blingua: ' + e.message });
    }
});

router.get('/paises', AuthMiddleWare, soOwner, async (req, res) => {
    try {
        const r = await db.query(
            `select p.id as pais_id,
                    p.nome as pais_nome,
                    p.indicativo,
                    p.moeda,
                    p.simbolo,
                    count(distinct u.id)::int as total_alunos,
                    count(distinct u.id) filter (where u.ativo = true)::int as alunos_ativos_conta,
                    count(distinct up.id) filter (where up.estado = 'pendente')::int as faturas_pendentes,
                    coalesce(sum(up.total_valor) filter (where up.estado = 'confirmado'), 0)::numeric as receita_confirmada
             from b_paises p
             left join usuarios u on u.pais_id = p.id and coalesce(u.perfil, '') <> 'owner'
             left join saldo s on s.usuario_id = u.id
             left join usuarios_pagamentos up on up.usuario_saldo_id = s.id and up.pais_id = p.id
             where p.ativo = true
             group by p.id, p.nome, p.indicativo, p.moeda, p.simbolo
             order by total_alunos desc, p.nome asc`
        );
        return res.status(200).json({ success: true, dados: r.rows });
    } catch (e) {
        return res.status(500).json({ success: false, message: 'Erro Blingua: ' + e.message });
    }
});

router.get('/niveis', AuthMiddleWare, soOwner, async (req, res) => {
    try {
        const dias = Math.min(Math.max(Number(req.query.dias) || 30, 1), 365);
        const r = await db.query(
            `select n.id as nivel_id,
                    n.codigo as nivel_codigo,
                    n.nome as nivel_nome,
                    n.ordem,
                    count(distinct uc.usuario_id)::int as alunos_ativos
             from niveis n
             left join usuarios_cursos uc on uc.nivel_atual_id = n.id
             left join usuarios_atividade ua
               on ua.usuario_id = uc.usuario_id
              and ua.iniciado_em >= now() - ($1 || ' days')::interval
             where n.ativo = true
             group by n.id, n.codigo, n.nome, n.ordem
             order by n.ordem asc nulls last, n.codigo asc`,
            [dias]
        );
        const maxNivel = Math.max(...r.rows.map((row) => Number(row.alunos_ativos) || 0), 1);
        const dados = r.rows.map((row) => ({
            ...row,
            percentual: Number((((Number(row.alunos_ativos) || 0) / maxNivel) * 100).toFixed(1)),
        }));
        return res.status(200).json({ success: true, dados });
    } catch (e) {
        return res.status(500).json({ success: false, message: 'Erro Blingua: ' + e.message });
    }
});

router.get('/pagamentos', AuthMiddleWare, soOwner, async (req, res) => {
    try {
        const limit = Math.min(Math.max(Number(req.query.limit) || 10, 1), 50);
        const r = await db.query(
            `select up.id as pagamento_id,
                    up.total_valor as valor,
                    up.moeda,
                    up.quantidade_peng as bills,
                    up.referencia,
                    up.estado,
                    up.criado_em,
                    u.id as aluno_id,
                    u.nome as aluno_nome,
                    u.apelido as aluno_apelido,
                    u.local as aluno_local,
                    p.nome as pais_nome
             from usuarios_pagamentos up
             left join saldo s on s.id = up.usuario_saldo_id
             left join usuarios u on u.id = s.usuario_id
             left join b_paises p on p.id = up.pais_id
             order by up.criado_em desc
             limit $1`,
            [limit]
        );
        return res.status(200).json({ success: true, dados: r.rows });
    } catch (e) {
        return res.status(500).json({ success: false, message: 'Erro Blingua: ' + e.message });
    }
});

router.get('/destaques', AuthMiddleWare, soOwner, async (req, res) => {
    try {
        const { nivel_codigo, nivel_id } = req.query;
        const limit = Math.min(Math.max(Number(req.query.limit) || 10, 1), 50);
        const params = [];
        let filtro = '';

        if (nivel_id && UUID_RE.test(String(nivel_id))) {
            params.push(nivel_id);
            filtro = 'where n.id = $1';
        } else if (nivel_codigo) {
            params.push(String(nivel_codigo).trim().toUpperCase());
            filtro = 'where upper(n.codigo) = $1';
        }

        params.push(limit);
        const r = await db.query(
            `select u.id as usuario_id,
                    u.nome,
                    u.apelido,
                    u.local,
                    coalesce(ua.pais_id, u.pais_id) as pais_id,
                    p.nome as pais_nome,
                    n.id as nivel_id,
                    n.codigo as nivel_codigo,
                    n.nome as nivel_nome,
                    coalesce(round(max(ua.mf)::numeric, 2), 0) as melhor_mf,
                    coalesce(round(avg(ua.mf)::numeric, 2), 0) as media_mf
             from usuarios_avaliacoes ua
             join usuarios_cursos uc on uc.id = ua.usuario_curso_id
             join usuarios u on u.id = uc.usuario_id
             left join niveis n on n.id = coalesce(ua.nivel_id, uc.nivel_atual_id)
             left join b_paises p on p.id = coalesce(ua.pais_id, u.pais_id)
             ${filtro}
             group by u.id, u.nome, u.apelido, u.local, coalesce(ua.pais_id, u.pais_id), p.nome, n.id, n.codigo, n.nome
             order by melhor_mf desc, media_mf desc, u.nome asc
             limit $${params.length}`,
            params
        );

        const dados = r.rows.map((row, idx) => ({ posicao: idx + 1, ...row }));
        return res.status(200).json({ success: true, dados });
    } catch (e) {
        return res.status(500).json({ success: false, message: 'Erro Blingua: ' + e.message });
    }
});

router.get('/faturas/:id', AuthMiddleWare, soOwner, async (req, res) => {
    try {
        const { id } = req.params;
        if (!UUID_RE.test(id)) {
            return res.status(400).json({ success: false, message: 'ID de fatura inválido' });
        }

        const r = await db.query(
            `select up.*,
                    u.nome as aluno_nome,
                    u.apelido as aluno_apelido,
                    u.email as aluno_email,
                    u.local as aluno_local,
                    p.nome as pais_nome,
                    spm.tipo as metodo_tipo,
                    spm.banco as metodo_banco,
                    spm.titular as metodo_titular
             from usuarios_pagamentos up
             left join saldo s on s.id = up.usuario_saldo_id
             left join usuarios u on u.id = s.usuario_id
             left join b_paises p on p.id = up.pais_id
             left join saldo_paga_metodos spm on spm.id = up.metodo_id
             where up.id = $1
             limit 1`,
            [id]
        );

        if (!r.rows[0]) {
            return res.status(404).json({ success: false, message: 'Fatura não encontrada' });
        }

        return res.status(200).json({ success: true, dados: r.rows[0] });
    } catch (e) {
        return res.status(500).json({ success: false, message: 'Erro Blingua: ' + e.message });
    }
});








// Países (criar e atualizar)
router.post('/paises', AuthMiddleWare, soOwner, async (req, res) => {
  try {
    const { nome, indicativo, moeda, simbolo } = req.body;
    if (!nome || !moeda) return res.status(400).json({ success: false, message: 'Nome e moeda obrigatórios' });

    const r = await db.query(
      `insert into b_paises (nome, indicativo, moeda, simbolo, ativo)
       values ($1, $2, $3, $4, true) returning *`,
      [nome.trim(), indicativo || null, moeda.trim().toUpperCase(), simbolo || moeda.trim().toUpperCase()]
    );
    return res.status(201).json({ success: true, dados: r.rows[0] });
  } catch (e) {
    return res.status(500).json({ success: false, message: e.message });
  }
});

router.patch('/paises/:id', AuthMiddleWare, soOwner, async (req, res) => {
  try {
    const { ativo, moeda, simbolo } = req.body;
    const r = await db.query(
      `update b_paises
       set ativo = coalesce($1, ativo),
           moeda = coalesce($2, moeda),
           simbolo = coalesce($3, simbolo)
       where id = $4 returning *`,
      [ativo, moeda ? moeda.toUpperCase() : null, simbolo || null, req.params.id]
    );
    return res.json({ success: true, dados: r.rows[0] });
  } catch (e) {
    return res.status(500).json({ success: false, message: e.message });
  }
});

// Moedas (atualiza moeda do país)
router.post('/moedas', AuthMiddleWare, soOwner, async (req, res) => {
  try {
    const { pais_id, moeda, simbolo } = req.body;
    if (!pais_id || !moeda) return res.status(400).json({ success: false, message: 'pais_id e moeda obrigatórios' });

    const r = await db.query(
      `update b_paises set moeda = $1, simbolo = $2 where id = $3 returning *`,
      [moeda.trim().toUpperCase(), simbolo || moeda.trim().toUpperCase(), pais_id]
    );
    return res.json({ success: true, dados: r.rows[0] });
  } catch (e) {
    return res.status(500).json({ success: false, message: e.message });
  }
});

// Métodos de pagamento (listar e criar)
router.get('/metodos-pagamento', AuthMiddleWare, soOwner, async (req, res) => {
  try {
    const r = await db.query(`select * from saldo_paga_metodos order by criado_em desc`);
    return res.json({ success: true, dados: r.rows });
  } catch (e) {
    return res.status(500).json({ success: false, message: e.message });
  }
});

router.post('/metodos-pagamento', AuthMiddleWare, soOwner, async (req, res) => {
  try {
    const { tipo, banco, titular, numero_conta } = req.body;
    if (!tipo || !banco || !titular || !numero_conta) {
      return res.status(400).json({ success: false, message: 'Campos obrigatórios em falta' });
    }

    const r = await db.query(
      `insert into saldo_paga_metodos (tipo, banco, titular, numero_conta, ativo, criado_em)
       values ($1, $2, $3, $4, true, now()) returning *`,
      [tipo.trim(), banco.trim(), titular.trim(), numero_conta.trim()]
    );
    return res.status(201).json({ success: true, dados: r.rows[0] });
  } catch (e) {
    return res.status(500).json({ success: false, message: e.message });
  }
});
module.exports = router;