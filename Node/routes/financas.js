const express = require('express');
const router = express.Router();
const db = require('../config/db');
const AuthMiddleWare = require('../config/middleware');

async function getConfigFinancas() {
    const r = await db.query(`
        select ac.id as config_id,
               coalesce(acs.saldo_inicial_bills, 10) as saldo_inicial_bills,
               coalesce(acs.exigir_referencia_pagamento, true) as exigir_referencia_pagamento,
               coalesce(acn.pagamento_confirmado, true) as notif_pagamento_confirmado
        from admin_config ac
        left join admin_config_saldo acs on acs.config_id = ac.id
        left join admin_config_notif_regras acn on acn.config_id = ac.id
        where ac.ativo = true
        order by ac.atualizado_em desc
        limit 1
    `);
    return r.rows[0] || {
        config_id: null,
        saldo_inicial_bills: 10,
        exigir_referencia_pagamento: true,
        notif_pagamento_confirmado: true
    };
}

async function runFinTx(fn) {
    await db.query('begin');
    try {
        const res = await fn();
        await db.query('commit');
        return res;
    } catch (e) {
        await db.query('rollback');
        throw e;
    }
}

async function obterOuCriarSaldoLock(usuarioId, saldoInicial = 0) {
    let saldoRes = await db.query('select * from saldo where usuario_id=$1 for update', [usuarioId]);
    if (!saldoRes.rows[0]) {
        saldoRes = await db.query(
            `insert into saldo (usuario_id, saldo_atual, ativo, criado_em, atualizado_em)
             values ($1, $2, true, now(), now()) returning *`,
            [usuarioId, saldoInicial]
        );
    }
    return saldoRes.rows[0];
}

async function registarLogFinancas(usuarioId, acao, entidade, entidadeId, dados) {
    await db.query(
        `insert into b_logs (usuario_id, acao, entidade, entidade_id, dados, criado_em)
         values ($1, $2, $3, $4, $5::jsonb, now())`,
        [usuarioId, acao, entidade, String(entidadeId), JSON.stringify(dados)]
    );
}

async function notificarPagamentoConfirmado(usuarioId, quantidadeBills, moeda, valor, referencia) {
    await db.query(
        `insert into notificacoes
         (usuario_id, tipo, titulo, conteudo, referencia_tipo, referencia_id, lida, criada_em)
         values ($1, 'pagamento_confirmado', 'Pagamento confirmado', $2, 'pagamento', $3, false, now())`,
        [
            usuarioId,
            `Recebeste ${quantidadeBills} Bills referentes ao pagamento de ${moeda} ${valor}.`,
            referencia || null
        ]
    );
}

