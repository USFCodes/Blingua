const express = require('express');
const router = express.Router();
const db = require('../config/db');
const AuthMiddleWare = require('../config/middleware');

function soOwner(req, res, next) {
    if (req.session?.userCargo !== 'owner') {
        return res.status(401).json({ success: false, message: 'Acesso Negado' });
    }
    return next();
}

// Línguas
router.get('/linguas', AuthMiddleWare, soOwner, async (req, res) => {
    try {
        const r = await db.query('select * from b_linguas order by nome asc');
        return res.status(200).json({ success: true, dados: r.rows });
    } catch (e) {
        return res.status(500).json({ success: false, message: 'Erro Blingua: ' + e.message });
    }
});

router.post('/linguas', AuthMiddleWare, soOwner, async (req, res) => {
    try {
        const { codigo, nome, variante, ativo } = req.body;
        if (!codigo || !nome) return res.status(400).json({ success: false, message: 'Informações incompleto!' });
        const r = await db.query(
            'insert into b_linguas (codigo, nome, variante, ativo, criado_em) values ($1, $2, $3, $4, now()) returning *',
            [codigo, nome, variante || null, ativo !== undefined ? ativo : true]
        );
        return res.status(201).json({ success: true, dados: r.rows[0] });
    } catch (e) {
        return res.status(500).json({ success: false, message: 'Erro Blingua: ' + e.message });
    }
});

router.put('/linguas', AuthMiddleWare, soOwner, async (req, res) => {
    try {
        const { id, codigo, nome, variante, ativo } = req.body;
        if (!id) return res.status(400).json({ success: false, message: 'ID da língua em falta!' });
        const r = await db.query(
            `update b_linguas
             set codigo = coalesce($1, codigo), nome = coalesce($2, nome),
                 variante = coalesce($3, variante), ativo = coalesce($4, ativo)
             where id = $5 returning *`,
            [codigo, nome, variante, ativo, id]
        );
        if (!r.rows[0]) return res.status(404).json({ success: false, message: 'Língua não encontrada' });
        return res.status(200).json({ success: true, dados: r.rows[0] });
    } catch (e) {
        return res.status(500).json({ success: false, message: 'Erro Blingua: ' + e.message });
    }
});

router.delete('/linguas', AuthMiddleWare, soOwner, async (req, res) => {
    try {
        const { id } = req.body;
        if (!id) return res.status(400).json({ success: false, message: 'ID da língua em falta!' });
        const r = await db.query('delete from b_linguas where id = $1 returning id', [id]);
        if (!r.rows[0]) return res.status(404).json({ success: false, message: 'Língua não encontrada' });
        return res.status(200).json({ success: true, message: 'Língua apagada com sucesso' });
    } catch (e) {
        return res.status(500).json({ success: false, message: 'Erro Blingua: ' + e.message });
    }
});

// Níveis
router.get('/niveis', AuthMiddleWare, soOwner, async (req, res) => {
    try {
        const { ling_origem_id, ling_alvo_id } = req.query;
        let query = 'select * from niveis where 1=1';
        const params = [];
        if (ling_origem_id) { params.push(ling_origem_id); query += ` and ling_origem_id = $${params.length}`; }
        if (ling_alvo_id) { params.push(ling_alvo_id); query += ` and ling_alvo_id = $${params.length}`; }
        query += ' order by ordem asc, codigo asc';
        const r = await db.query(query, params);
        return res.status(200).json({ success: true, dados: r.rows });
    } catch (e) {
        return res.status(500).json({ success: false, message: 'Erro Blingua: ' + e.message });
    }
});

router.post('/niveis', AuthMiddleWare, soOwner, async (req, res) => {
    try {
        const { ling_origem_id, ling_alvo_id, codigo, nome, ordem, ativo } = req.body;
        if (!ling_origem_id || !ling_alvo_id || !codigo || !nome) {
            return res.status(400).json({ success: false, message: 'Informações incompleto!' });
        }
        const r = await db.query(
            `insert into niveis (ling_origem_id, ling_alvo_id, codigo, nome, ordem, ativo, criado_em)
             values ($1, $2, $3, $4, $5, $6, now()) returning *`,
            [ling_origem_id, ling_alvo_id, codigo, nome, ordem || 1, ativo !== undefined ? ativo : true]
        );
        return res.status(201).json({ success: true, dados: r.rows[0] });
    } catch (e) {
        return res.status(500).json({ success: false, message: 'Erro Blingua: ' + e.message });
    }
});

