const express = require('express');
const router = express.Router();
const db = require('../config/db');
const nodemailer = require('nodemailer');
const AuthMiddleWare = require('../config/middleware');

// ==========================================
// PAÍSES (b_paises) — público
// ==========================================
router.get('/paises', async (req, res) => {
    try {
        const todosPaises = await db.query('select * from b_paises where ativo=true order by nome asc');
        return res.status(200).json({ success: true, message: 'Buscou com sucesso', dados: todosPaises.rows });
    } catch (e) {
        return res.status(500).json({ success: false, message: 'Erro Blingua: ' + e.message });
    }
});

// ==========================================
// PASSO 1: LÍNGUAS (b_linguas)
// ==========================================
router.get('/linguas', AuthMiddleWare, async (req, res) => {
    if (req.session.userCargo !== 'owner') return res.status(401).json({ success: false, message: 'Acesso Negado' });
    try {
        const resultado = await db.query('select * from b_linguas order by nome asc');
        return res.status(200).json({ success: true, message: 'Línguas buscadas com sucesso', dados: resultado.rows });
    } catch (e) {
        return res.status(500).json({ success: false, message: 'Erro Blingua: ' + e.message });
    }
});

router.post('/linguas', AuthMiddleWare, async (req, res) => {
    if (req.session.userCargo !== 'owner') return res.status(401).json({ success: false, message: 'Acesso Negado' });
    try {
        const { codigo, nome, variante, ativo } = req.body;
        if (!codigo || !nome) return res.status(400).json({ success: false, message: 'Informações incompleto!' });

        const voltar = await db.query(
            'insert into b_linguas (codigo, nome, variante, ativo, criado_em) values ($1, $2, $3, $4, now()) returning *',
            [codigo, nome, variante || null, ativo !== undefined ? ativo : true]
        );
        return res.status(201).json({ success: true, message: 'Língua criada com sucesso', dados: voltar.rows[0] });
    } catch (e) {
        return res.status(500).json({ success: false, message: 'Erro Blingua: ' + e.message });
    }
});

router.put('/linguas', AuthMiddleWare, async (req, res) => {
    if (req.session.userCargo !== 'owner') return res.status(401).json({ success: false, message: 'Acesso Negado' });
    try {
        const { id, codigo, nome, variante, ativo } = req.body;
        if (!id) return res.status(400).json({ success: false, message: 'ID da língua em falta!' });

        const voltar = await db.query(
            `update b_linguas
             set codigo = coalesce($1, codigo),
                 nome = coalesce($2, nome),
                 variante = coalesce($3, variante),
                 ativo = coalesce($4, ativo)
             where id = $5 returning *`,
            [codigo, nome, variante, ativo, id]
        );
        if (!voltar.rows[0]) return res.status(404).json({ success: false, message: 'Língua não encontrada' });
        return res.status(200).json({ success: true, message: 'Língua atualizada com sucesso', dados: voltar.rows[0] });
    } catch (e) {
        return res.status(500).json({ success: false, message: 'Erro Blingua: ' + e.message });
    }
});

router.delete('/linguas', AuthMiddleWare, async (req, res) => {
    if (req.session.userCargo !== 'owner') return res.status(401).json({ success: false, message: 'Acesso Negado' });
    try {
        const { id } = req.body;
        if (!id) return res.status(400).json({ success: false, message: 'ID da língua em falta!' });

        const voltar = await db.query('delete from b_linguas where id=$1 returning id', [id]);
        if (!voltar.rows[0]) return res.status(404).json({ success: false, message: 'Língua não encontrada' });
        return res.status(200).json({ success: true, message: 'Língua apagada com sucesso' });
    } catch (e) {
        return res.status(500).json({ success: false, message: 'Erro Blingua: ' + e.message });
    }
});

// ==========================================
// PASSO 2: NÍVEIS (niveis)
// ==========================================
router.get('/niveis', AuthMiddleWare, async (req, res) => {
    if (req.session.userCargo !== 'owner') return res.status(401).json({ success: false, message: 'Acesso Negado' });
    try {
        const { ling_origem_id, ling_alvo_id } = req.query;
        let query = 'select * from niveis where 1=1';
        const params = [];

        if (ling_origem_id) {
            params.push(ling_origem_id);
            query += ` and ling_origem_id=$${params.length}`;
        }
        if (ling_alvo_id) {
            params.push(ling_alvo_id);
            query += ` and ling_alvo_id=$${params.length}`;
        }
        query += ' order by ordem asc, codigo asc';

        const resultado = await db.query(query, params);
        return res.status(200).json({ success: true, message: 'Níveis buscados com sucesso', dados: resultado.rows });
    } catch (e) {
        return res.status(500).json({ success: false, message: 'Erro Blingua: ' + e.message });
    }
});

