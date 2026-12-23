const express = require('express');
const router = express.Router();
const db = require('../config/db');
const AuthMiddleWare = require('../config/middleware');
const nodemailer = require('nodemailer');

async function getConfigIdAtivo() {
    const r = await db.query(
        'select id from admin_config where ativo = true order by atualizado_em desc limit 1'
    );
    return r.rows[0]?.id || null;
}

async function auditUsuarios(usuarioId, acao, entidadeId, dados) {
    await db.query(
        `insert into b_logs (usuario_id, acao, entidade, entidade_id, dados, criado_em)
         values ($1, $2, 'usuarios', $3, $4::jsonb, now())`,
        [usuarioId, acao, String(entidadeId), JSON.stringify(dados)]
    );
}

async function enviarERegistarEmail(transport, remetenteId, item, assunto, mensagem) {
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
        [remetenteId, item.id || null, item.email, assunto, referencia, estadoFinal, enviadoEm]
    );
    return reg.rows[0];
}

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

        const [statsRes, cursoRes] = await Promise.all([
            db.query(
                `select
                    coalesce((select sum(duracao_segundos) from usuarios_atividade where usuario_id=$1), 0)::bigint as tempo_segundos,
                    coalesce((
                        select count(*) from usuarios_licoes ul
                        join usuarios_cursos uc on uc.id = ul.usuario_curso_id
                        where uc.usuario_id = $1 and ul.estado = 'concluida'
                    ), 0)::int as licoes_concluidas,
                    (select max(iniciado_em) from usuarios_atividade where usuario_id=$1) as ultimo_acesso`,
                [id]
            ),
            db.query(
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
            )
        ]);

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

        await db.query('begin');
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
        if (!voltar.rows[0]) {
            await db.query('rollback');
            return res.status(404).json({ success: false, message: 'Conta não existe' });
        }

        const configId = await getConfigIdAtivo();
        await auditUsuarios(req.session.userId, 'atualizar_usuario_owner', id, {
            config_id: configId,
            ativo: voltar.rows[0].ativo,
            email: voltar.rows[0].email
        });
        await db.query('commit');

        return res.status(200).json({ success: true, message: 'Usuário atualizado com sucesso!', dados: voltar.rows[0] });
    } catch (e) {
        await db.query('rollback');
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
            if (!item?.email) continue;
            const reg = await enviarERegistarEmail(transport, req.session.userId, item, assunto, mensagem);
            resultados.push(reg);
        }

        const configId = await getConfigIdAtivo();
        await auditUsuarios(req.session.userId, 'enviar_email_owner', req.session.userId, {
            config_id: configId,
            total: resultados.length,
            assunto
        });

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
        if (!usuario_id && !email) { return res.status(400).json({ success: false, message: 'Informe usuario_id ou email!' }); }

        const condicao = usuario_id ? 'destinatario_id = $1' : 'lower(destinatario_email) = lower($1)';
        const valor = usuario_id || email;

        const resultado = await db.query(
            `select id, remetente_id, destinatario_id, destinatario_email, assunto, referencia_provedor, estado, enviado_em, criado_em
             from emails
             where ${condicao}
             order by criado_em desc`,
            [valor]
        );

        return res.status(200).json({ success: true, message: 'Histórico buscado com sucesso', dados: resultado.rows });
    } catch (e) {
        return res.status(500).json({ success: false, message: 'Erro Blingua: ' + e.message });
    }
});

module.exports = router;