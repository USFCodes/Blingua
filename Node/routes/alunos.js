const express = require('express');
const router = express.Router();
const db = require('../config/db');
const AuthMiddleWare = require('../config/middleware');

function isUuid(v) {
    return typeof v === 'string' && /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(v);
}

// ==========================================
// 1. DASHBOARD PRINCIPAL
// ==========================================
router.get('/dashboard', AuthMiddleWare, async (req, res) => {
    try {
        const userId = req.session.userId;

        const [usuarioRes, saldoRes, modulosStatsRes, mediaRes, ultimaAulaRes, modulosPreviewRes, carteiraRes] = await Promise.all([
            db.query(
                `select u.id, u.nome, u.apelido, u.local, u.pais_id, p.nome as pais_nome
                 from usuarios u
                 left join b_paises p on p.id = u.pais_id
                 where u.id = $1 limit 1`,
                [userId]
            ),
            db.query(
                'select coalesce(saldo_atual, 0)::numeric as saldo_bills from saldo where usuario_id = $1 limit 1',
                [userId]
            ),
            db.query(
                `select
                    (select count(*)::int from modulos where ativo = true) as total_modulos,
                    count(*) filter (where estado = 'concluido')::int as modulos_concluidos
                 from usuarios_modulos_progresso
                 where usuario_id = $1`,
                [userId]
            ),
            db.query(
                `select coalesce(round(avg(ua.mf)::numeric, 2), 0) as media_geral,
                        coalesce(round(sum(ua.mf)::numeric, 2), 0) as soma_mf
                 from usuarios_avaliacoes ua
                 join usuarios_cursos uc on uc.id = ua.usuario_curso_id
                 where uc.usuario_id = $1`,
                [userId]
            ),
            db.query(
                `select ump.modulo_id,
                        ump.nivel_id,
                        uc.ling_origem_id as lingua_id,
                        ump.ultima_licao_id as licao_id,
                        m.titulo as modulo_titulo,
                        ml.titulo as licao_titulo
                 from usuarios_modulos_progresso ump
                 join modulos m on m.id = ump.modulo_id
                 left join modulos_licoes ml on ml.id = ump.ultima_licao_id
                 left join lateral (
                     select ling_origem_id
                     from usuarios_cursos
                     where usuario_id = $1
                     order by atualizado_em desc nulls last
                     limit 1
                 ) uc on true
                 where ump.usuario_id = $1
                 order by ump.atualizado_em desc
                 limit 1`,
                [userId]
            ),
            db.query(
                `select ump.modulo_id, ump.nivel_id, m.titulo, ump.estado,
                        ump.percentual, ump.nota_final, ump.atualizado_em
                 from usuarios_modulos_progresso ump
                 join modulos m on m.id = ump.modulo_id
                 where ump.usuario_id = $1
                 order by ump.atualizado_em desc
                 limit 6`,
                [userId]
            ),
            db.query(
                `select sr.id, sr.tipo, sr.direcao, sr.quantidade_peng as bills, sr.descricao, sr.criado_em
                 from saldo_registos sr
                 join saldo s on s.id = sr.usuario_saldo_id
                 where s.usuario_id = $1
                 order by sr.criado_em desc
                 limit 6`,
                [userId]
            )
        ]);

        const somaMf = Number(mediaRes.rows[0]?.soma_mf || 0);
        const rankRes = await db.query(
            `select (count(*) + 1)::int as posicao
             from (
                 select uc.usuario_id, coalesce(sum(ua.mf), 0) as total_mf
                 from usuarios_avaliacoes ua
                 join usuarios_cursos uc on uc.id = ua.usuario_curso_id
                 group by uc.usuario_id
                 having coalesce(sum(ua.mf), 0) > $1
             ) t`,
            [somaMf]
        );

        const stats = modulosStatsRes.rows[0] || { total_modulos: 0, modulos_concluidos: 0 };

        return res.status(200).json({
            success: true,
            message: 'Dashboard carregado',
            dados: {
                usuario: usuarioRes.rows[0] || null,
                moeda: 'Bill',
                continuar_aula: ultimaAulaRes.rows[0] || null,
                cards: {
                    modulos_concluidos: stats.modulos_concluidos,
                    total_modulos: stats.total_modulos,
                    media_geral: Number(mediaRes.rows[0]?.media_geral || 0),
                    saldo_bills: Number(saldoRes.rows[0]?.saldo_bills || 0),
                    ranking_global: rankRes.rows[0]?.posicao || 1,
                    soma_mf: somaMf
                },
                modulos_preview: modulosPreviewRes.rows,
                movimentos_bills: carteiraRes.rows
            }
        });
    } catch (e) {
        return res.status(500).json({ success: false, message: 'Erro Blingua: ' + e.message });
    }
});