router.post('/niveis', AuthMiddleWare, async (req, res) => {
    if (req.session.userCargo !== 'owner') return res.status(401).json({ success: false, message: 'Acesso Negado' });
    try {
        const { ling_origem_id, ling_alvo_id, codigo, nome, ordem, ativo } = req.body;
        if (!ling_origem_id || !ling_alvo_id || !codigo || !nome) {
            return res.status(400).json({ success: false, message: 'Informações incompleto!' });
        }

        const voltar = await db.query(
            `insert into niveis (ling_origem_id, ling_alvo_id, codigo, nome, ordem, ativo, criado_em)
             values ($1, $2, $3, $4, $5, $6, now()) returning *`,
            [ling_origem_id, ling_alvo_id, codigo, nome, ordem || 1, ativo !== undefined ? ativo : true]
        );
        return res.status(201).json({ success: true, message: 'Nível criado com sucesso', dados: voltar.rows[0] });
    } catch (e) {
        return res.status(500).json({ success: false, message: 'Erro Blingua: ' + e.message });
    }
});

router.put('/niveis', AuthMiddleWare, async (req, res) => {
    if (req.session.userCargo !== 'owner') return res.status(401).json({ success: false, message: 'Acesso Negado' });
    try {
        const { id, ling_origem_id, ling_alvo_id, codigo, nome, ordem, ativo } = req.body;
        if (!id) return res.status(400).json({ success: false, message: 'ID do nível em falta!' });

        const voltar = await db.query(
            `update niveis
             set ling_origem_id = coalesce($1, ling_origem_id),
                 ling_alvo_id = coalesce($2, ling_alvo_id),
                 codigo = coalesce($3, codigo),
                 nome = coalesce($4, nome),
                 ordem = coalesce($5, ordem),
                 ativo = coalesce($6, ativo)
             where id = $7 returning *`,
            [ling_origem_id, ling_alvo_id, codigo, nome, ordem, ativo, id]
        );
        if (!voltar.rows[0]) return res.status(404).json({ success: false, message: 'Nível não encontrado' });
        return res.status(200).json({ success: true, message: 'Nível atualizado com sucesso', dados: voltar.rows[0] });
    } catch (e) {
        return res.status(500).json({ success: false, message: 'Erro Blingua: ' + e.message });
    }
});

router.delete('/niveis', AuthMiddleWare, async (req, res) => {
    if (req.session.userCargo !== 'owner') return res.status(401).json({ success: false, message: 'Acesso Negado' });
    try {
        const { id } = req.body;
        if (!id) return res.status(400).json({ success: false, message: 'ID do nível em falta!' });

        const voltar = await db.query('delete from niveis where id=$1 returning id', [id]);
        if (!voltar.rows[0]) return res.status(404).json({ success: false, message: 'Nível não encontrado' });
        return res.status(200).json({ success: true, message: 'Nível apagado com sucesso' });
    } catch (e) {
        return res.status(500).json({ success: false, message: 'Erro Blingua: ' + e.message });
    }
});

// ==========================================
// PASSO 3: MÓDULOS (modulos)
// ==========================================
router.get('/modulos', AuthMiddleWare, async (req, res) => {
    if (req.session.userCargo !== 'owner') return res.status(401).json({ success: false, message: 'Acesso Negado' });
    try {
        const { nivel_id, busca } = req.query;
        let query = 'select * from modulos where 1=1';
        const params = [];

        if (nivel_id) {
            params.push(nivel_id);
            query += ` and nivel_id=$${params.length}`;
        }
        if (busca) {
            params.push(`%${busca}%`);
            query += ` and titulo ilike $${params.length}`;
        }
        query += ' order by ordem asc, criado_em asc';

        const resultado = await db.query(query, params);
        return res.status(200).json({ success: true, message: 'Módulos buscados com sucesso', dados: resultado.rows });
    } catch (e) {
        return res.status(500).json({ success: false, message: 'Erro Blingua: ' + e.message });
    }
});

router.post('/modulos', AuthMiddleWare, async (req, res) => {
    if (req.session.userCargo !== 'owner') return res.status(401).json({ success: false, message: 'Acesso Negado' });
    try {
        const { nivel_id, ordem, titulo, descricao, custo, ativo } = req.body;
        if (!nivel_id || !titulo) return res.status(400).json({ success: false, message: 'Informações incompleto!' });

        const voltar = await db.query(
            `insert into modulos (nivel_id, ordem, titulo, descricao, custo, ativo, publicado_por, criado_em, atualizado_em)
             values ($1, $2, $3, $4, $5, $6, $7, now(), now()) returning *`,
            [nivel_id, ordem || 1, titulo, descricao || null, custo || 0, ativo !== undefined ? ativo : true, req.session.userId]
        );
        return res.status(201).json({ success: true, message: 'Módulo criado com sucesso', dados: voltar.rows[0] });
    } catch (e) {
        return res.status(500).json({ success: false, message: 'Erro Blingua: ' + e.message });
    }
});

router.put('/modulos', AuthMiddleWare, async (req, res) => {
    if (req.session.userCargo !== 'owner') return res.status(401).json({ success: false, message: 'Acesso Negado' });
    try {
        const { id, nivel_id, ordem, titulo, descricao, custo, ativo } = req.body;
        if (!id) return res.status(400).json({ success: false, message: 'ID do módulo em falta!' });

        const voltar = await db.query(
            `update modulos
             set nivel_id = coalesce($1, nivel_id),
                 ordem = coalesce($2, ordem),
                 titulo = coalesce($3, titulo),
                 descricao = coalesce($4, descricao),
                 custo = coalesce($5, custo),
                 ativo = coalesce($6, ativo),
                 atualizado_em = now()
             where id = $7 returning *`,
            [nivel_id, ordem, titulo, descricao, custo, ativo, id]
        );
        if (!voltar.rows[0]) return res.status(404).json({ success: false, message: 'Módulo não encontrado' });
        return res.status(200).json({ success: true, message: 'Módulo atualizado com sucesso', dados: voltar.rows[0] });
    } catch (e) {
        return res.status(500).json({ success: false, message: 'Erro Blingua: ' + e.message });
    }
});

