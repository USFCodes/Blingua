const express = require('express');
const router = express.Router();
const db = require('../config/db');
const AuthMiddleWare = require('../config/middleware');

function isUuid(v) {
    return typeof v === 'string' && /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(v);
}

// ==========================================
// 1. GET LÍNGUAS
// ==========================================
router.get('/nlinguas', async (req, res) => {
    try {
        const r = await db.query(
            `select codigo from b_linguas
             where ativo = true
             order by nome asc`
        );

        return res.status(200).json({success: true,
            message: 'Línguas carregadas',
            dados: r.rows
        });
    } catch (e) {
        return res.status(500).json({ success: false, message: 'Erro Blingua: ' + e.message });
    }
});

router.get('/alinguas', async (req, res) => {
    try {
        const r = await db.query(
            `select id, codigo, nome, variante
             from b_linguas
             where ativo = true
             order by nome asc`
        );

        return res.status(200).json({success: true,
            message: 'Línguas carregadas',
            dados: r.rows
        });
    } catch (e) {
        return res.status(500).json({ success: false, message: 'Erro Blingua: ' + e.message });
    }
});

// ==========================================
// 2. GET NÍVEIS DENTRO DE UMA LÍNGUA
// ?lingua_id=<uuid>
// ==========================================
router.get('/', AuthMiddleWare, async (req, res) => {
    try {
        const userId = req.session.userId;
        const linguaId = req.query.lingua_id;

        if (!linguaId || !isUuid(linguaId)) {
            return res.status(400).json({ success: false, message: 'lingua_id inválido!' });
        }

        // Busca os níveis da língua escolhida
        const niveisRes = await db.query(
            `select id, ling_origem_id, ling_alvo_id, codigo, nome, ordem
             from niveis
             where ativo = true and ling_alvo_id = $1
             order by ordem asc, codigo asc`,
            [linguaId]
        );

        // Busca o progresso de módulos do aluno
        const progRes = await db.query(
            `select m.nivel_id,
                    count(m.id)::int as total_modulos,
                    count(ump.id) filter (where ump.estado = 'concluido')::int as modulos_concluidos
             from modulos m
             left join usuarios_modulos_progresso ump
               on ump.modulo_id = m.id and ump.usuario_id = $1
             where m.ativo = true
             group by m.nivel_id`,
            [userId]
        );

        // Busca se o aluno foi aprovado em avaliação por nível
        const avalRes = await db.query(
            `select ua.nivel_id,
                    bool_or(ua.aprovado) as aprovado,
                    max(ua.mf)::numeric as melhor_mf
             from usuarios_avaliacoes ua
             join usuarios_cursos uc on uc.id = ua.usuario_curso_id
             where uc.usuario_id = $1
             group by ua.nivel_id`,
            [userId]
        );

        // Junta tudo em JavaScript (mais simples de ler e debugar)
        const progPorNivel = {};
        for (const p of progRes.rows) {
            progPorNivel[p.nivel_id] = p;
        }

        const avalPorNivel = {};
        for (const a of avalRes.rows) {
            avalPorNivel[a.nivel_id] = a;
        }

        const dados = niveisRes.rows.map((n) => {
            const p = progPorNivel[n.id] || { total_modulos: 0, modulos_concluidos: 0 };
            const a = avalPorNivel[n.id] || { aprovado: false, melhor_mf: null };

            const terminouModulos = p.total_modulos > 0 && p.modulos_concluidos === p.total_modulos;
            const concluido = Boolean(a.aprovado || terminouModulos);

            return {
                ...n,
                total_modulos: p.total_modulos,
                modulos_concluidos: p.modulos_concluidos,
                melhor_mf: a.melhor_mf,
                concluido,
                marca_concluido: concluido ? 'Concluído' : null
            };
        });

        return res.status(200).json({
            success: true,
            message: 'Níveis carregados',
            dados
        });
    } catch (e) {
        return res.status(500).json({ success: false, message: 'Erro Blingua: ' + e.message });
    }
});

function isUuid(v) {
    return typeof v === 'string' && /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(v);
}

function montarSeloConclusao(concluido, notaFinal) {
    if (!concluido) return null;
    return {
        texto: 'Módulo concluído',
        codigo: 'CONCLUIDO',
        icone: 'check-circle',
        nota_final: notaFinal !== null && notaFinal !== undefined ? Number(notaFinal) : null
    };
}