// ==========================================
// 2. ALUNOS PELO MUNDO — lista (?pais_id= & ?local= & ?busca=)
// ==========================================
router.get('/mundo/alunos', AuthMiddleWare, async (req, res) => {
    try {
        const { pais_id, local, busca } = req.query;
        const params = [];
        let query = `
            select u.id, u.nome, u.apelido, u.foto, u.local, u.pais_id, p.nome as pais_nome
            from usuarios u
            left join b_paises p on p.id = u.pais_id
            where u.ativo = true and coalesce(u.perfil, '') <> 'owner'
        `;

        if (pais_id && isUuid(pais_id)) {
            params.push(pais_id);
            query += ` and u.pais_id = $${params.length}`;
        }
        if (local) {
            params.push(`%${local.trim()}%`);
            query += ` and coalesce(u.local, '') ilike $${params.length}`;
        }
        if (busca) {
            params.push(`%${busca.trim()}%`);
            query += ` and (u.nome ilike $${params.length} or u.apelido ilike $${params.length})`;
        }

        query += ' order by u.nome asc limit 100';
        const r = await db.query(query, params);
        return res.status(200).json({ success: true, message: 'Alunos carregados', dados: r.rows });
    } catch (e) {
        return res.status(500).json({ success: false, message: 'Erro Blingua: ' + e.message });
    }
});

// ==========================================
// 3. ALUNOS PELO MUNDO — contagem por país
// ==========================================
router.get('/mundo/paises', AuthMiddleWare, async (req, res) => {
    try {
        const r = await db.query(`
            select p.id as pais_id, p.nome as pais_nome, p.indicativo,
                   count(u.id)::int as total_alunos
            from b_paises p
            left join usuarios u on u.pais_id = p.id and u.ativo = true and coalesce(u.perfil, '') <> 'owner'
            where p.ativo = true
            group by p.id, p.nome, p.indicativo
            order by total_alunos desc, p.nome asc
        `);
        return res.status(200).json({ success: true, message: 'Contagem por país carregada', dados: r.rows });
    } catch (e) {
        return res.status(500).json({ success: false, message: 'Erro Blingua: ' + e.message });
    }
});

// ==========================================
// 4. PARTICIPAÇÕES NO MÊS (?meses=6)
// ==========================================
router.get('/participacoes/mensal', AuthMiddleWare, async (req, res) => {
    try {
        const meses = Math.min(Math.max(Number(req.query.meses) || 6, 1), 12);
        const r = await db.query(
            `select to_char(ano_mes, 'YYYY-MM') as mes,
                    minutos_estudo,
                    round((minutos_estudo / 60.0)::numeric, 1) as horas_estudo,
                    aulas_concluidas
             from usuarios_participacao_mensal
             where usuario_id = $1
               and ano_mes >= (date_trunc('month', now()) - (($2 - 1) || ' months')::interval)::date
             order by ano_mes asc`,
            [req.session.userId, meses]
        );
        return res.status(200).json({ success: true, message: 'Participações carregadas', dados: r.rows });
    } catch (e) {
        return res.status(500).json({ success: false, message: 'Erro Blingua: ' + e.message });
    }
});

// ==========================================
// 5. MEUS MÓDULOS & NOTAS (?estado=todos|concluido|em_curso)
// ==========================================
router.get('/modulos', AuthMiddleWare, async (req, res) => {
    try {
        const { estado } = req.query;
        const params = [req.session.userId];
        let query = `
            select ump.modulo_id, ump.nivel_id, m.titulo, m.ordem, m.custo,
                   ump.licoes_concluidas, ump.total_licoes, ump.percentual,
                   ump.nota_final, ump.estado, ump.ultima_licao_id, ump.atualizado_em
            from usuarios_modulos_progresso ump
            join modulos m on m.id = ump.modulo_id
            where ump.usuario_id = $1
        `;

        if (estado && ['concluido', 'em_curso'].includes(estado)) {
            params.push(estado);
            query += ' and ump.estado = $2';
        }

        query += ' order by ump.atualizado_em desc';
        const r = await db.query(query, params);
        return res.status(200).json({ success: true, message: 'Módulos carregados', dados: r.rows });
    } catch (e) {
        return res.status(500).json({ success: false, message: 'Erro Blingua: ' + e.message });
    }
});

// ==========================================
// 6. ALUNOS MAIS RANKEADOS POR MF (?pais_id=)
// ==========================================
router.get('/ranking', AuthMiddleWare, async (req, res) => {
    try {
        const { pais_id } = req.query;
        const params = [];
        let filtroPais = '';

        if (pais_id && isUuid(pais_id)) {
            params.push(pais_id);
            filtroPais = ' where coalesce(ua.pais_id, u.pais_id) = $1';
        }

        const r = await db.query(
            `select u.id as usuario_id, u.nome, u.apelido, u.foto, u.local,
                    coalesce(ua.pais_id, u.pais_id) as pais_id,
                    p.nome as pais_nome,
                    coalesce(round(sum(ua.mf)::numeric, 2), 0) as total_mf,
                    coalesce(round(avg(ua.mf)::numeric, 2), 0) as media_mf
             from usuarios_avaliacoes ua
             join usuarios_cursos uc on uc.id = ua.usuario_curso_id
             join usuarios u on u.id = uc.usuario_id
             left join b_paises p on p.id = coalesce(ua.pais_id, u.pais_id)
             ${filtroPais}
             group by u.id, u.nome, u.apelido, u.foto, u.local, coalesce(ua.pais_id, u.pais_id), p.nome
             order by total_mf desc, media_mf desc
             limit 20`,
            params
        );

        const dados = r.rows.map((row, idx) => ({ posicao: idx + 1, ...row }));
        return res.status(200).json({ success: true, message: 'Ranking carregado', dados });
    } catch (e) {
        return res.status(500).json({ success: false, message: 'Erro Blingua: ' + e.message });
    }
});