router.delete('/modulos', AuthMiddleWare, async (req, res) => {
    if (req.session.userCargo !== 'owner') return res.status(401).json({ success: false, message: 'Acesso Negado' });
    try {
        const { id } = req.body;
        if (!id) return res.status(400).json({ success: false, message: 'ID do módulo em falta!' });

        const voltar = await db.query('delete from modulos where id=$1 returning id', [id]);
        if (!voltar.rows[0]) return res.status(404).json({ success: false, message: 'Módulo não encontrado' });
        return res.status(200).json({ success: true, message: 'Módulo apagado com sucesso' });
    } catch (e) {
        return res.status(500).json({ success: false, message: 'Erro Blingua: ' + e.message });
    }
});

// ==========================================
// LIÇÕES (modulos_licoes) — LNM & LMN +
// ==========================================
// Lista BÁSICA das lições de um módulo (?modulo_id=)
router.get('/modulos/licoes', AuthMiddleWare, async (req, res) => {
    if (req.session.userCargo !== 'owner') return res.status(401).json({ success: false, message: 'Acesso Negado' });
    try {
        const { modulo_id } = req.query;
        if (!modulo_id) return res.status(400).json({ success: false, message: 'modulo_id em falta!' });

        const resultado = await db.query(
            `select id, modulo_id, codigo, template, titulo, descricao, ordem, duracao, ativo, estado, publicado_em
             from modulos_licoes
             where modulo_id=$1
             order by ordem asc, criado_em asc`,
            [modulo_id]
        );
        return res.status(200).json({ success: true, message: 'Lições buscadas com sucesso', dados: resultado.rows });
    } catch (e) {
        return res.status(500).json({ success: false, message: 'Erro Blingua: ' + e.message });
    }
});

// Ler UMA lição COMPLETA (?id=)
router.get('/licoes', AuthMiddleWare, async (req, res) => {
    if (req.session.userCargo !== 'owner') return res.status(401).json({ success: false, message: 'Acesso Negado' });
    try {
        const { id } = req.query;
        if (!id) return res.status(400).json({ success: false, message: 'ID da lição em falta!' });

        const resultado = await db.query('select * from modulos_licoes where id=$1', [id]);
        if (!resultado.rows[0]) return res.status(404).json({ success: false, message: 'Lição não encontrada' });
        return res.status(200).json({ success: true, message: 'Lição buscada com sucesso', dados: resultado.rows[0] });
    } catch (e) {
        return res.status(500).json({ success: false, message: 'Erro Blingua: ' + e.message });
    }
});

// Criar lição (LMN +)
router.post('/licoes', AuthMiddleWare, async (req, res) => {
    if (req.session.userCargo !== 'owner') return res.status(401).json({ success: false, message: 'Acesso Negado' });
    try {
        const { modulo_id, codigo, template, titulo, descricao, ordem, duracao, conteudo, ativo, estado } = req.body;
        if (!modulo_id || !codigo || !template || !titulo) {
            return res.status(400).json({ success: false, message: 'Informações incompleto!' });
        }

        const estadoFinal = estado || 'rascunho';
        const voltar = await db.query(
            `insert into modulos_licoes
             (modulo_id, codigo, template, titulo, descricao, ordem, duracao, conteudo, ativo, enviado_por, estado, publicado_em, criado_em, atualizado_em)
             values ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, case when $11 = 'publicado' then now() else null end, now(), now())
             returning *`,
            [
                modulo_id,
                codigo,
                Number(template),
                titulo,
                descricao || null,
                ordem || 1,
                duracao || 30,
                conteudo || {},
                ativo !== undefined ? ativo : true,
                req.session.userId,
                estadoFinal
            ]
        );
        return res.status(201).json({ success: true, message: 'Lição criada com sucesso!', dados: voltar.rows[0] });
    } catch (e) {
        return res.status(500).json({ success: false, message: 'Erro Blingua: ' + e.message });
    }
});

// Editar lição (LMN +)
router.put('/licoes', AuthMiddleWare, async (req, res) => {
    if (req.session.userCargo !== 'owner') return res.status(401).json({ success: false, message: 'Acesso Negado' });
    try {
        const { id, modulo_id, codigo, template, titulo, descricao, ordem, duracao, conteudo, ativo, estado } = req.body;
        if (!id) return res.status(400).json({ success: false, message: 'ID da lição em falta!' });

        const voltar = await db.query(
            `update modulos_licoes
             set modulo_id = coalesce($1, modulo_id),
                 codigo = coalesce($2, codigo),
                 template = coalesce($3, template),
                 titulo = coalesce($4, titulo),
                 descricao = coalesce($5, descricao),
                 ordem = coalesce($6, ordem),
                 duracao = coalesce($7, duracao),
                 conteudo = coalesce($8, conteudo),
                 ativo = coalesce($9, ativo),
                 estado = coalesce($10, estado),
                 publicado_em = case when $10 = 'publicado' and publicado_em is null then now() else publicado_em end,
                 atualizado_em = now()
             where id = $11
             returning *`,
            [
                modulo_id,
                codigo,
                template !== undefined ? Number(template) : null,
                titulo,
                descricao,
                ordem,
                duracao,
                conteudo,
                ativo,
                estado,
                id
            ]
        );
        if (!voltar.rows[0]) return res.status(404).json({ success: false, message: 'Lição não encontrada' });
        return res.status(200).json({ success: true, message: 'Lição atualizada com sucesso!', dados: voltar.rows[0] });
    } catch (e) {
        return res.status(500).json({ success: false, message: 'Erro Blingua: ' + e.message });
    }
});

