'use client';

import React, { useCallback, useEffect, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import {
  BiCoin,
  BiHistory,
  BiCheckCircle,
  BiTrendingDown,
  BiTrendingUp,
  BiMoney,
  BiX,
  BiCart,
  BiMessageSquareDetail,
} from 'react-icons/bi';

const API_URL = process.env.NEXT_PUBLIC_API_URL;
const ROTA_PAGAR = '/dashboard/user/pagamentos/pagar';

const ACOES_USO = [
  { id: 'a1', titulo: 'Revisão de Projeto', custo: 25, desc: 'Análise do seu código ou trabalho' },
  { id: 'a2', titulo: 'Tira-Dúvidas com Mentor', custo: 40, desc: 'Ajuda direta no módulo atual' },
  { id: 'a3', titulo: 'Relatório de Progresso', custo: 15, desc: 'Resumo do seu avanço' },
];

export default function UserCreditosPage() {
  const router = useRouter();
  const [saldo, setSaldo] = useState(0);
  const [moedas, setMoedas] = useState([]);
  const [moedaSel, setMoedaSel] = useState('');
  const [qtdPeng, setQtdPeng] = useState('1');
  const [comparadorAberto, setComparadorAberto] = useState(false);
  const [aviso, setAviso] = useState('');
  const [erro, setErro] = useState(API_URL ? '' : 'API financeira não configurada.');
  const [movimentos, setMovimentos] = useState([]);
  const [acaoEmUso, setAcaoEmUso] = useState('');

  const carregarDados = useCallback(async () => {
    if (!API_URL) return;
    try {
      const [resFinancas, resOpcoes] = await Promise.all([
        fetch(`${API_URL}/usuarios/me/financas`, { credentials: 'include' }),
        fetch(`${API_URL}/usuarios/pagamentos/opcoes`, { credentials: 'include' }),
      ]);
      if (resFinancas.status === 401 || resOpcoes.status === 401) {
        router.replace('/auth/login');
        return;
      }
      const [financas, opcoes] = await Promise.all([resFinancas.json(), resOpcoes.json()]);
      if (!resFinancas.ok || financas.success === false) throw new Error(financas.message || 'Não foi possível carregar o saldo.');
      if (!resOpcoes.ok || opcoes.success === false) throw new Error(opcoes.message || 'Não foi possível carregar as cotações.');
      setSaldo(Number(financas.data?.saldo_peng || 0));
      setMovimentos(financas.data?.movimentos || []);
      const listaMoedas = (opcoes.data?.paises || []).flatMap((pais) =>
        pais.moedas.map((moeda) => ({
          pais: pais.nome,
          codigo: moeda.codigo,
          valorPorPeng: Number(moeda.valor_por_peng),
        }))
      );
      setMoedas(listaMoedas);
      setMoedaSel((atual) => listaMoedas.some((moeda) => moeda.codigo === atual) ? atual : (listaMoedas[0]?.codigo || ''));
      setErro('');
    } catch (e) {
      setErro(e.message);
    }
  }, [router]);

  useEffect(() => {
    void Promise.resolve().then(carregarDados);
  }, [carregarDados]);

  const moedaObj = moedas.find((m) => m.codigo === moedaSel) || moedas[0];
  const totalConvertido = Math.max(0, Number(qtdPeng) || 0) * Number(moedaObj?.valorPorPeng || 0);

  const notificar = (msg, isErro = false) => {
    setAviso(isErro ? '' : msg);
    setErro(isErro ? msg : '');
    if (!isErro) setTimeout(() => setAviso(''), 3000);
  };

  const usarPeng = async (acao) => {
    if (saldo < acao.custo) return notificar('Saldo insuficiente em Peng.', true);
    setAcaoEmUso(acao.id);
    try {
      const resposta = await fetch(`${API_URL}/usuarios/me/usar-peng`, {
        method: 'POST',
        credentials: 'include',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ valor_peng: acao.custo, descricao: acao.titulo }),
      });
      const resultado = await resposta.json();
      if (!resposta.ok || resultado.success === false) throw new Error(resultado.message || 'Não foi possível utilizar o saldo.');
      await carregarDados();
      notificar(`-${acao.custo} Peng usados em "${acao.titulo}".`);
    } catch (e) {
      notificar(e.message, true);
    } finally {
      setAcaoEmUso('');
    }
  };

  const totalInicial = movimentos
    .filter((movimento) => movimento.tipo === 'saldo_inicial')
    .reduce((acc, movimento) => acc + Number(movimento.valor_peng || 0), 0);
  const totalRecebido = movimentos
    .filter((movimento) => movimento.estado === 'pago' && movimento.acao_usuario === 'credito' && movimento.tipo !== 'saldo_inicial')
    .reduce((acc, movimento) => acc + Number(movimento.valor_peng || 0), 0);
  const totalUsado = movimentos
    .filter((movimento) => movimento.estado === 'pago' && movimento.acao_usuario === 'debito')
    .reduce((acc, movimento) => acc + Number(movimento.valor_peng || 0), 0);

  return (
    <div className="u-view">
      <header className="u-head">
        <div>
          <h1>Pagamentos & Peng</h1>
          <p className="u-sub">Saldo, preços por país, compra de Peng e histórico.</p>
        </div>

        <div className="u-head-actions">
          <button
            type="button"
            className={`u-chip ${comparadorAberto ? 'is-active' : ''}`}
            onClick={() => setComparadorAberto((v) => !v)}
          >
            <BiMoney />
            <span>Preços por país & Peng</span>
          </button>

          <Link href={ROTA_PAGAR} className="u-btn-primary">
            <BiCart />
            <span>Comprar agora</span>
          </Link>
        </div>

        {(aviso || erro) && (
          <div className={`u-toast ${erro ? 'u-toast--err' : ''}`}>
            {!erro && <BiCheckCircle />}
            <span>{erro || aviso}</span>
          </div>
        )}
      </header>

      {comparadorAberto && (
        <section className="u-card">
          <div className="u-card-head">
            <div>
              <h2><BiMoney /> Preços em comparismo por país & Peng</h2>
              <p>Compare quanto custa 1 Peng em cada país e simule a compra</p>
            </div>
            <button
              type="button"
              className="u-icon-btn"
              aria-label="Fechar preços por país"
              onClick={() => setComparadorAberto(false)}
            >
              <BiX />
            </button>
          </div>

          <div className="u-grid-2">
            <label className="u-field">
              <span>País / Moeda</span>
              <select
                className="u-input"
                value={moedaSel}
                onChange={(e) => setMoedaSel(e.target.value)}
              >
                {moedas.map((m) => (
                  <option key={`${m.pais}-${m.codigo}`} value={m.codigo}>
                    {m.pais} ({m.codigo})
                  </option>
                ))}
              </select>
            </label>

            <label className="u-field">
              <span>Quantidade de Peng</span>
              <input
                type="number"
                min="0"
                step="any"
                className="u-input"
                value={qtdPeng}
                onChange={(e) => setQtdPeng(e.target.value)}
              />
            </label>
          </div>

          <div className="u-row">
            <span>
              {moedaObj?.pais || 'País'}: <strong>
                {moedaObj ? `1 Peng = ${moedaObj.valorPorPeng.toLocaleString('pt-PT')} ${moedaObj.codigo}` : 'Sem cotações disponíveis'}
              </strong>
            </span>
            <strong className="u-pos">
              Total: {totalConvertido.toLocaleString('pt-PT')} {moedaObj?.codigo || ''}
            </strong>
          </div>

          <div className="u-stack">
            {moedas.map((m) => (
              <button
                key={`${m.pais}-${m.codigo}`}
                type="button"
                className={`u-row u-chip ${m.codigo === moedaObj?.codigo ? 'is-active' : ''}`}
                onClick={() => setMoedaSel(m.codigo)}
              >
                <span>{m.pais} ({m.codigo})</span>
                <strong>1 Peng = {m.valorPorPeng.toLocaleString('pt-PT')} {m.codigo}</strong>
              </button>
            ))}
          </div>
        </section>
      )}

      <section className="u-grid-3">
        <article className="u-card">
          <div className="u-card-head">
            <div>
              <h2><BiCoin /> Análise de saldo</h2>
              <p>Resumo do seu saldo em Peng</p>
            </div>
          </div>

          <div className="u-saldo-display">
            <BiCoin />
            <strong>{saldo}</strong>
            <small className="u-sub">Peng</small>
          </div>

          <div className="u-grid-3">
            <div className="u-box u-mini-item">
              <span className="u-sub">Inicial</span>
              <strong>{totalInicial.toLocaleString('pt-PT')}</strong>
            </div>
            <div className="u-box u-mini-item">
              <span className="u-sub">Recebidos</span>
              <strong className="u-pos">+{totalRecebido.toLocaleString('pt-PT')}</strong>
            </div>
            <div className="u-box u-mini-item">
              <span className="u-sub">Usados</span>
              <strong className="u-neg">-{totalUsado.toLocaleString('pt-PT')}</strong>
            </div>
          </div>
        </article>

        <article className="u-card">
          <div className="u-card-head">
            <div>
              <h2><BiCart /> Comprar agora</h2>
              <p>Escolha o país e defina quanto quer comprar</p>
            </div>
          </div>

          <div className="u-box u-comprar-box">
            <p>
              Abra a página de pagamento para selecionar o país e definir a quantidade de Peng.
            </p>
            <Link href={ROTA_PAGAR} className="u-btn-primary u-btn-full">
              <BiCart />
              <span>Ir para comprar agora</span>
            </Link>
          </div>
        </article>

        <article className="u-card">
          <div className="u-card-head">
            <div>
              <h2><BiHistory /> Histórico de pagar</h2>
              <p>Movimentações e pagamentos</p>
            </div>
          </div>

          <div className="u-stack">
            {movimentos.map((m) => (
              <div key={m.id} className="u-row">
                <div className="u-row-left">
                  {m.acao_usuario === 'debito' ? (
                    <BiTrendingDown className="u-neg" />
                  ) : (
                    <BiTrendingUp className="u-pos" />
                  )}
                  <div>
                    <strong className="u-row-title">{m.titulo}</strong>
                    <small>
                      {m.descricao}
                      {m.pais ? ` · ${m.pais}${m.moeda ? ` (${m.moeda})` : ''}` : ''}
                      {m.referencia ? ` · Ref: ${m.referencia}` : ''}
                      {' · '}{new Date(m.criado_em).toLocaleString('pt-PT')}
                      {m.estado === 'pendente' ? ' · Pendente' : ''}
                    </small>
                  </div>
                </div>
                <strong className={`u-row-val ${m.acao_usuario === 'debito' ? 'u-neg' : 'u-pos'}`}>
                  {m.acao_usuario === 'debito' ? '-' : '+'}{Number(m.valor_peng || 0).toLocaleString('pt-PT')} Peng
                </strong>
              </div>
            ))}
          </div>
        </article>
      </section>

      <section className="u-card">
        <div className="u-card-head">
          <div>
            <h2>Usar Peng</h2>
            <p>Utilize seus Peng em ações rápidas</p>
          </div>
        </div>

        <div className="u-stack">
          {ACOES_USO.map((acao) => (
            <div key={acao.id} className="u-row">
              <div>
                <strong className="u-row-title">{acao.titulo}</strong>
                <small>{acao.desc}</small>
              </div>
              <button
                type="button"
                className="u-btn-primary"
                onClick={() => usarPeng(acao)}
                disabled={acaoEmUso === acao.id || !API_URL}
              >
                {acaoEmUso === acao.id ? 'A processar...' : `-${acao.custo} Peng`}
              </button>
            </div>
          ))}
        </div>
      </section>

      <Link href="/dashboard/user/chat" className="u-falar-conosco" aria-label="Falar Conosco">
        <BiMessageSquareDetail />
        <span>Falar Conosco</span>
      </Link>
    </div>
  );
}