// ==========================================
// 7. CRÉDITOS GANHOS & GASTOS (Bills)
// ==========================================
router.get('/saldo/movimentos', AuthMiddleWare, async (req, res) => {
    try {
        const limit = Math.min(Math.max(Number(req.query.limit) || 20, 1), 100);
        const r = await db.query(
            `select sr.id, sr.tipo, sr.direcao, sr.quantidade_peng as bills,
                    sr.saldo_anterior, sr.saldo_posterior, sr.descricao, sr.criado_em
             from saldo_registos sr
             join saldo s on s.id = sr.usuario_saldo_id
             where s.usuario_id = $1
             order by sr.criado_em desc
             limit $2`,
            [req.session.userId, limit]
        );
        return res.status(200).json({ success: true, message: 'Movimentos carregados', dados: r.rows });
    } catch (e) {
        return res.status(500).json({ success: false, message: 'Erro Blingua: ' + e.message });
    }
});

// ==========================================
// 8. REGISTAR PROGRESSO / AULA
// ==========================================
router.post('/progresso/aula', AuthMiddleWare, async (req, res) => {
    try {
        const userId = req.session.userId;
        const {
            modulo_id,
            nivel_id,
            licao_id,
            licoes_concluidas,
            total_licoes,
            percentual,
            nota_final,
            minutos_estudo,
            concluida
        } = req.body;

        if (!modulo_id || !isUuid(modulo_id)) {
            return res.status(400).json({ success: false, message: 'modulo_id inválido!' });
        }

        const pct = Math.min(Math.max(Number(percentual) || 0, 0), 100);
        const estado = concluida || pct >= 100 ? 'concluido' : 'em_curso';
        const notaNum = nota_final !== undefined && nota_final !== null ? Number(nota_final) : null;
        const concNum = Math.max(Number(licoes_concluidas) || 0, 0);
        const totNum = Math.max(Number(total_licoes) || 0, 0);

        await db.query(
            `insert into usuarios_modulos_progresso
             (usuario_id, nivel_id, modulo_id, ultima_licao_id, licoes_concluidas, total_licoes, percentual, nota_final, estado, atualizado_em)
             values ($1, $2, $3, $4, $5, $6, $7, $8, $9, now())
             on conflict (usuario_id, modulo_id) do update set
                 nivel_id = coalesce(excluded.nivel_id, usuarios_modulos_progresso.nivel_id),
                 ultima_licao_id = coalesce(excluded.ultima_licao_id, usuarios_modulos_progresso.ultima_licao_id),
                 licoes_concluidas = greatest(usuarios_modulos_progresso.licoes_concluidas, excluded.licoes_concluidas),
                 total_licoes = greatest(usuarios_modulos_progresso.total_licoes, excluded.total_licoes),
                 percentual = greatest(usuarios_modulos_progresso.percentual, excluded.percentual),
                 nota_final = coalesce(excluded.nota_final, usuarios_modulos_progresso.nota_final),
                 estado = case when usuarios_modulos_progresso.estado = 'concluido' or excluded.estado = 'concluido' then 'concluido' else 'em_curso' end,
                 atualizado_em = now()`,
            [
                userId,
                isUuid(nivel_id) ? nivel_id : null,
                modulo_id,
                isUuid(licao_id) ? licao_id : null,
                concNum,
                totNum,
                pct,
                notaNum,
                estado
            ]
        );

        const minNum = Math.max(Number(minutos_estudo) || 0, 0);
        const aulaInc = concluida ? 1 : 0;
        if (minNum > 0 || aulaInc > 0) {
            await db.query(
                `insert into usuarios_participacao_mensal (usuario_id, ano_mes, minutos_estudo, aulas_concluidas, atualizado_em)
                 values ($1, date_trunc('month', now())::date, $2, $3, now())
                 on conflict (usuario_id, ano_mes) do update set
                     minutos_estudo = usuarios_participacao_mensal.minutos_estudo + excluded.minutos_estudo,
                     aulas_concluidas = usuarios_participacao_mensal.aulas_concluidas + excluded.aulas_concluidas,
                     atualizado_em = now()`,
                [userId, minNum, aulaInc]
            );
        }

        return res.status(200).json({ success: true, message: 'Progresso atualizado', dados: { estado, percentual: pct } });
    } catch (e) {
        return res.status(500).json({ success: false, message: 'Erro Blingua: ' + e.message });
    }
});

module.exports = router;