// Apagar lição
router.delete('/licoes', AuthMiddleWare, async (req, res) => {
    if (req.session.userCargo !== 'owner') return res.status(401).json({ success: false, message: 'Acesso Negado' });
    try {
        const { id } = req.body;
        if (!id) return res.status(400).json({ success: false, message: 'ID da lição em falta!' });

        const voltar = await db.query('delete from modulos_licoes where id=$1 returning id', [id]);
        if (!voltar.rows[0]) return res.status(404).json({ success: false, message: 'Lição não encontrada' });
        return res.status(200).json({ success: true, message: 'Lição apagada com sucesso' });
    } catch (e) {
        return res.status(500).json({ success: false, message: 'Erro Blingua: ' + e.message });
    }
});


// ==========================================
// 1. LISTAR USUÁRIOS (com filtros e nível atual)
// ?busca= &nivel_id= &data=
// ==========================================
router.get('/usuarios', AuthMiddleWare, async (req, res) => {
    if (req.session.userCargo !== 'owner') return res.status(401).json({ success: false, message: 'Acesso Negado' });
    try {
        const { busca, nivel_id, data } = req.query;
        let query = `
            select
                u.id,
                u.nome,
                u.apelido,
                u.email,
                u.phone,
                u.local,
                u.perfil,
                u.ativo,
                u.criado_em,
                u.atualizado_em,
                u.foto,
                n.id as nivel_id,
                n.nome as nivel_nome,
                coalesce(sum(a.duracao_segundos), 0)::bigint as tempo_segundos
            from usuarios u
            left join lateral (
                select uc.nivel_atual_id
                from usuarios_cursos uc
                where uc.usuario_id = u.id
                order by uc.atualizado_em desc nulls last, uc.criado_em desc
                limit 1
            ) cur on true
            left join niveis n on n.id = cur.nivel_atual_id
            left join usuarios_atividade a on a.usuario_id = u.id
            where 1=1
        `;
        const params = [];

        if (busca) {
            params.push(`%${busca}%`);
            query += ` and (u.nome ilike $${params.length} or u.apelido ilike $${params.length} or u.email ilike $${params.length})`;
        }
        if (nivel_id) {
            params.push(nivel_id);
            query += ` and n.id = $${params.length}`;
        }
        if (data) {
            params.push(data);
            query += ` and u.criado_em::date = $${params.length}::date`;
        }

        query += `
            group by u.id, n.id, n.nome
            order by u.criado_em desc nulls last, u.nome asc
        `;

        const resultado = await db.query(query, params);
        return res.status(200).json({ success: true, message: 'Usuários buscados com sucesso', dados: resultado.rows });
    } catch (e) {
        return res.status(500).json({ success: false, message: 'Erro Blingua: ' + e.message });
    }
});

// ==========================================
// 2. DETALHES DE UM USUÁRIO (?id=)
// ==========================================
router.get('/usuarios/detalhes', AuthMiddleWare, async (req, res) => {
    if (req.session.userCargo !== 'owner') return res.status(401).json({ success: false, message: 'Acesso Negado' });
    try {
        const { id } = req.query;
        if (!id) return res.status(400).json({ success: false, message: 'ID do usuário em falta!' });

        const userRes = await db.query(
            `select id, nome, apelido, email, phone, pais_id, local, perfil, ativo, criado_em, atualizado_em, foto
             from usuarios where id=$1`,
            [id]
        );
        if (!userRes.rows[0]) return res.status(404).json({ success: false, message: 'Conta não existe' });

        const statsRes = await db.query(
            `select
                coalesce((select sum(duracao_segundos) from usuarios_atividade where usuario_id=$1), 0)::bigint as tempo_segundos,
                coalesce((
                    select count(*) from usuarios_licoes ul
                    join usuarios_cursos uc on uc.id = ul.usuario_curso_id
                    where uc.usuario_id = $1 and ul.estado = 'concluida'
                ), 0)::int as licoes_concluidas,
                (select max(iniciado_em) from usuarios_atividade where usuario_id=$1) as ultimo_acesso`,
            [id]
        );

        const cursoRes = await db.query(
            `select
                uc.id as usuario_curso_id,
                n.id as nivel_id,
                n.nome as nivel_nome,
                m.id as modulo_id,
                m.titulo as modulo_atual
             from usuarios_cursos uc
             left join niveis n on n.id = uc.nivel_atual_id
             left join usuarios_progresso up on up.usuario_curso_id = uc.id and up.nivel_id = uc.nivel_atual_id
             left join modulos m on m.id = up.modulo_atual_id
             where uc.usuario_id = $1
             order by uc.atualizado_em desc nulls last, uc.criado_em desc
             limit 1`,
            [id]
        );

        return res.status(200).json({
            success: true,
            message: 'Detalhes carregados com sucesso',
            dados: {
                usuario: userRes.rows[0],
                stats: statsRes.rows[0],
                curso: cursoRes.rows[0] || null
            }
        });
    } catch (e) {
        return res.status(500).json({ success: false, message: 'Erro Blingua: ' + e.message });
    }
});

