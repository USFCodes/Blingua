const express = require('express');
const router = express.Router();
const db = require('../config/db');
const AuthMiddleWare = require('../config/middleware');

async function getConfigAtivaId() {
    const r = await db.query(
        'select id from admin_config where ativo = true order by atualizado_em desc limit 1'
    );
    return r.rows[0]?.id || null;
}

function logAudit(usuarioId, acao, entidade, entidadeId, dados) {
    return db.query(
        `insert into b_logs (usuario_id, acao, entidade, entidade_id, dados, criado_em)
         values ($1, $2, $3, $4, $5::jsonb, now())`,
        [usuarioId, acao, entidade, String(entidadeId), JSON.stringify(dados)]
    );
}

function soOwner(req, res) {
    if (req.session.userCargo !== 'owner') {
        res.status(401).json({ success: false, message: 'Acesso Negado' });
        return false;
    }
    return true;
}

// b_anos: listar, criar (1/1/ano -> 31/12/ano) e atualizar
router.get('/anos', AuthMiddleWare, async (req, res) => {
    if (!soOwner(req, res)) return;
    try {
        const r = await db.query(
            'select id, ano, data_inicio, data_fim, ativo from b_anos order by ano desc'
        );
        return res.status(200).json({ success: true, dados: r.rows });
    } catch (e) {
        return res.status(500).json({ success: false, message: 'Erro Blingua: ' + e.message });
    }
});

router.post('/anos', AuthMiddleWare, async (req, res) => {
    if (!soOwner(req, res)) return;
    try {
        const ano = String(req.body?.ano ?? '').trim();
        const ativo = Boolean(req.body?.ativo);
        if (!ano) return res.status(400).json({ success: false, message: 'Ano obrigatório' });

        if (ativo) await db.query('update b_anos set ativo = false where ativo = true');

        const r = await db.query(
            `insert into b_anos (ano, data_inicio, data_fim, ativo)
             values ($1, $2::date, $3::date, $4)
             returning id, ano, data_inicio, data_fim, ativo`,
            [ano, `${ano}-01-01`, `${ano}-12-31`, ativo]
        );
        await logAudit(req.session.userId, 'criar_ano', 'b_anos', r.rows[0].id, { ano, ativo });
        return res.status(201).json({ success: true, dados: r.rows[0] });
    } catch (e) {
        return res.status(500).json({ success: false, message: 'Erro Blingua: ' + e.message });
    }
});

router.put('/anos/:id', AuthMiddleWare, async (req, res) => {
    if (!soOwner(req, res)) return;
    try {
        const { id } = req.params;
        const atual = await db.query('select id, ano, ativo from b_anos where id = $1', [id]);
        if (!atual.rows[0]) return res.status(404).json({ success: false, message: 'Ano não encontrado' });

        const ano = req.body?.ano !== undefined ? String(req.body.ano).trim() : atual.rows[0].ano;
        const ativo = req.body?.ativo !== undefined ? Boolean(req.body.ativo) : atual.rows[0].ativo;

        if (ativo) await db.query('update b_anos set ativo = false where ativo = true and id <> $1', [id]);

        const r = await db.query(
            `update b_anos
             set ano = $1, data_inicio = $2::date, data_fim = $3::date, ativo = $4
             where id = $5
             returning id, ano, data_inicio, data_fim, ativo`,
            [ano, `${ano}-01-01`, `${ano}-12-31`, ativo, id]
        );
        await logAudit(req.session.userId, 'atualizar_ano', 'b_anos', id, { ano, ativo });
        return res.status(200).json({ success: true, dados: r.rows[0] });
    } catch (e) {
        return res.status(500).json({ success: false, message: 'Erro Blingua: ' + e.message });
    }
});

// Central
router.get('/config/central', AuthMiddleWare, async (req, res) => {
    if (!soOwner(req, res)) return;
    try {
        const r = await db.query(`
            select ac.*, ba.ano as ano_letivo_label, u.nome as atualizado_por_nome
            from admin_config ac
            left join b_anos ba on ba.id = ac.ano_id
            left join usuarios u on u.id = ac.atualizado_por
            where ac.ativo = true
            order by ac.atualizado_em desc
            limit 1
        `);
        return res.status(200).json({ success: true, dados: r.rows[0] || null });
    } catch (e) {
        return res.status(500).json({ success: false, message: 'Erro Blingua: ' + e.message });
    }
});

router.put('/config/ano', AuthMiddleWare, async (req, res) => {
    if (!soOwner(req, res)) return;
    try {
        const { ano_id, ano_atual } = req.body;
        const configId = await getConfigAtivaId();
        if (!configId) return res.status(404).json({ success: false, message: 'Configuração central não encontrada' });

        const r = await db.query(
            `update admin_config
             set ano_id = coalesce($1, ano_id),
                 ano_atual = coalesce($2, ano_atual),
                 atualizado_por = $3,
                 atualizado_em = now()
             where id = $4 returning *`,
            [ano_id, ano_atual, req.session.userId, configId]
        );
        await logAudit(req.session.userId, 'atualizar_ano_config', 'admin_config', configId, { ano_id, ano_atual });
        return res.status(200).json({ success: true, dados: r.rows[0] });
    } catch (e) {
        return res.status(500).json({ success: false, message: 'Erro Blingua: ' + e.message });
    }
});