router.put('/niveis', AuthMiddleWare, soOwner, async (req, res) => {
    try {
        const { id, ling_origem_id, ling_alvo_id, codigo, nome, ordem, ativo } = req.body;
        if (!id) return res.status(400).json({ success: false, message: 'ID do nível em falta!' });
        const r = await db.query(
            `update niveis
             set ling_origem_id = coalesce($1, ling_origem_id), ling_alvo_id = coalesce($2, ling_alvo_id),
                 codigo = coalesce($3, codigo), nome = coalesce($4, nome),
                 ordem = coalesce($5, ordem), ativo = coalesce($6, ativo)
             where id = $7 returning *`,
            [ling_origem_id, ling_alvo_id, codigo, nome, ordem, ativo, id]
        );
        if (!r.rows[0]) return res.status(404).json({ success: false, message: 'Nível não encontrado' });
        return res.status(200).json({ success: true, dados: r.rows[0] });
    } catch (e) {
        return res.status(500).json({ success: false, message: 'Erro Blingua: ' + e.message });
    }
});

router.delete('/niveis', AuthMiddleWare, soOwner, async (req, res) => {
    try {
        const { id } = req.body;
        if (!id) return res.status(400).json({ success: false, message: 'ID do nível em falta!' });
        const r = await db.query('delete from niveis where id = $1 returning id', [id]);
        if (!r.rows[0]) return res.status(404).json({ success: false, message: 'Nível não encontrado' });
        return res.status(200).json({ success: true, message: 'Nível apagado com sucesso' });
    } catch (e) {
        return res.status(500).json({ success: false, message: 'Erro Blingua: ' + e.message });
    }
});

// Módulos
router.get('/modulos', AuthMiddleWare, soOwner, async (req, res) => {
    try {
        const { nivel_id, busca } = req.query;
        let query = 'select * from modulos where 1=1';
        const params = [];
        if (nivel_id) { params.push(nivel_id); query += ` and nivel_id = $${params.length}`; }
        if (busca) { params.push(`%${busca}%`); query += ` and titulo ilike $${params.length}`; }
        query += ' order by ordem asc, criado_em asc';
        const r = await db.query(query, params);
        return res.status(200).json({ success: true, dados: r.rows });
    } catch (e) {
        return res.status(500).json({ success: false, message: 'Erro Blingua: ' + e.message });
    }
});

router.post('/modulos', AuthMiddleWare, soOwner, async (req, res) => {
    try {
        const { nivel_id, ordem, titulo, descricao, custo, ativo } = req.body;
        if (!nivel_id || !titulo) return res.status(400).json({ success: false, message: 'Informações incompleto!' });

        const r = await db.query(
            `insert into modulos (nivel_id, ordem, titulo, descricao, custo, ativo, publicado_por, criado_em, atualizado_em)
             values ($1, $2, $3, $4, $5, $6, $7, now(), now()) returning *`,
            [nivel_id, ordem || 1, titulo, descricao || null, custo || 0, ativo !== undefined ? ativo : true, req.session.userId]
        );
        const modulo = r.rows[0];

        if (modulo.ativo) {
            await db.query(
                `insert into notificacoes (usuario_id, tipo, titulo, conteudo, referencia_tipo, referencia_id, lida, criada_em)
                 select uc.usuario_id, 'novo_modulo', 'Novo módulo disponível', $1, 'modulo', $2, false, now()
                 from usuarios_cursos uc
                 where uc.nivel_atual_id = $3 and uc.estado = 'ativo'`,
                [`Foi publicado o módulo "${modulo.titulo}".`, modulo.id, nivel_id]
            );
        }

        await db.query(
            `insert into b_logs (usuario_id, acao, entidade, entidade_id, dados, criado_em)
             values ($1, 'criar_modulo', 'modulos', $2, $3::jsonb, now())`,
            [req.session.userId, modulo.id, JSON.stringify({ nivel_id, titulo })]
        );

        return res.status(201).json({ success: true, dados: modulo });
    } catch (e) {
        return res.status(500).json({ success: false, message: 'Erro Blingua: ' + e.message });
    }
});

router.put('/modulos', AuthMiddleWare, soOwner, async (req, res) => {
    try {
        const { id, nivel_id, ordem, titulo, descricao, custo, ativo } = req.body;
        if (!id) return res.status(400).json({ success: false, message: 'ID do módulo em falta!' });
        const r = await db.query(
            `update modulos
             set nivel_id = coalesce($1, nivel_id), ordem = coalesce($2, ordem),
                 titulo = coalesce($3, titulo), descricao = coalesce($4, descricao),
                 custo = coalesce($5, custo), ativo = coalesce($6, ativo), atualizado_em = now()
             where id = $7 returning *`,
            [nivel_id, ordem, titulo, descricao, custo, ativo, id]
        );
        if (!r.rows[0]) return res.status(404).json({ success: false, message: 'Módulo não encontrado' });
        return res.status(200).json({ success: true, dados: r.rows[0] });
    } catch (e) {
        return res.status(500).json({ success: false, message: 'Erro Blingua: ' + e.message });
    }
});