// ==========================================
// 3. SALVAR DADOS BÁSICOS DO USUÁRIO (body: id, nome, apelido, email, ativo)
// ==========================================
router.put('/usuarios', AuthMiddleWare, async (req, res) => {
    if (req.session.userCargo !== 'owner') return res.status(401).json({ success: false, message: 'Acesso Negado' });
    try {
        const { id, nome, apelido, email, ativo } = req.body;
        if (!id) return res.status(400).json({ success: false, message: 'ID do usuário em falta!' });

        const voltar = await db.query(
            `update usuarios
             set nome = coalesce($1, nome),
                 apelido = coalesce($2, apelido),
                 email = coalesce($3, email),
                 ativo = coalesce($4, ativo),
                 atualizado_em = now()
             where id = $5
             returning id, nome, apelido, email, perfil, ativo, atualizado_em`,
            [nome, apelido, email, ativo, id]
        );
        if (!voltar.rows[0]) return res.status(404).json({ success: false, message: 'Conta não existe' });

        return res.status(200).json({ success: true, message: 'Usuário atualizado com sucesso!', dados: voltar.rows[0] });
    } catch (e) {
        return res.status(500).json({ success: false, message: 'Erro Blingua: ' + e.message });
    }
});

// ==========================================
// 4. ENVIAR E-MAIL (individual ou em massa) & GRAVAR EM `emails`
// body: { destinatarios: [{ id, email }], assunto, mensagem }
// ==========================================
router.post('/enviar-email', AuthMiddleWare, async (req, res) => {
    if (req.session.userCargo !== 'owner') return res.status(401).json({ success: false, message: 'Acesso Negado' });
    try {
        const { destinatarios, assunto, mensagem } = req.body;
        if (!Array.isArray(destinatarios) || destinatarios.length === 0 || !assunto || !mensagem) {
            return res.status(400).json({ success: false, message: 'Informações incompleto!' });
        }

        const transport = nodemailer.createTransport({
            auth: { pass: process.env.MAILPASS, user: process.env.MAILUSER },
            service: 'gmail'
        });

        const resultados = [];

        for (const item of destinatarios) {
            if (!item.email) continue;
            let estadoFinal = 'enviado';
            let referencia = null;
            let enviadoEm = new Date();

            try {
                const info = await transport.sendMail({
                    from: process.env.MAILUSER,
                    to: item.email,
                    subject: assunto,
                    html: `<div style="font-family: Segoe UI, sans-serif; line-height: 1.6; color: #1e293b;">
                        <h2 style="color: #0f172a;">Blingua</h2>
                        <p>${String(mensagem).replace(/\n/g, '<br>')}</p>
                    </div>`
                });
                referencia = info.messageId || null;
            } catch (errMail) {
                estadoFinal = 'erro';
                enviadoEm = null;
                referencia = errMail.message;
            }

            const reg = await db.query(
                `insert into emails
                 (remetente_id, destinatario_id, destinatario_email, assunto, referencia_provedor, estado, enviado_em, criado_em)
                 values ($1, $2, $3, $4, $5, $6, $7, now())
                 returning id, destinatario_email, assunto, estado, enviado_em, criado_em`,
                [req.session.userId, item.id || null, item.email, assunto, referencia, estadoFinal, enviadoEm]
            );
            resultados.push(reg.rows[0]);
        }

        return res.status(200).json({
            success: true,
            message: 'Processamento de e-mails concluído!',
            dados: resultados
        });
    } catch (e) {
        return res.status(500).json({ success: false, message: 'Erro Blingua: ' + e.message });
    }
});

// ==========================================
// 5. HISTÓRICO DE E-MAILS DE UM USUÁRIO (?usuario_id= ou ?email=)
// ==========================================
router.get('/emails/historico', AuthMiddleWare, async (req, res) => {
    if (req.session.userCargo !== 'owner') return res.status(401).json({ success: false, message: 'Acesso Negado' });
    try {
        const { usuario_id, email } = req.query;
        if (!usuario_id && !email) {
            return res.status(400).json({ success: false, message: 'Informe usuario_id ou email!' });
        }

        const resultado = usuario_id
            ? await db.query(
                `select id, remetente_id, destinatario_id, destinatario_email, assunto, referencia_provedor, estado, enviado_em, criado_em
                 from emails
                 where destinatario_id = $1
                 order by criado_em desc`,
                [usuario_id]
            )
            : await db.query(
                `select id, remetente_id, destinatario_id, destinatario_email, assunto, referencia_provedor, estado, enviado_em, criado_em
                 from emails
                 where lower(destinatario_email) = lower($1)
                 order by criado_em desc`,
                [email]
            );

        return res.status(200).json({ success: true, message: 'Histórico buscado com sucesso', dados: resultado.rows });
    } catch (e) {
        return res.status(500).json({ success: false, message: 'Erro Blingua: ' + e.message });
    }
});