// Saldo / Pagamentos
router.put('/config/saldo', AuthMiddleWare, async (req, res) => {
    if (!soOwner(req, res)) return;
    try {
        const { saldo_inicial_bills, exigir_referencia_pagamento } = req.body;
        const configId = await getConfigAtivaId();
        if (!configId) return res.status(404).json({ success: false, message: 'Configuração central não encontrada' });

        const r = await db.query(
            `update admin_config_saldo
             set saldo_inicial_bills = coalesce($1, saldo_inicial_bills),
                 exigir_referencia_pagamento = coalesce($2, exigir_referencia_pagamento),
                 atualizado_por = $3,
                 atualizado_em = now()
             where config_id = $4 returning *`,
            [saldo_inicial_bills, exigir_referencia_pagamento, req.session.userId, configId]
        );
        await logAudit(req.session.userId, 'atualizar_config_saldo', 'admin_config_saldo', configId, req.body);
        return res.status(200).json({ success: true, dados: r.rows[0] });
    } catch (e) {
        return res.status(500).json({ success: false, message: 'Erro Blingua: ' + e.message });
    }
});

// Chat (separados)
router.put('/config/chat/nivel-minimo', AuthMiddleWare, async (req, res) => {
    if (!soOwner(req, res)) return;
    try {
        const { nivel_minimo_id } = req.body;
        const configId = await getConfigAtivaId();
        if (!configId) return res.status(404).json({ success: false, message: 'Configuração central não encontrada' });

        const r = await db.query(
            `update admin_config_chat
             set nivel_minimo_id = $1, atualizado_por = $2, atualizado_em = now()
             where config_id = $3 returning *`,
            [nivel_minimo_id || null, req.session.userId, configId]
        );
        await logAudit(req.session.userId, 'atualizar_chat_nivel', 'admin_config_chat', configId, { nivel_minimo_id });
        return res.status(200).json({ success: true, dados: r.rows[0] });
    } catch (e) {
        return res.status(500).json({ success: false, message: 'Erro Blingua: ' + e.message });
    }
});

router.put('/config/chat/mesmo-pais', AuthMiddleWare, async (req, res) => {
    if (!soOwner(req, res)) return;
    try {
        const { restringir_mesmo_pais } = req.body;
        if (typeof restringir_mesmo_pais !== 'boolean') {
            return res.status(400).json({ success: false, message: 'restringir_mesmo_pais deve ser boolean!' });
        }
        const configId = await getConfigAtivaId();
        if (!configId) return res.status(404).json({ success: false, message: 'Configuração central não encontrada' });

        const r = await db.query(
            `update admin_config_chat
             set restringir_mesmo_pais = $1, atualizado_por = $2, atualizado_em = now()
             where config_id = $3 returning *`,
            [restringir_mesmo_pais, req.session.userId, configId]
        );
        await logAudit(req.session.userId, 'atualizar_chat_pais', 'admin_config_chat', configId, { restringir_mesmo_pais });
        return res.status(200).json({ success: true, dados: r.rows[0] });
    } catch (e) {
        return res.status(500).json({ success: false, message: 'Erro Blingua: ' + e.message });
    }
});

// Notificações (aviso-global antes de :chave)
const NOTIF_CAMPOS = {
    'boas-vindas': 'boas_vindas',
    'pagamento-confirmado': 'pagamento_confirmado',
    'novo-modulo': 'novo_modulo',
};

router.put('/config/notificacoes/aviso-global', AuthMiddleWare, async (req, res) => {
    if (!soOwner(req, res)) return;
    try {
        const { ativo, titulo, mensagem } = req.body;
        const configId = await getConfigAtivaId();
        if (!configId) return res.status(404).json({ success: false, message: 'Configuração central não encontrada' });

        const r = await db.query(
            `update admin_config_aviso_global
             set ativo = coalesce($1, ativo),
                 titulo = coalesce($2, titulo),
                 mensagem = coalesce($3, mensagem),
                 atualizado_por = $4,
                 atualizado_em = now()
             where config_id = $5 returning *`,
            [ativo, titulo, mensagem, req.session.userId, configId]
        );
        await logAudit(req.session.userId, 'atualizar_aviso_global', 'admin_config_aviso_global', configId, { ativo, titulo });
        return res.status(200).json({ success: true, dados: r.rows[0] });
    } catch (e) {
        return res.status(500).json({ success: false, message: 'Erro Blingua: ' + e.message });
    }
});

router.put('/config/notificacoes/:chave', AuthMiddleWare, async (req, res) => {
    if (!soOwner(req, res)) return;
    try {
        const coluna = NOTIF_CAMPOS[req.params.chave];
        const { ativo } = req.body;
        if (!coluna || typeof ativo !== 'boolean') {
            return res.status(400).json({ success: false, message: 'Chave ou valor inválido!' });
        }
        const configId = await getConfigAtivaId();
        if (!configId) return res.status(404).json({ success: false, message: 'Configuração central não encontrada' });

        const r = await db.query(
            `update admin_config_notif_regras
             set ${coluna} = $1, atualizado_por = $2, atualizado_em = now()
             where config_id = $3 returning *`,
            [ativo, req.session.userId, configId]
        );
        await logAudit(req.session.userId, `notif_${coluna}`, 'admin_config_notif_regras', configId, { ativo });
        return res.status(200).json({ success: true, dados: r.rows[0] });
    } catch (e) {
        return res.status(500).json({ success: false, message: 'Erro Blingua: ' + e.message });
    }
});

module.exports = router;