// ==========================================
// 1. MÓDULOS DENTRO DE UM NÍVEL (+ total, progresso e marca)
// GET /api/modulos?nivel_id=<uuid>
// ==========================================
router.get('/', AuthMiddleWare, async (req, res) => {
    try {
        const userId = req.session.userId;
        const nivelId = req.query.nivel_id;

        if (!nivelId || !isUuid(nivelId)) {
            return res.status(400).json({ success: false, message: 'nivel_id inválido!' });
        }

        const nivelRes = await db.query(
            `select n.id, n.codigo, n.nome, n.ling_origem_id, n.ling_alvo_id
             from niveis n
             where n.id = $1 and n.ativo = true
             limit 1`,
            [nivelId]
        );

        if (!nivelRes.rows[0]) {
            return res.status(404).json({ success: false, message: 'Nível não encontrado!' });
        }

        const modulosRes = await db.query(
            `select id, nivel_id, ordem, titulo, descricao, custo
             from modulos
             where nivel_id = $1 and ativo = true
             order by ordem asc nulls last, titulo asc`,
            [nivelId]
        );

        const licoesRes = await db.query(
            `select ml.modulo_id,
                    count(*)::int as total_licoes,
                    coalesce(sum(ml.duracao), 0)::int as duracao_segundos
             from modulos_licoes ml
             join modulos m on m.id = ml.modulo_id
             where m.nivel_id = $1 and m.ativo = true and ml.ativo = true
             group by ml.modulo_id`,
            [nivelId]
        );

        const progRes = await db.query(
            `select ump.modulo_id, ump.licoes_concluidas, ump.total_licoes,
                    ump.percentual, ump.nota_final, ump.estado, ump.ultima_licao_id
             from usuarios_modulos_progresso ump
             join modulos m on m.id = ump.modulo_id
             where ump.usuario_id = $1 and m.nivel_id = $2`,
            [userId, nivelId]
        );

        const licoesPorModulo = {};
        for (const l of licoesRes.rows) {
            licoesPorModulo[l.modulo_id] = l;
        }

        const progPorModulo = {};
        for (const p of progRes.rows) {
            progPorModulo[p.modulo_id] = p;
        }

        let modulosConcluidos = 0;

        const modulos = modulosRes.rows.map((m, idx) => {
            const l = licoesPorModulo[m.id] || { total_licoes: 0, duracao_segundos: 0 };
            const p = progPorModulo[m.id] || null;
            const concluido = p ? p.estado === 'concluido' : false;
            if (concluido) modulosConcluidos += 1;

            const notaFinal = p ? p.nota_final : null;

            return {
                ...m,
                numero: m.ordem || idx + 1,
                custo_bills: Number(m.custo || 0),
                total_licoes: l.total_licoes,
                duracao_segundos: l.duracao_segundos,
                duracao_horas: Number((l.duracao_segundos / 3600).toFixed(1)),
                estado: p ? p.estado : 'nao_iniciado',
                licoes_concluidas: p ? Number(p.licoes_concluidas || 0) : 0,
                percentual: p ? Number(p.percentual || 0) : 0,
                nota_final: notaFinal,
                ultima_licao_id: p ? p.ultima_licao_id : null,
                concluido,
                marca_concluido: concluido ? 'Concluído' : null,
                selo_conclusao: montarSeloConclusao(concluido, notaFinal)
            };
        });

        return res.status(200).json({
            success: true,
            message: 'Módulos carregados',
            dados: {
                nivel: nivelRes.rows[0],
                total_modulos: modulos.length,
                modulos_concluidos: modulosConcluidos,
                modulos
            }
        });
    } catch (e) {
        return res.status(500).json({ success: false, message: 'Erro Blingua: ' + e.message });
    }
});