router.delete('/modulos', AuthMiddleWare, soOwner, async (req, res) => {
    try {
        const { id } = req.body;
        if (!id) return res.status(400).json({ success: false, message: 'ID do módulo em falta!' });
        const r = await db.query('delete from modulos where id = $1 returning id', [id]);
        if (!r.rows[0]) return res.status(404).json({ success: false, message: 'Módulo não encontrado' });
        return res.status(200).json({ success: true, message: 'Módulo apagado com sucesso' });
    } catch (e) {
        return res.status(500).json({ success: false, message: 'Erro Blingua: ' + e.message });
    }
});

// Lições
router.get('/modulos/licoes', AuthMiddleWare, soOwner, async (req, res) => {
    try {
        const { modulo_id } = req.query;
        if (!modulo_id) return res.status(400).json({ success: false, message: 'modulo_id em falta!' });
        const r = await db.query(
            `select id, modulo_id, codigo, template, titulo, descricao, ordem, duracao, ativo, estado, publicado_em
             from modulos_licoes where modulo_id = $1 order by ordem asc, criado_em asc`,
            [modulo_id]
        );
        return res.status(200).json({ success: true, dados: r.rows });
    } catch (e) {
        return res.status(500).json({ success: false, message: 'Erro Blingua: ' + e.message });
    }
});

router.get('/licoes', AuthMiddleWare, soOwner, async (req, res) => {
    try {
        const { id } = req.query;
        if (!id) return res.status(400).json({ success: false, message: 'ID da lição em falta!' });
        const r = await db.query('select * from modulos_licoes where id = $1', [id]);
        if (!r.rows[0]) return res.status(404).json({ success: false, message: 'Lição não encontrada' });
        return res.status(200).json({ success: true, dados: r.rows[0] });
    } catch (e) {
        return res.status(500).json({ success: false, message: 'Erro Blingua: ' + e.message });
    }
});

router.post('/licoes', AuthMiddleWare, soOwner, async (req, res) => {
    try {
        const { modulo_id, codigo, template, titulo, descricao, ordem, duracao, conteudo, ativo, estado } = req.body;
        if (!modulo_id || !codigo || !template || !titulo) {
            return res.status(400).json({ success: false, message: 'Informações incompleto!' });
        }
        const estadoFinal = estado || 'rascunho';
        const r = await db.query(
            `insert into modulos_licoes
             (modulo_id, codigo, template, titulo, descricao, ordem, duracao, conteudo, ativo, enviado_por, estado, publicado_em, criado_em, atualizado_em)
             values ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,case when $11='publicado' then now() else null end,now(),now()) returning *`,
            [modulo_id, codigo, Number(template), titulo, descricao || null, ordem || 1, duracao || 30, conteudo || {}, ativo !== undefined ? ativo : true, req.session.userId, estadoFinal]
        );
        return res.status(201).json({ success: true, dados: r.rows[0] });
    } catch (e) {
        return res.status(500).json({ success: false, message: 'Erro Blingua: ' + e.message });
    }
});

router.put('/licoes', AuthMiddleWare, soOwner, async (req, res) => {
    try {
        const { id, modulo_id, codigo, template, titulo, descricao, ordem, duracao, conteudo, ativo, estado } = req.body;
        if (!id) return res.status(400).json({ success: false, message: 'ID da lição em falta!' });
        const r = await db.query(
            `update modulos_licoes
             set modulo_id = coalesce($1, modulo_id), codigo = coalesce($2, codigo),
                 template = coalesce($3, template), titulo = coalesce($4, titulo),
                 descricao = coalesce($5, descricao), ordem = coalesce($6, ordem),
                 duracao = coalesce($7, duracao), conteudo = coalesce($8, conteudo),
                 ativo = coalesce($9, ativo), estado = coalesce($10, estado),
                 publicado_em = case when $10='publicado' and publicado_em is null then now() else publicado_em end,
                 atualizado_em = now()
             where id = $11 returning *`,
            [modulo_id, codigo, template !== undefined ? Number(template) : null, titulo, descricao, ordem, duracao, conteudo, ativo, estado, id]
        );
        if (!r.rows[0]) return res.status(404).json({ success: false, message: 'Lição não encontrada' });
        return res.status(200).json({ success: true, dados: r.rows[0] });
    } catch (e) {
        return res.status(500).json({ success: false, message: 'Erro Blingua: ' + e.message });
    }
});

router.delete('/licoes', AuthMiddleWare, soOwner, async (req, res) => {
    try {
        const { id } = req.body;
        if (!id) return res.status(400).json({ success: false, message: 'ID da lição em falta!' });
        const r = await db.query('delete from modulos_licoes where id = $1 returning id', [id]);
        if (!r.rows[0]) return res.status(404).json({ success: false, message: 'Lição não encontrada' });
        return res.status(200).json({ success: true, message: 'Lição apagada com sucesso' });
    } catch (e) {
        return res.status(500).json({ success: false, message: 'Erro Blingua: ' + e.message });
    }
});

module.exports = router;