// ==========================================
// 1. CONTABILIDADE MENSAL + MOVIMENTOS (?mes=YYYY-MM & ?busca= & ?estado=)
// ==========================================
router.get('/financas/contabilidade', AuthMiddleWare, async (req, res) => {
    if (req.session.userCargo !== 'owner') return res.status(401).json({ success: false, message: 'Acesso Negado' });
    try {
        const { mes, busca, estado } = req.query;
        // Se não vier ?mes=YYYY-MM, usa o mês atual
        const mesRef = mes && /^\d{4}-\d{2}$/.test(mes)
            ? `${mes}-01`
            : new Date().toISOString().slice(0, 7) + '-01';

        const resumoPagamentos = await db.query(
            `select
                coalesce(sum(case when estado = 'confirmado' then total_valor else 0 end), 0)::numeric as receita_confirmada,
                count(*) filter (where estado = 'confirmado')::int as pagamentos_recebidos,
                count(*) filter (where estado = 'pendente')::int as pagamentos_pendentes
             from usuarios_pagamentos
             where date_trunc('month', criado_em) = date_trunc('month', $1::date)`,
            [mesRef]
        );

        const pessoasComCreditos = await db.query(
            `select count(distinct s.usuario_id)::int as total_pessoas,
                    coalesce(sum(sr.quantidade_peng) filter (where sr.direcao = 'entrada'), 0)::numeric as bills_atribuidos
             from saldo_registos sr
             join saldo s on s.id = sr.usuario_saldo_id
             where date_trunc('month', sr.criado_em) = date_trunc('month', $1::date)
               and sr.direcao = 'entrada'`,
            [mesRef]
        );

        let movQuery = `
            select
                sr.id,
                sr.tipo,
                sr.direcao,
                sr.quantidade_peng as bills_aplicado,
                sr.saldo_anterior,
                sr.saldo_posterior,
                sr.referencia_tipo,
                sr.referencia_id,
                sr.descricao,
                sr.criado_em,
                u.id as usuario_id,
                u.nome,
                u.apelido,
                u.email,
                up.total_valor as valor_recebido,
                up.moeda,
                coalesce(up.estado, 'confirmado') as estado,
                spm.tipo as metodo_nome
            from saldo_registos sr
            join saldo s on s.id = sr.usuario_saldo_id
            join usuarios u on u.id = s.usuario_id
            left join usuarios_pagamentos up on sr.referencia_tipo = 'pagamento' and up.id::text = sr.referencia_id
            left join saldo_paga_metodos spm on spm.id = up.metodo_id
            where date_trunc('month', sr.criado_em) = date_trunc('month', $1::date)
        `;
        const params = [mesRef];

        if (estado && estado !== 'todas') {
            params.push(estado);
            movQuery += ` and coalesce(up.estado, 'confirmado') = $${params.length}`;
        }
        if (busca) {
            params.push(`%${busca}%`);
            movQuery += ` and (
                u.nome ilike $${params.length}
                or u.apelido ilike $${params.length}
                or u.email ilike $${params.length}
                or coalesce(sr.referencia_id, '') ilike $${params.length}
                or coalesce(sr.descricao, '') ilike $${params.length}
            )`;
        }

        movQuery += ' order by sr.criado_em desc';

        const movimentos = await db.query(movQuery, params);

        return res.status(200).json({
            success: true,
            message: 'Contabilidade carregada com sucesso',
            dados: {
                mes_referencia: mesRef.slice(0, 7),
                resumo: {
                    receita_confirmada: resumoPagamentos.rows[0].receita_confirmada,
                    pagamentos_recebidos: resumoPagamentos.rows[0].pagamentos_recebidos,
                    pagamentos_pendentes: resumoPagamentos.rows[0].pagamentos_pendentes,
                    pessoas_com_creditos: pessoasComCreditos.rows[0].total_pessoas,
                    bills_atribuidos_mes: pessoasComCreditos.rows[0].bills_atribuidos
                },
                movimentos: movimentos.rows
            }
        });
    } catch (e) {
        return res.status(500).json({ success: false, message: 'Erro Blingua: ' + e.message });
    }
});

// ==========================================
// 2. DADOS PARA CRÉDITOS, PREÇOS, METODOS E MÓDULOS
// ==========================================
router.get('/financas/config', AuthMiddleWare, async (req, res) => {
    if (req.session.userCargo !== 'owner') return res.status(401).json({ success: false, message: 'Acesso Negado' });
    try {
        const usuariosSaldo = await db.query(
            `select u.id, u.nome, u.apelido, u.email, u.pais_id, s.id as saldo_id, coalesce(s.saldo_atual, 0) as saldo_atual
             from usuarios u
             left join saldo s on s.usuario_id = u.id
             order by u.nome asc`
        );

        const precos = await db.query(
            `select sp.id, sp.pais_id, sp.preco_por_peng as preco_por_bill, sp.ativo, sp.atualizado_em,
                    p.nome as pais_nome, p.moeda, p.simbolo
             from saldo_precos sp
             join b_paises p on p.id = sp.pais_id
             order by p.nome asc`
        );

        const metodos = await db.query(
            `select id, pais_id, titular, conta, numero, tipo, instrucoes, ativo
             from saldo_paga_metodos
             where ativo = true
             order by tipo asc`
        );

        const modulosCustos = await db.query(
            `select m.id, m.titulo, m.ordem, m.custo, m.ativo, n.codigo as nivel_codigo, n.nome as nivel_nome
             from modulos m
             left join niveis n on n.id = m.nivel_id
             order by n.ordem asc nulls last, m.ordem asc, m.titulo asc`
        );

        return res.status(200).json({
            success: true,
            message: 'Configurações financeiras carregadas',
            dados: {
                usuarios: usuariosSaldo.rows,
                precos: precos.rows,
                metodos: metodos.rows,
                modulos: modulosCustos.rows
            }
        });
    } catch (e) {
        return res.status(500).json({ success: false, message: 'Erro Blingua: ' + e.message });
    }
});