// ==========================================
// 2. INFO DETALHADA DE UM MÓDULO
// GET /api/modulos/:moduloId
// ==========================================
router.get('/:moduloId', AuthMiddleWare, async (req, res) => {
    try {
        const userId = req.session.userId;
        const { moduloId } = req.params;

        if (!isUuid(moduloId)) {
            return res.status(400).json({ success: false, message: 'moduloId inválido!' });
        }

        const modRes = await db.query(
            `select m.id, m.nivel_id, m.ordem, m.titulo, m.descricao, m.custo,
                    n.codigo as nivel_codigo, n.nome as nivel_nome,
                    n.ling_origem_id, n.ling_alvo_id
             from modulos m
             left join niveis n on n.id = m.nivel_id
             where m.id = $1 and m.ativo = true
             limit 1`,
            [moduloId]
        );

        const modulo = modRes.rows[0];
        if (!modulo) {
            return res.status(404).json({ success: false, message: 'Módulo não encontrado!' });
        }

        const [licoesStatsRes, progRes] = await Promise.all([
            db.query(
                `select count(*)::int as total_licoes,
                        coalesce(sum(duracao), 0)::int as duracao_segundos
                 from modulos_licoes
                 where modulo_id = $1 and ativo = true`,
                [moduloId]
            ),
            db.query(
                `select licoes_concluidas, total_licoes, percentual, nota_final, estado, ultima_licao_id
                 from usuarios_modulos_progresso
                 where usuario_id = $1 and modulo_id = $2
                 limit 1`,
                [userId, moduloId]
            )
        ]);

        const stats = licoesStatsRes.rows[0] || { total_licoes: 0, duracao_segundos: 0 };
        const prog = progRes.rows[0] || null;
        const concluido = prog ? prog.estado === 'concluido' : false;
        const notaFinal = prog ? prog.nota_final : null;

        return res.status(200).json({
            success: true,
            message: 'Info do módulo carregada',
            dados: {
                id: modulo.id,
                nivel_id: modulo.nivel_id,
                nivel_codigo: modulo.nivel_codigo,
                nivel_nome: modulo.nivel_nome,
                ling_origem_id: modulo.ling_origem_id,
                ling_alvo_id: modulo.ling_alvo_id,
                ordem: modulo.ordem,
                titulo: modulo.titulo,
                descricao: modulo.descricao,
                custo_bills: Number(modulo.custo || 0),
                total_licoes: stats.total_licoes,
                duracao_segundos: stats.duracao_segundos,
                duracao_horas: Number((stats.duracao_segundos / 3600).toFixed(1)),
                progresso: prog || {
                    licoes_concluidas: 0,
                    total_licoes: stats.total_licoes,
                    percentual: 0,
                    nota_final: null,
                    estado: 'nao_iniciado',
                    ultima_licao_id: null
                },
                concluido,
                marca_concluido: concluido ? 'Concluído' : null,
                selo_conclusao: montarSeloConclusao(concluido, notaFinal)
            }
        });
    } catch (e) {
        return res.status(500).json({ success: false, message: 'Erro Blingua: ' + e.message });
    }
});

// ==========================================
// 3. LIÇÕES DENTRO DE UM MÓDULO
// GET /api/modulos/:moduloId/licoes
// ==========================================
router.get('/:moduloId/licoes', AuthMiddleWare, async (req, res) => {
    try {
        const userId = req.session.userId;
        const { moduloId } = req.params;

        if (!isUuid(moduloId)) {
            return res.status(400).json({ success: false, message: 'moduloId inválido!' });
        }

        const modRes = await db.query(
            `select id, nivel_id, titulo, ordem
             from modulos
             where id = $1 and ativo = true
             limit 1`,
            [moduloId]
        );

        const modulo = modRes.rows[0];
        if (!modulo) {
            return res.status(404).json({ success: false, message: 'Módulo não encontrado!' });
        }

        // Busca lições ativas do módulo
        const licoesRes = await db.query(
            `select id, modulo_id, codigo, template, titulo, descricao, ordem, duracao, estado, publicado_em
             from modulos_licoes
             where modulo_id = $1 and ativo = true
             order by ordem asc nulls last, titulo asc`,
            [moduloId]
        );

        // Busca progresso do aluno nas lições desse módulo
        const progRes = await db.query(
            `select ul.modulo_licao_id, ul.estado, ul.progresso, ul.iniciado_em, ul.concluido_em
             from usuarios_licoes ul
             join usuarios_cursos uc on uc.id = ul.usuario_curso_id
             join modulos_licoes ml on ml.id = ul.modulo_licao_id
             where uc.usuario_id = $1 and ml.modulo_id = $2`,
            [userId, moduloId]
        );

        const progPorLicao = {};
        for (const p of progRes.rows) {
            progPorLicao[p.modulo_licao_id] = p;
        }

        let concluidas = 0;
        const licoes = licoesRes.rows.map((l, idx) => {
            const p = progPorLicao[l.id] || null;
            const concluida = p ? p.estado === 'concluida' : false;
            if (concluida) concluidas += 1;

            return {
                ...l,
                numero: l.ordem || idx + 1,
                progresso_aluno: {
                    estado: p ? p.estado : 'nao_iniciada',
                    progresso: p ? Number(p.progresso || 0) : 0,
                    iniciado_em: p ? p.iniciado_em : null,
                    concluido_em: p ? p.concluido_em : null,
                    concluida,
                    marca_concluido: concluida ? 'Concluída' : null
                }
            };
        });

        return res.status(200).json({
            success: true,
            message: 'Lições do módulo carregadas',
            dados: {
                modulo,
                total_licoes: licoes.length,
                licoes_concluidas: concluidas,
                licoes
            }
        });
    } catch (e) {
        return res.status(500).json({ success: false, message: 'Erro Blingua: ' + e.message });
    }
});

module.exports = router;
