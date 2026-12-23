'use client';

import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import {
  BiArrowBack,
  BiCart,
  BiCheckCircle,
  BiCoin,
  BiMoney,
  BiSend,
  BiMessageSquareDetail,
} from 'react-icons/bi';

const ROTA_PAGAMENTOS = '/dashboard/user/pagamentos';
const ROTA_CHAT = '/dashboard/user/chat';
const API_URL = process.env.NEXT_PUBLIC_API_URL;

const PACOTES_PENG = [10, 25, 50, 100, 250];

export default function PagarPengPage() {
  const router = useRouter();
  const [paises, setPaises] = useState([]);
  const [paisSel, setPaisSel] = useState('');
  const [moedaSel, setMoedaSel] = useState('');
  const [plataformaSel, setPlataformaSel] = useState('');
  const [qtdPeng, setQtdPeng] = useState('25');
  const [referencia, setReferencia] = useState('');
  const [observacao, setObservacao] = useState('');
  const [enviando, setEnviando] = useState(false);
  const [carregando, setCarregando] = useState(Boolean(API_URL));
  const [exigirReferencia, setExigirReferencia] = useState(false);
  const [aviso, setAviso] = useState('');
  const [erro, setErro] = useState(API_URL ? '' : 'API financeira não configurada.');
  const [pedidosRecentes, setPedidosRecentes] = useState([]);

  useEffect(() => {
    if (!API_URL) return;
    async function carregarDados() {
      try {
        const [resOpcoes, resFinancas] = await Promise.all([
          fetch(`${API_URL}/usuarios/pagamentos/opcoes`, { credentials: 'include' }),
          fetch(`${API_URL}/usuarios/me/financas`, { credentials: 'include' }),
        ]);
        if (resOpcoes.status === 401 || resFinancas.status === 401) {
          router.replace('/auth/login');
          return;
        }
        const [opcoes, financas] = await Promise.all([resOpcoes.json(), resFinancas.json()]);
        if (!resOpcoes.ok || opcoes.success === false) throw new Error(opcoes.message || 'Não foi possível carregar os métodos de pagamento.');
        if (!resFinancas.ok || financas.success === false) throw new Error(financas.message || 'Não foi possível carregar os pedidos.');
        const listaPaises = opcoes.data?.paises || [];
        setPaises(listaPaises);
        setExigirReferencia(Boolean(opcoes.data?.exigir_referencia));
        const primeiroPais = listaPaises[0];
        setPaisSel(primeiroPais?.id || '');
        setMoedaSel(primeiroPais?.moedas?.[0]?.id || '');
        setPlataformaSel(primeiroPais?.moedas?.[0]?.plataformas?.[0]?.id || '');
        setPedidosRecentes((financas.data?.movimentos || [])
          .filter((item) => item.tipo === 'pagamento_usuario' && item.acao_usuario === 'credito')
          .slice(0, 5));
      } catch (e) {
        setErro(e.message);
      } finally {
        setCarregando(false);
      }
    }
    carregarDados();
  }, [router]);

  const paisObj = paises.find((p) => p.id === paisSel) || null;
  const moedaObj = paisObj?.moedas?.find((m) => m.id === moedaSel) || null;
  const plataforma = moedaObj?.plataformas?.find((item) => item.id === plataformaSel) || null;
  const pengNum = Math.max(0, Number(qtdPeng) || 0);
  const valorLocalTotal = pengNum * Number(moedaObj?.valor_por_peng || 0);

  const notificar = (msg, isErro = false) => {
    setAviso(isErro ? '' : msg);
    setErro(isErro ? msg : '');
    if (!isErro) setTimeout(() => setAviso(''), 3500);
  };

  async function handleConfirmarCompra(e) {
    e.preventDefault();
    if (pengNum <= 0 || !paisObj || !moedaObj || !plataforma) {
      notificar('Escolha um país, moeda, método e quantidade válida.', true);
      return;
    }
    setEnviando(true);
    try {
      const resposta = await fetch(`${API_URL}/usuarios/pagamentos`, {
        method: 'POST',
        credentials: 'include',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          pais_id: paisObj.id,
          moeda_id: moedaObj.id,
          plataforma_id: plataforma.id,
          quantidade_peng: pengNum,
          referencia: referencia.trim(),
          descricao: observacao.trim(),
        }),
      });
      const resultado = await resposta.json();
      if (!resposta.ok || resultado.success === false) {
        throw new Error(resultado.message || 'Não foi possível registar o pagamento.');
      }
      const novoPedido = {
        id: resultado.data.id,
        pais: paisObj.nome,
        codigo: moedaObj.codigo,
        peng: pengNum,
        totalLocal: resultado.data.valor_moeda,
        metodo: plataforma.nome,
        referencia: referencia.trim() || '—',
        hora: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
        estado: 'Pendente',
      };
      setPedidosRecentes((prev) => [novoPedido, ...prev].slice(0, 5));
      setReferencia('');
      setObservacao('');
      notificar(`Pedido de ${pengNum} Peng registado para validação.`);
    } catch (e) {
      notificar(e.message, true);
    } finally {
      setEnviando(false);
    }
  }

  return (
    <div className="u-view">
      <header className="u-head">
        <div>
          <h1>Comprar Peng</h1>
          <p className="u-sub">Selecione o país, defina quanto quer comprar e conclua o pagamento.</p>
        </div>

        <div className="u-head-actions">
          <Link href={ROTA_PAGAMENTOS} className="u-chip">
            <BiArrowBack />
            <span>Voltar a pagamentos</span>
          </Link>
        </div>

        {(aviso || erro) && (
          <div className={`u-toast ${erro ? 'u-toast--err' : ''}`}>
            {!erro && <BiCheckCircle />}
            <span>{erro || aviso}</span>
          </div>
        )}
      </header>

      <section className="u-grid-2">
        <form onSubmit={handleConfirmarCompra} className="u-card">
          <div className="u-card-head">
            <div>
              <h2><BiCart /> Definir compra</h2>
              <p>Escolha o país, a quantidade de Peng e o método</p>
            </div>
          </div>

          {carregando ? (
            <div className="u-box"><p>A carregar os meios de pagamento...</p></div>
          ) : paises.length === 0 ? (
            <div className="u-box"><p>Não existem meios de pagamento ativos para o seu país. Contacte o suporte.</p></div>
          ) : (
          <>
          <div className="u-grid-2">
            <label className="u-field">
              <span>País</span>
              <select
                className="u-input"
                value={paisSel}
                onChange={(e) => {
                  const novoPais = paises.find((item) => item.id === e.target.value);
                  setPaisSel(e.target.value);
                  setMoedaSel(novoPais?.moedas?.[0]?.id || '');
                  setPlataformaSel(novoPais?.moedas?.[0]?.plataformas?.[0]?.id || '');
                }}
              >
                {paises.map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.nome}
                  </option>
                ))}
              </select>
            </label>

            <label className="u-field">
              <span>Moeda</span>
              <select
                className="u-input"
                value={moedaSel}
                onChange={(e) => {
                  const novaMoeda = paisObj?.moedas?.find((item) => item.id === e.target.value);
                  setMoedaSel(e.target.value);
                  setPlataformaSel(novaMoeda?.plataformas?.[0]?.id || '');
                }}
              >
                {(paisObj?.moedas || []).map((moeda) => (
                  <option key={moeda.id} value={moeda.id}>{moeda.nome} ({moeda.codigo})</option>
                ))}
              </select>
            </label>
          </div>

          <div className="u-grid-2">
            <label className="u-field">
              <span>Quantidade de Peng</span>
              <input
                type="number"
                min="0.01"
                step="0.01"
                className="u-input"
                value={qtdPeng}
                onChange={(e) => setQtdPeng(e.target.value)}
                required
              />
            </label>

            <label className="u-field">
              <span>Método de pagamento</span>
              <select
                className="u-input"
                value={plataformaSel}
                onChange={(e) => setPlataformaSel(e.target.value)}
              >
                {(moedaObj?.plataformas || []).map((item) => (
                  <option key={item.id} value={item.id}>{item.nome}</option>
                ))}
              </select>
            </label>
          </div>

          <div className="u-box">
            <strong>Dados para pagamento</strong>
            {plataforma ? (
              <p>
                Titular: {plataforma.titular_conta} · Banco: {plataforma.banco} ·
                Conta: {plataforma.numero_conta} · Responsável: {plataforma.responsavel}
              </p>
            ) : <p>Selecione um método disponível.</p>}
          </div>

          <div className="u-head-actions">
            {PACOTES_PENG.map((qtd) => (
              <button
                key={qtd}
                type="button"
                className={`u-chip ${pengNum === qtd ? 'is-active' : ''}`}
                onClick={() => setQtdPeng(String(qtd))}
              >
                <BiCoin />
                <span>{qtd} Peng</span>
              </button>
            ))}
          </div>

          <div className="u-grid-2">
            <label className="u-field">
              <span>Referência / Comprovativo {exigirReferencia ? '(obrigatório)' : '(opcional)'}</span>
              <input
                type="text"
                className="u-input"
                placeholder="Ex: TX-90421"
                value={referencia}
                onChange={(e) => setReferencia(e.target.value)}
                required={exigirReferencia}
              />
            </label>

            <label className="u-field">
              <span>Observação (opcional)</span>
              <input
                type="text"
                className="u-input"
                placeholder="Ex: Pagamento enviado"
                value={observacao}
                onChange={(e) => setObservacao(e.target.value)}
              />
            </label>
          </div>

          <button type="submit" className="u-btn-primary u-btn-full" disabled={enviando || !plataforma}>
            <BiSend />
            <span>{enviando ? 'A registar...' : 'Confirmar pagamento'}</span>
          </button>
          </>
          )}
        </form>

        <div className="u-stack" style={{ gap: '0.85rem' }}>
          <article className="u-card">
            <div className="u-card-head">
              <div>
                <h2><BiMoney /> Resumo da compra</h2>
                <p>Cotação e valor calculado para {paisObj?.nome || 'o país selecionado'}</p>
              </div>
            </div>

            <div className="u-grid-2">
              <div className="u-box u-mini-item">
                <span className="u-sub">Cotação</span>
                <strong>
                  {moedaObj
                    ? `1 Peng = ${Number(moedaObj.valor_por_peng).toLocaleString('pt-PT')} ${moedaObj.codigo}`
                    : 'Sem cotação disponível'}
                </strong>
              </div>
              <div className="u-box u-mini-item">
                <span className="u-sub">Peng a receber</span>
                <strong className="u-pos">{pengNum} Peng</strong>
              </div>
            </div>

            <div className="u-row">
              <span>Total a pagar em {paisObj?.nome || '—'} ({moedaObj?.codigo || '—'})</span>
              <strong className="u-row-val u-pos">
                {valorLocalTotal.toLocaleString('pt-PT')} {moedaObj?.codigo || ''}
              </strong>
            </div>
          </article>

          <article className="u-card">
            <div className="u-card-head">
              <div>
                <h2>Pedidos desta sessão</h2>
                <p>Acompanhe os seus pedidos registados</p>
              </div>
            </div>

            {pedidosRecentes.length === 0 ? (
              <div className="u-box">
                <p>Nenhum pedido de pagamento registado.</p>
              </div>
            ) : (
              <div className="u-stack">
                {pedidosRecentes.map((item) => (
                  <div key={item.id} className="u-row">
                    <div className="u-row-left">
                      <div>
                        <strong className="u-row-title">
                          +{Number(item.peng ?? item.valor_peng)} Peng • {item.pais || '—'}
                        </strong>
                        <small>
                          {Number(item.totalLocal ?? item.valor_moeda ?? 0).toLocaleString('pt-PT')} {item.codigo || item.moeda || ''} • {item.metodo || item.plataforma || ''} • Ref: {item.referencia || '—'} • {item.hora || (item.criado_em ? new Date(item.criado_em).toLocaleString('pt-PT') : '')}
                        </small>
                      </div>
                    </div>
                    <strong className={`u-row-val ${item.estado === 'cancelado' ? 'u-neg' : 'u-pos'}`}>
                      {item.estado === 'pendente' ? 'Pendente' : item.estado === 'pago' ? 'Pago' : item.estado}
                    </strong>
                  </div>
                ))}
              </div>
            )}
          </article>
        </div>
      </section>

      <Link href={ROTA_CHAT} className="u-falar-conosco" aria-label="Falar Conosco">
        <BiMessageSquareDetail />
        <span>Falar Conosco</span>
      </Link>
    </div>
  );
}