// ==========================================
// 3. GERAR / AJUSTAR BILLS MANUALMENTE (1 Bill = 1 Crédito)
// body: { usuario_id, operacao: 'adicionar' | 'remover', quantidade, motivo }
// ==========================================
router.post('/financas/gerar-bills', AuthMiddleWare, async (req, res) => {
    if (req.session.userCargo !== 'owner') return res.status(401).json({ success: false, message: 'Acesso Negado' });
    try {
        const { usuario_id, operacao, quantidade, motivo } = req.body;
        const qtd = Number(quantidade);
        if (!usuario_id || !qtd || qtd <= 0 || !['adicionar', 'remover'].includes(operacao)) {
            return res.status(400).json({ success: false, message: 'Informações incompleto ou inválidas!' });
        }

        await db.query('begin');

        let saldoRes = await db.query('select * from saldo where usuario_id=$1 for update', [usuario_id]);
        if (!saldoRes.rows[0]) {
            saldoRes = await db.query(
                'insert into saldo (usuario_id, saldo_atual, ativo, criado_em, atualizado_em) values ($1, 0, true, now(), now()) returning *',
                [usuario_id]
            );
        }

        const saldoRow = saldoRes.rows[0];
        const anterior = Number(saldoRow.saldo_atual);
        const direcao = operacao === 'adicionar' ? 'entrada' : 'saida';
        const posterior = operacao === 'adicionar' ? anterior + qtd : anterior - qtd;

        if (posterior < 0) {
            await db.query('rollback');
            return res.status(400).json({ success: false, message: 'Saldo insuficiente para remover essa quantidade de Bills!' });
        }

        await db.query('update saldo set saldo_atual=$1, atualizado_em=now() where id=$2', [posterior, saldoRow.id]);

        const regRes = await db.query(
            `insert into saldo_registos
             (usuario_saldo_id, tipo, direcao, quantidade_peng, saldo_anterior, saldo_posterior, referencia_tipo, descricao, criado_por, criado_em)
             values ($1, 'ajuste_manual', $2, $3, $4, $5, 'ajuste_owner', $6, $7, now())
             returning *`,
            [saldoRow.id, direcao, qtd, anterior, posterior, motivo || 'Ajuste manual pelo Owner', req.session.userId]
        );

        await db.query(
            `insert into b_logs (usuario_id, acao, entidade, entidade_id, dados, criado_em)
             values ($1, 'ajuste_bills', 'saldo', $2, $3::jsonb, now())`,
            [req.session.userId, saldoRow.id, JSON.stringify({ alvo_usuario_id: usuario_id, operacao, quantidade: qtd, motivo })]
        );

        await db.query('commit');

        return res.status(200).json({
            success: true,
            message: 'Saldo de Bills atualizado com sucesso!',
            dados: { saldo_atual: posterior, registo: regRes.rows[0] }
        });
    } catch (e) {
        await db.query('rollback');
        return res.status(500).json({ success: false, message: 'Erro Blingua: ' + e.message });
    }
});