// ==========================================
// OWNER — 1. CONTABILIDADE MENSAL + MOVIMENTOS
// ==========================================
router.get('/financas/contabilidade', AuthMiddleWare, async (req, res) => {
    if (req.session.userCargo !== 'owner') return res.status(401).json({ success: false, message: 'Acesso Negado' });
    try {
        const { mes, busca, estado } = req.query;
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
                sr.id, sr.tipo, sr.direcao, sr.quantidade_peng as bills_aplicado,
                sr.saldo_anterior, sr.saldo_posterior, sr.referencia_tipo, sr.referencia_id,
                sr.descricao, sr.criado_em,
                u.id as usuario_id, u.nome, u.apelido, u.email,
                up.total_valor as valor_recebido, up.moeda,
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
                u.nome ilike $${params.length} or u.apelido ilike $${params.length}
                or u.email ilike $${params.length} or coalesce(sr.referencia_id, '') ilike $${params.length}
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
                moeda_sistema: 'Bill',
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
// OWNER — 2. DADOS PARA CRÉDITOS, PREÇOS, MÉTODOS E MÓDULOS
// ==========================================
router.get('/financas/config', AuthMiddleWare, async (req, res) => {
    if (req.session.userCargo !== 'owner') return res.status(401).json({ success: false, message: 'Acesso Negado' });
    try {
        const [usuariosSaldo, precos, metodos, modulosCustos] = await Promise.all([
            db.query(`
                select u.id, u.nome, u.apelido, u.email, u.pais_id, s.id as saldo_id, coalesce(s.saldo_atual, 0) as saldo_atual
                from usuarios u left join saldo s on s.usuario_id = u.id order by u.nome asc
            `),
            db.query(`
                select sp.id, sp.pais_id, sp.preco_por_peng as preco_por_bill, sp.ativo, sp.atualizado_em,
                       p.nome as pais_nome, p.moeda, p.simbolo
                from saldo_precos sp join b_paises p on p.id = sp.pais_id
                where sp.ativo = true order by p.nome asc
            `),
            db.query(`
                select id, pais_id, banco, titular, conta, numero, tipo, instrucoes, taxa_percentual, taxa_fixa, ativo
                from saldo_paga_metodos where ativo = true order by tipo asc
            `),
            db.query(`
                select m.id, m.titulo, m.ordem, m.custo, m.ativo, n.codigo as nivel_codigo, n.nome as nivel_nome
                from modulos m left join niveis n on n.id = m.nivel_id
                order by n.ordem asc nulls last, m.ordem asc, m.titulo asc
            `)
        ]);

        return res.status(200).json({
            success: true,
            message: 'Configurações financeiras carregadas',
            dados: { usuarios: usuariosSaldo.rows, precos: precos.rows, metodos: metodos.rows, modulos: modulosCustos.rows }
        });
    } catch (e) {
        return res.status(500).json({ success: false, message: 'Erro Blingua: ' + e.message });
    }
});

// ==========================================
// OWNER — 3. GERAR / AJUSTAR BILLS MANUALMENTE
// ==========================================
router.post('/financas/gerar-bills', AuthMiddleWare, async (req, res) => {
    if (req.session.userCargo !== 'owner') return res.status(401).json({ success: false, message: 'Acesso Negado' });
    try {
        const { usuario_id, operacao, quantidade, motivo } = req.body;
        const qtd = Number(quantidade);
        if (!usuario_id || !qtd || qtd <= 0 || !['adicionar', 'remover'].includes(operacao)) {
            return res.status(400).json({ success: false, message: 'Informações incompleto ou inválidas!' });
        }

        const cfg = await getConfigFinancas();
        const resultado = await runFinTx(async () => {
            const saldoRow = await obterOuCriarSaldoLock(usuario_id, 0);
            const anterior = Number(saldoRow.saldo_atual);
            const direcao = operacao === 'adicionar' ? 'entrada' : 'saida';
            const posterior = operacao === 'adicionar' ? anterior + qtd : anterior - qtd;
            if (posterior < 0) return { erroSaldo: true };

            await db.query('update saldo set saldo_atual=$1, atualizado_em=now() where id=$2', [posterior, saldoRow.id]);

            const regRes = await db.query(
                `insert into saldo_registos
                 (usuario_saldo_id, tipo, direcao, quantidade_peng, saldo_anterior, saldo_posterior, referencia_tipo, descricao, criado_por, criado_em)
                 values ($1, 'ajuste_manual', $2, $3, $4, $5, 'ajuste_owner', $6, $7, now()) returning *`,
                [saldoRow.id, direcao, qtd, anterior, posterior, motivo || 'Ajuste manual pelo Owner', req.session.userId]
            );

            await registarLogFinancas(req.session.userId, 'ajuste_bills', 'saldo', saldoRow.id, {
                config_id: cfg.config_id, alvo_usuario_id: usuario_id, operacao, quantidade: qtd, motivo
            });

            return { saldo_atual: posterior, registo: regRes.rows[0] };
        });

        if (resultado.erroSaldo) {
            return res.status(400).json({ success: false, message: 'Saldo insuficiente para remover essa quantidade de Bills!' });
        }

        return res.status(200).json({ success: true, message: 'Saldo de Bills atualizado com sucesso!', dados: resultado });
    } catch (e) {
        return res.status(500).json({ success: false, message: 'Erro Blingua: ' + e.message });
    }
});

// ==========================================
// OWNER — 4. REGISTAR PAGAMENTO & CREDITAR BILLS
// ==========================================
router.post('/financas/pagamentos', AuthMiddleWare, async (req, res) => {
    if (req.session.userCargo !== 'owner') return res.status(401).json({ success: false, message: 'Acesso Negado' });
    try {
        const { usuario_id, valor, pais_id, moeda, metodo_id, estado, referencia } = req.body;
        const valorNum = Number(valor);
        if (!usuario_id || !valorNum || valorNum <= 0 || !pais_id || !moeda) {
            return res.status(400).json({ success: false, message: 'Informações incompleto!' });
        }

        const cfg = await getConfigFinancas();
        if (cfg.exigir_referencia_pagamento && !String(referencia || '').trim()) {
            return res.status(400).json({ success: false, message: 'A referência do pagamento é obrigatória pelas definições!' });
        }

        const precoRes = await db.query('select preco_por_peng from saldo_precos where pais_id=$1 and ativo=true limit 1', [pais_id]);
        if (!precoRes.rows[0]) return res.status(400).json({ success: false, message: 'Preço de Bill não configurado para este país!' });

        if (metodo_id) {
            const metodoRes = await db.query('select id from saldo_paga_metodos where id=$1 and pais_id=$2 and ativo=true', [metodo_id, pais_id]);
            if (!metodoRes.rows[0]) {
                return res.status(400).json({ success: false, message: 'Não existe plataforma ativa para este país e moeda. Configure-a em Definições.' });
            }
        }

        const precoUnitario = Number(precoRes.rows[0].preco_por_peng);
        const quantidadeBills = Number((valorNum / precoUnitario).toFixed(4));
        const estadoFinal = estado || 'pendente';

        const pagamento = await runFinTx(async () => {
            const saldoRow = await obterOuCriarSaldoLock(usuario_id, 0);
            const pagRes = await db.query(
                `insert into usuarios_pagamentos
                 (usuario_saldo_id, metodo_id, quantidade_peng, preco_unitario, pais_id, moeda, total_valor, referencia, estado, confirmado_por, criado_em, confirmado_em)
                 values ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, now(), case when $9 = 'confirmado' then now() else null end) returning *`,
                [saldoRow.id, metodo_id || null, quantidadeBills, precoUnitario, pais_id, moeda, valorNum, referencia || null, estadoFinal, estadoFinal === 'confirmado' ? req.session.userId : null]
            );
            const pag = pagRes.rows[0];

            if (estadoFinal === 'confirmado') {
                const anterior = Number(saldoRow.saldo_atual);
                const posterior = anterior + quantidadeBills;
                await db.query('update saldo set saldo_atual=$1, atualizado_em=now() where id=$2', [posterior, saldoRow.id]);

                const spRes = await db.query(
                    `insert into saldo_pagamentos (usuario_saldo_id, usuario_pagamento_id, quantidade_peng, tipo, descricao, criado_por, criado_em)
                     values ($1, $2, $3, 'compra', $4, $5, now()) returning id`,
                    [saldoRow.id, pag.id, quantidadeBills, `Compra de ${quantidadeBills} Bills (${referencia || 'sem ref'})`, req.session.userId]
                );

                await db.query(
                    `insert into saldo_registos
                     (usuario_saldo_id, saldo_pagamento_id, tipo, direcao, quantidade_peng, saldo_anterior, saldo_posterior, referencia_tipo, referencia_id, descricao, criado_por, criado_em)
                     values ($1, $2, 'compra_bills', 'entrada', $3, $4, $5, 'pagamento', $6, $7, $8, now())`,
                    [saldoRow.id, spRes.rows[0].id, quantidadeBills, anterior, posterior, pag.id, `Pagamento confirmado (${moeda} ${valorNum})`, req.session.userId]
                );

                if (cfg.notif_pagamento_confirmado) {
                    await notificarPagamentoConfirmado(usuario_id, quantidadeBills, moeda, valorNum, pag.id);
                }
            }

            await registarLogFinancas(req.session.userId, 'registar_pagamento', 'usuarios_pagamentos', pag.id, {
                config_id: cfg.config_id, usuario_id, estado: estadoFinal, valor: valorNum, moeda
            });

            return pag;
        });

        return res.status(201).json({ success: true, message: 'Pagamento registado com sucesso!', dados: pagamento });
    } catch (e) {
        return res.status(500).json({ success: false, message: 'Erro Blingua: ' + e.message });
    }
});

// ==========================================
// OWNER — 5. ATUALIZAR PREÇO DO BILL POR PAÍS
// ==========================================
router.put('/financas/precos', AuthMiddleWare, async (req, res) => {
    if (req.session.userCargo !== 'owner') return res.status(401).json({ success: false, message: 'Acesso Negado' });
    try {
        const { pais_id, preco_por_bill } = req.body;
        const precoNum = Number(preco_por_bill);
        if (!pais_id || !precoNum || precoNum <= 0) return res.status(400).json({ success: false, message: 'Informações incompleto ou inválidas!' });

        const cfg = await getConfigFinancas();
        const voltar = await runFinTx(async () => {
            const r = await db.query(
                `update saldo_precos set preco_por_peng = $1, atualizado_em = now()
                 where pais_id = $2 and ativo = true returning *`,
                [precoNum, pais_id]
            );
            if (!r.rows[0]) return null;
            await registarLogFinancas(req.session.userId, 'atualizar_preco_bill', 'saldo_precos', r.rows[0].id, {
                config_id: cfg.config_id, pais_id, preco_por_bill: precoNum
            });
            return r.rows[0];
        });

        if (!voltar) return res.status(404).json({ success: false, message: 'Preço ativo não encontrado para este país' });
        return res.status(200).json({ success: true, message: 'Preço do Bill atualizado!', dados: voltar });
    } catch (e) {
        return res.status(500).json({ success: false, message: 'Erro Blingua: ' + e.message });
    }
});

// ==========================================
// OWNER — 6. ATUALIZAR CUSTO DO MÓDULO EM BILLS
// ==========================================
router.put('/financas/modulos-custo', AuthMiddleWare, async (req, res) => {
    if (req.session.userCargo !== 'owner') return res.status(401).json({ success: false, message: 'Acesso Negado' });
    try {
        const { modulo_id, custo } = req.body;
        const custoNum = Number(custo);
        if (!modulo_id || custo === undefined || isNaN(custoNum) || custoNum < 0) {
            return res.status(400).json({ success: false, message: 'Informações incompleto ou inválidas!' });
        }

        const cfg = await getConfigFinancas();
        const voltar = await runFinTx(async () => {
            const r = await db.query(
                'update modulos set custo = $1, atualizado_em = now() where id = $2 returning id, titulo, custo',
                [custoNum, modulo_id]
            );
            if (!r.rows[0]) return null;
            await registarLogFinancas(req.session.userId, 'atualizar_custo_modulo', 'modulos', r.rows[0].id, {
                config_id: cfg.config_id, custo: custoNum
            });
            return r.rows[0];
        });

        if (!voltar) return res.status(404).json({ success: false, message: 'Módulo não encontrado' });
        return res.status(200).json({ success: true, message: 'Custo do módulo atualizado!', dados: voltar });
    } catch (e) {
        return res.status(500).json({ success: false, message: 'Erro Blingua: ' + e.message });
    }
});

// ==========================================
// OWNER — 7. RESUMO, PAÍSES, MOEDAS & PLATAFORMAS
// ==========================================
router.get('/config/resumo', AuthMiddleWare, async (req, res) => {
    if (req.session.userCargo !== 'owner') return res.status(401).json({ success: false, message: 'Acesso Negado' });
    try {
        const resumo = await db.query(`
            select
                (select count(*)::int from b_paises where ativo = true) as paises_ativos,
                (select count(*)::int from saldo_precos where ativo = true) as moedas_ativas,
                (select count(*)::int from saldo_paga_metodos where ativo = true) as meios_pagamento
        `);
        return res.status(200).json({ success: true, message: 'Resumo carregado', dados: resumo.rows[0] });
    } catch (e) {
        return res.status(500).json({ success: false, message: 'Erro Blingua: ' + e.message });
    }
});

router.post('/config/paises', AuthMiddleWare, async (req, res) => {
    if (req.session.userCargo !== 'owner') return res.status(401).json({ success: false, message: 'Acesso Negado' });
    try {
        const { nome, indicativo, moeda, simbolo, ativo } = req.body;
        if (!nome || !indicativo) return res.status(400).json({ success: false, message: 'Informações incompleto!' });

        const cfg = await getConfigFinancas();
        const r = await db.query(
            `insert into b_paises (nome, indicativo, moeda, simbolo, ativo, criado_em)
             values ($1, $2, $3, $4, $5, now()) returning *`,
            [nome, indicativo, moeda || null, simbolo || null, ativo !== undefined ? ativo : true]
        );
        await registarLogFinancas(req.session.userId, 'criar_pais', 'b_paises', r.rows[0].id, { config_id: cfg.config_id, nome, indicativo });
        return res.status(201).json({ success: true, message: 'País adicionado com sucesso!', dados: r.rows[0] });
    } catch (e) {
        return res.status(500).json({ success: false, message: 'Erro Blingua: ' + e.message });
    }
});

router.put('/config/paises', AuthMiddleWare, async (req, res) => {
    if (req.session.userCargo !== 'owner') return res.status(401).json({ success: false, message: 'Acesso Negado' });
    try {
        const { id, nome, indicativo, moeda, simbolo, ativo } = req.body;
        if (!id) return res.status(400).json({ success: false, message: 'ID do país em falta!' });

        const cfg = await getConfigFinancas();
        const r = await db.query(
            `update b_paises
             set nome = coalesce($1, nome), indicativo = coalesce($2, indicativo),
                 moeda = coalesce($3, moeda), simbolo = coalesce($4, simbolo), ativo = coalesce($5, ativo)
             where id = $6 returning *`,
            [nome, indicativo, moeda, simbolo, ativo, id]
        );
        if (!r.rows[0]) return res.status(404).json({ success: false, message: 'País não encontrado' });
        await registarLogFinancas(req.session.userId, 'atualizar_pais', 'b_paises', id, { config_id: cfg.config_id, ativo });
        return res.status(200).json({ success: true, message: 'País atualizado com sucesso!', dados: r.rows[0] });
    } catch (e) {
        return res.status(500).json({ success: false, message: 'Erro Blingua: ' + e.message });
    }
});

router.get('/config/moedas', AuthMiddleWare, async (req, res) => {
    if (req.session.userCargo !== 'owner') return res.status(401).json({ success: false, message: 'Acesso Negado' });
    try {
        const resultado = await db.query(`
            select sp.id, sp.pais_id, sp.preco_por_peng as moeda_por_bill, sp.ativo, sp.atualizado_em,
                   p.nome as pais_nome, p.indicativo, p.moeda, p.simbolo
            from saldo_precos sp join b_paises p on p.id = sp.pais_id
            where sp.ativo = true order by p.nome asc
        `);
        return res.status(200).json({ success: true, message: 'Moedas carregadas', dados: resultado.rows });
    } catch (e) {
        return res.status(500).json({ success: false, message: 'Erro Blingua: ' + e.message });
    }
});

router.post('/config/moedas', AuthMiddleWare, async (req, res) => {
    if (req.session.userCargo !== 'owner') return res.status(401).json({ success: false, message: 'Acesso Negado' });
    try {
        const { pais_id, codigo_moeda, nome_moeda, simbolo, moeda_por_bill } = req.body;
        const valorBill = Number(moeda_por_bill);
        if (!pais_id || !valorBill || valorBill <= 0) return res.status(400).json({ success: false, message: 'Informações incompleto ou inválidas!' });

        const cfg = await getConfigFinancas();
        const voltar = await runFinTx(async () => {
            const moedaFinal = codigo_moeda || nome_moeda || null;
            if (moedaFinal || simbolo) {
                await db.query('update b_paises set moeda = coalesce($1, moeda), simbolo = coalesce($2, simbolo) where id = $3', [moedaFinal, simbolo || null, pais_id]);
            }
            await db.query('update saldo_precos set ativo = false, atualizado_em = now() where pais_id = $1 and ativo = true', [pais_id]);
            const r = await db.query('insert into saldo_precos (pais_id, preco_por_peng, ativo, atualizado_em) values ($1, $2, true, now()) returning *', [pais_id, valorBill]);
            await registarLogFinancas(req.session.userId, 'config_moeda_bill', 'saldo_precos', r.rows[0].id, {
                config_id: cfg.config_id, pais_id, valorBill, moeda: moedaFinal, simbolo: simbolo || null
            });
            return r.rows[0];
        });

        return res.status(201).json({ success: true, message: 'Moeda e valor do Bill configurados!', dados: voltar });
    } catch (e) {
        return res.status(500).json({ success: false, message: 'Erro Blingua: ' + e.message });
    }
});

router.get('/config/plataformas', AuthMiddleWare, async (req, res) => {
    if (req.session.userCargo !== 'owner') return res.status(401).json({ success: false, message: 'Acesso Negado' });
    try {
        const { pais_id } = req.query;
        const resultado = pais_id
            ? await db.query('select * from saldo_paga_metodos where pais_id=$1 order by criado_em desc', [pais_id])
            : await db.query('select * from saldo_paga_metodos order by criado_em desc');
        return res.status(200).json({ success: true, message: 'Plataformas carregadas', dados: resultado.rows });
    } catch (e) {
        return res.status(500).json({ success: false, message: 'Erro Blingua: ' + e.message });
    }
});

router.post('/config/plataformas', AuthMiddleWare, async (req, res) => {
    if (req.session.userCargo !== 'owner') return res.status(401).json({ success: false, message: 'Acesso Negado' });
    try {
        const { pais_id, tipo, banco, titular, conta, numero, instrucoes, responsavel_id, taxa_percentual, taxa_fixa, ativo } = req.body;
        if (!pais_id || !tipo || !titular) return res.status(400).json({ success: false, message: 'Informações incompleto!' });

        const cfg = await getConfigFinancas();
        const r = await db.query(
            `insert into saldo_paga_metodos
             (pais_id, tipo, banco, titular, conta, numero, instrucoes, responsavel_id, taxa_percentual, taxa_fixa, ativo, criado_em)
             values ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, now()) returning *`,
            [pais_id, tipo, banco || null, titular, conta || null, numero || null, instrucoes || null, responsavel_id || req.session.userId, taxa_percentual !== undefined ? Number(taxa_percentual) : 0, taxa_fixa !== undefined ? Number(taxa_fixa) : 0, ativo !== undefined ? ativo : true]
        );
        await registarLogFinancas(req.session.userId, 'criar_plataforma_pagamento', 'saldo_paga_metodos', r.rows[0].id, {
            config_id: cfg.config_id, pais_id, tipo, banco: banco || null
        });
        return res.status(201).json({ success: true, message: 'Plataforma adicionada com sucesso!', dados: r.rows[0] });
    } catch (e) {
        return res.status(500).json({ success: false, message: 'Erro Blingua: ' + e.message });
    }
});

// ==========================================
// USUÁRIO — 1. RESUMO DE SALDO + PREÇOS POR PAÍS (em Bill)
// ==========================================
router.get('/pagamentos/resumo', AuthMiddleWare, async (req, res) => {
    try {
        const userId = req.session.userId;
        const [saldoRes, statsRes, precosRes, cfg] = await Promise.all([
            db.query('select id, saldo_atual from saldo where usuario_id=$1 limit 1', [userId]),
            db.query(
                `select
                    coalesce(sum(case when sr.tipo = 'saldo_inicial' then sr.quantidade_peng else 0 end), 0)::numeric as inicial,
                    coalesce(sum(case when sr.direcao = 'entrada' and sr.tipo <> 'saldo_inicial' then sr.quantidade_peng else 0 end), 0)::numeric as recebidos,
                    coalesce(sum(case when sr.direcao = 'saida' then sr.quantidade_peng else 0 end), 0)::numeric as usados
                 from saldo_registos sr
                 join saldo s on s.id = sr.usuario_saldo_id
                 where s.usuario_id = $1`,
                [userId]
            ),
            db.query(`
                select sp.id, sp.pais_id, sp.preco_por_peng as preco_por_bill,
                       p.nome as pais_nome, p.indicativo, p.moeda, p.simbolo
                from saldo_precos sp join b_paises p on p.id = sp.pais_id
                where sp.ativo = true and p.ativo = true order by p.nome asc
            `),
            getConfigFinancas()
        ]);

        const saldoAtual = saldoRes.rows[0] ? Number(saldoRes.rows[0].saldo_atual) : 0;
        const stats = statsRes.rows[0] || { inicial: 0, recebidos: 0, usados: 0 };

        return res.status(200).json({
            success: true,
            message: 'Resumo de Bills carregado',
            dados: {
                moeda_sistema: 'Bill',
                saldo_atual: saldoAtual,
                inicial: Number(stats.inicial) || Number(cfg.saldo_inicial_bills) || 0,
                recebidos: Number(stats.recebidos),
                usados: Number(stats.usados),
                exigir_referencia_pagamento: cfg.exigir_referencia_pagamento,
                precos: precosRes.rows
            }
        });
    } catch (e) {
        return res.status(500).json({ success: false, message: 'Erro Blingua: ' + e.message });
    }
});

// ==========================================
// USUÁRIO — 2. MÉTODOS DE PAGAMENTO POR PAÍS (?pais_id=)
// ==========================================
router.get('/pagamentos/metodos', AuthMiddleWare, async (req, res) => {
    try {
        const { pais_id } = req.query;
        const params = [];
        let query = `
            select spm.id, spm.pais_id, spm.tipo, spm.banco, spm.titular, spm.conta, spm.numero,
                   spm.instrucoes, spm.taxa_percentual, spm.taxa_fixa,
                   u.nome as responsavel_nome
            from saldo_paga_metodos spm
            left join usuarios u on u.id = spm.responsavel_id
            where spm.ativo = true
        `;
        if (pais_id) {
            params.push(pais_id);
            query += ' and spm.pais_id = $1';
        }
        query += ' order by spm.tipo asc';

        const r = await db.query(query, params);
        return res.status(200).json({ success: true, message: 'Métodos de pagamento carregados', dados: r.rows });
    } catch (e) {
        return res.status(500).json({ success: false, message: 'Erro Blingua: ' + e.message });
    }
});

// ==========================================
// USUÁRIO — 3. HISTÓRICO DE PEDIDOS & MOVIMENTOS
// ==========================================
router.get('/pagamentos/historico', AuthMiddleWare, async (req, res) => {
    try {
        const userId = req.session.userId;
        const [pedidos, movimentos] = await Promise.all([
            db.query(
                `select up.id, up.quantidade_peng as quantidade_bills, up.preco_unitario as preco_por_bill,
                        up.pais_id, p.nome as pais_nome, up.moeda, up.total_valor, up.referencia,
                        up.estado, up.criado_em, up.confirmado_em, spm.tipo as metodo_nome
                 from usuarios_pagamentos up
                 join saldo s on s.id = up.usuario_saldo_id
                 left join b_paises p on p.id = up.pais_id
                 left join saldo_paga_metodos spm on spm.id = up.metodo_id
                 where s.usuario_id = $1
                 order by up.criado_em desc`,
                [userId]
            ),
            db.query(
                `select sr.id, sr.tipo, sr.direcao, sr.quantidade_peng as bills,
                        sr.saldo_anterior, sr.saldo_posterior, sr.descricao, sr.criado_em
                 from saldo_registos sr
                 join saldo s on s.id = sr.usuario_saldo_id
                 where s.usuario_id = $1
                 order by sr.criado_em desc`,
                [userId]
            )
        ]);

        return res.status(200).json({
            success: true,
            message: 'Histórico carregado',
            dados: { pedidos: pedidos.rows, movimentos: movimentos.rows }
        });
    } catch (e) {
        return res.status(500).json({ success: false, message: 'Erro Blingua: ' + e.message });
    }
});

// ==========================================
// USUÁRIO — 4. SOLICITAR COMPRA DE BILLS (fica pendente)
// body: { pais_id, quantidade_bills, metodo_id, referencia, observacao }
// ==========================================
router.post('/pagamentos/solicitar', AuthMiddleWare, async (req, res) => {
    try {
        const { pais_id, quantidade_bills, metodo_id, referencia, observacao } = req.body;
        const qtdBills = Number(quantidade_bills);
        if (!pais_id || !qtdBills || qtdBills <= 0) {
            return res.status(400).json({ success: false, message: 'Informações incompleto!' });
        }

        const cfg = await getConfigFinancas();
        const refLimpa = String(referencia || '').trim();
        if (cfg.exigir_referencia_pagamento && !refLimpa) {
            return res.status(400).json({ success: false, message: 'A referência / comprovativo é obrigatória!' });
        }

        const precoRes = await db.query(
            `select sp.preco_por_peng, p.moeda
             from saldo_precos sp join b_paises p on p.id = sp.pais_id
             where sp.pais_id = $1 and sp.ativo = true limit 1`,
            [pais_id]
        );
        if (!precoRes.rows[0]) {
            return res.status(400).json({ success: false, message: 'Preço de Bill não configurado para este país!' });
        }

        if (metodo_id) {
            const mRes = await db.query('select id from saldo_paga_metodos where id=$1 and pais_id=$2 and ativo=true', [metodo_id, pais_id]);
            if (!mRes.rows[0]) {
                return res.status(400).json({ success: false, message: 'Método de pagamento inválido para este país!' });
            }
        }

        const precoUnitario = Number(precoRes.rows[0].preco_por_peng);
        const moeda = precoRes.rows[0].moeda || 'USD';
        const totalValor = Number((qtdBills * precoUnitario).toFixed(2));

        const pedido = await runFinTx(async () => {
            const saldoRow = await obterOuCriarSaldoLock(req.session.userId, 0);
            const pagRes = await db.query(
                `insert into usuarios_pagamentos
                 (usuario_saldo_id, metodo_id, quantidade_peng, preco_unitario, pais_id, moeda, total_valor, referencia, estado, criado_em)
                 values ($1, $2, $3, $4, $5, $6, $7, $8, 'pendente', now()) returning *`,
                [saldoRow.id, metodo_id || null, qtdBills, precoUnitario, pais_id, moeda, totalValor, refLimpa || observacao || null]
            );
            return pagRes.rows[0];
        });

        return res.status(201).json({
            success: true,
            message: `Pedido de ${qtdBills} Bills registado para validação.`,
            dados: pedido
        });
    } catch (e) {
        return res.status(500).json({ success: false, message: 'Erro Blingua: ' + e.message });
    }
});

module.exports = router;