// ==========================================
// 4. REGISTAR PAGAMENTO DE USUÁRIO & CREDITAR BILLS
// body: { usuario_id, valor, pais_id, moeda, metodo_id, estado, referencia }
// ==========================================
router.post('/financas/pagamentos', AuthMiddleWare, async (req, res) => {
    if (req.session.userCargo !== 'owner') return res.status(401).json({ success: false, message: 'Acesso Negado' });
    try {
        const { usuario_id, valor, pais_id, moeda, metodo_id, estado, referencia } = req.body;
        const valorNum = Number(valor);
        if (!usuario_id || !valorNum || valorNum <= 0 || !pais_id || !moeda) {
            return res.status(400).json({ success: false, message: 'Informações incompleto!' });
        }

        const precoRes = await db.query(
            'select preco_por_peng from saldo_precos where pais_id=$1 and ativo=true limit 1',
            [pais_id]
        );
        if (!precoRes.rows[0]) {
            return res.status(400).json({ success: false, message: 'Preço de Bill não configurado para este país!' });
        }

        if (metodo_id) {
            const metodoRes = await db.query(
                'select id from saldo_paga_metodos where id=$1 and pais_id=$2 and ativo=true',
                [metodo_id, pais_id]
            );
            if (!metodoRes.rows[0]) {
                return res.status(400).json({ success: false, message: 'Não existe plataforma ativa para este país e moeda. Configure-a em Definições.' });
            }
        }

        const precoUnitario = Number(precoRes.rows[0].preco_por_peng);
        const quantidadeBills = Number((valorNum / precoUnitario).toFixed(4));
        const estadoFinal = estado || 'pendente';

        await db.query('begin');

        let saldoRes = await db.query('select * from saldo where usuario_id=$1 for update', [usuario_id]);
        if (!saldoRes.rows[0]) {
            saldoRes = await db.query(
                'insert into saldo (usuario_id, saldo_atual, ativo, criado_em, atualizado_em) values ($1, 0, true, now(), now()) returning *',
                [usuario_id]
            );
        }
        const saldoRow = saldoRes.rows[0];

        const pagRes = await db.query(
            `insert into usuarios_pagamentos
             (usuario_saldo_id, metodo_id, quantidade_peng, preco_unitario, pais_id, moeda, total_valor, referencia, estado, confirmado_por, criado_em, confirmado_em)
             values ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, now(), case when $9 = 'confirmado' then now() else null end)
             returning *`,
            [
                saldoRow.id,
                metodo_id || null,
                quantidadeBills,
                precoUnitario,
                pais_id,
                moeda,
                valorNum,
                referencia || null,
                estadoFinal,
                estadoFinal === 'confirmado' ? req.session.userId : null
            ]
        );
        const pagamento = pagRes.rows[0];

        if (estadoFinal === 'confirmado') {
            const anterior = Number(saldoRow.saldo_atual);
            const posterior = anterior + quantidadeBills;

            await db.query('update saldo set saldo_atual=$1, atualizado_em=now() where id=$2', [posterior, saldoRow.id]);

            const spRes = await db.query(
                `insert into saldo_pagamentos
                 (usuario_saldo_id, usuario_pagamento_id, quantidade_peng, tipo, descricao, criado_por, criado_em)
                 values ($1, $2, $3, 'compra', $4, $5, now())
                 returning id`,
                [saldoRow.id, pagamento.id, quantidadeBills, `Compra de ${quantidadeBills} Bills (${referencia || 'sem ref'})`, req.session.userId]
            );

            await db.query(
                `insert into saldo_registos
                 (usuario_saldo_id, saldo_pagamento_id, tipo, direcao, quantidade_peng, saldo_anterior, saldo_posterior, referencia_tipo, referencia_id, descricao, criado_por, criado_em)
                 values ($1, $2, 'compra_bills', 'entrada', $3, $4, $5, 'pagamento', $6, $7, $8, now())`,
                [saldoRow.id, spRes.rows[0].id, quantidadeBills, anterior, posterior, pagamento.id, `Pagamento confirmado (${moeda} ${valorNum})`, req.session.userId]
            );
        }

        await db.query('commit');

        return res.status(201).json({
            success: true,
            message: 'Pagamento registado com sucesso!',
            dados: pagamento
        });
    } catch (e) {
        await db.query('rollback');
        return res.status(500).json({ success: false, message: 'Erro Blingua: ' + e.message });
    }
});

// ==========================================
// 5. ATUALIZAR PREÇO DO BILL POR PAÍS (body: { pais_id, preco_por_bill })
// ==========================================
router.put('/financas/precos', AuthMiddleWare, async (req, res) => {
    if (req.session.userCargo !== 'owner') return res.status(401).json({ success: false, message: 'Acesso Negado' });
    try {
        const { pais_id, preco_por_bill } = req.body;
        const precoNum = Number(preco_por_bill);
        if (!pais_id || !precoNum || precoNum <= 0) {
            return res.status(400).json({ success: false, message: 'Informações incompleto ou inválidas!' });
        }

        const voltar = await db.query(
            `update saldo_precos
             set preco_por_peng = $1, atualizado_em = now()
             where pais_id = $2 and ativo = true
             returning *`,
            [precoNum, pais_id]
        );
        if (!voltar.rows[0]) return res.status(404).json({ success: false, message: 'Preço ativo não encontrado para este país' });

        return res.status(200).json({ success: true, message: 'Preço do Bill atualizado!', dados: voltar.rows[0] });
    } catch (e) {
        return res.status(500).json({ success: false, message: 'Erro Blingua: ' + e.message });
    }
});

// ==========================================
// 6. ATUALIZAR CUSTO DO MÓDULO EM BILLS (body: { modulo_id, custo })
// ==========================================
router.put('/financas/modulos-custo', AuthMiddleWare, async (req, res) => {
    if (req.session.userCargo !== 'owner') return res.status(401).json({ success: false, message: 'Acesso Negado' });
    try {
        const { modulo_id, custo } = req.body;
        const custoNum = Number(custo);
        if (!modulo_id || custo === undefined || isNaN(custoNum) || custoNum < 0) {
            return res.status(400).json({ success: false, message: 'Informações incompleto ou inválidas!' });
        }

        const voltar = await db.query(
            `update modulos
             set custo = $1, atualizado_em = now()
             where id = $2
             returning id, titulo, custo`,
            [custoNum, modulo_id]
        );
        if (!voltar.rows[0]) return res.status(404).json({ success: false, message: 'Módulo não encontrado' });

        return res.status(200).json({ success: true, message: 'Custo do módulo atualizado!', dados: voltar.rows[0] });
    } catch (e) {
        return res.status(500).json({ success: false, message: 'Erro Blingua: ' + e.message });
    }
});


module.exports = router;