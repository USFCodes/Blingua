"use client";

import { useEffect, useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import useSWR from "swr";
import { LuCalendarDays, LuCheck, LuCoins, LuEye, LuLayoutGrid, LuPlus, LuRefreshCw, LuSearch, LuX, } from "react-icons/lu";
import { useUserInfo } from "@/app/components/Zustand";
import { ownerFetcher, ownerSend } from "@/app/components/Fetcher";
import HeaderOwner from "@/app/components/Header";


const BASE_SWR = {
  revalidateOnFocus: false,
  revalidateOnReconnect: false,
  shouldRetryOnError: false,
  keepPreviousData: true,
};

const toList = (d) =>
  Array.isArray(d) ? d : Array.isArray(d?.dados) ? d.dados : Array.isArray(d?.data) ? d.data : [];

function formatarData(valor) {
  if (!valor) return "—";
  const d = new Date(valor);
  return Number.isNaN(d.getTime())
    ? String(valor)
    : d.toLocaleString("pt-PT", { day: "2-digit", month: "2-digit", hour: "2-digit", minute: "2-digit" });
}

function formatarDataCompleta(valor) {
  if (!valor) return "—";
  const d = new Date(valor);
  return Number.isNaN(d.getTime()) ? String(valor) : d.toLocaleString("pt-PT");
}

export default function OwnerFinancasPage() {
  const router = useRouter();
  const isOwner = useUserInfo((s) => s.user?.perfil) === "owner";

  const [abaAtiva, setAbaAtiva] = useState("visao_extrato");
  const [mesSelecionado, setMesSelecionado] = useState(() => {
    const hoje = new Date();
    return `${hoje.getFullYear()}-${String(hoje.getMonth() + 1).padStart(2, "0")}`;
  });
  const [filtroEstado, setFiltroEstado] = useState("todas");
  const [pesquisa, setPesquisa] = useState("");
  const [itemSelecionado, setItemSelecionado] = useState(null);

  const [modalPagarAberto, setModalPagarAberto] = useState(false);
  const [enviando, setEnviando] = useState(false);
  const [erro, setErro] = useState("");
  const [aviso, setAviso] = useState("");

  // Créditos (Peng / Bills)
  const [creditoUsuarioId, setCreditoUsuarioId] = useState("");
  const [creditoOperacao, setCreditoOperacao] = useState("creditar");
  const [creditoQuantidade, setCreditoQuantidade] = useState("");
  const [creditoMotivo, setCreditoMotivo] = useState("");

  // Pagamento
  const [pagUsuarioId, setPagUsuarioId] = useState("");
  const [pagValor, setPagValor] = useState("");
  const [pagPaisId, setPagPaisId] = useState("");
  const [pagMoedaId, setPagMoedaId] = useState("");
  const [pagMetodoId, setPagMetodoId] = useState("");
  const [pagEstado, setPagEstado] = useState("confirmado");
  const [pagReferencia, setPagReferencia] = useState("");

  const contabKey = useMemo(() => {
    if (!isOwner) return null;
    const p = new URLSearchParams({ mes: mesSelecionado });
    if (filtroEstado !== "todas") p.set("estado", filtroEstado);
    if (pesquisa.trim()) p.set("busca", pesquisa.trim());
    return `/financas/contabilidade?${p}`;
  }, [isOwner, mesSelecionado, filtroEstado, pesquisa]);

  const {
    data: contabData,
    error: errContab,
    isLoading: carregando,
    mutate: mutContab,
  } = useSWR(contabKey, ownerFetcher, { ...BASE_SWR, dedupingInterval: 10_000 });

  const { data: rawUsers } = useSWR(isOwner ? "/usuarios" : null, ownerFetcher, { ...BASE_SWR, dedupingInterval: 60_000 });
  const { data: rawPaises } = useSWR(isOwner ? "/paises" : null, ownerFetcher, { ...BASE_SWR, dedupingInterval: 300_000 });
  const { data: rawMoedas } = useSWR(isOwner ? "/moedas" : null, ownerFetcher, { ...BASE_SWR, dedupingInterval: 300_000 });
  const { data: rawPlataformas } = useSWR(isOwner ? "/plataformas-pagamento" : null, ownerFetcher, { ...BASE_SWR, dedupingInterval: 300_000 });

  useEffect(() => {
    if (errContab?.status === 401) router.replace("/auth/login");
  }, [errContab, router]);

  const usuarios = useMemo(() => toList(rawUsers), [rawUsers]);
  const paises = useMemo(() => toList(rawPaises).filter((p) => p.ativo !== false), [rawPaises]);
  const moedas = useMemo(
    () =>
      toList(rawMoedas)
        .filter((m) => m.ativo !== false)
        .map((m) => ({ ...m, nome: m.moeda_nome || m.nome, pengPorUnidade: Number(m.valor_por_peng) || 0 })),
    [rawMoedas]
  );
  const plataformas = useMemo(() => toList(rawPlataformas).filter((p) => p.ativo !== false), [rawPlataformas]);

  useEffect(() => {
    if (usuarios.length && !creditoUsuarioId) {
      const primeiro = String(usuarios[0].id);
      setCreditoUsuarioId(primeiro);
      setPagUsuarioId(primeiro);
    }
    if (moedas.length && !pagMoedaId) {
      const m = moedas[0];
      setPagPaisId(String(m.pais_id || ""));
      setPagMoedaId(String(m.id));
      const met = plataformas.find((p) => String(p.pais_id) === String(m.pais_id) && String(p.moeda_id) === String(m.id));
      if (met) setPagMetodoId(String(met.id));
    }
  }, [usuarios, moedas, plataformas, creditoUsuarioId, pagMoedaId]);

  const resumo = contabData?.resumo || {};
  const movimentos = useMemo(
    () => (Array.isArray(contabData?.movimentos) ? contabData.movimentos : toList(contabData)),
    [contabData]
  );

  const nomeMes = new Date(`${mesSelecionado}-01T12:00:00`).toLocaleDateString("pt-PT", {
    month: "long",
    year: "numeric",
  });

  async function handleGerarCreditos(e) {
    e.preventDefault();
    setErro("");
    setAviso("");
    const qtd = Number(creditoQuantidade);
    if (!creditoUsuarioId || !Number.isFinite(qtd) || qtd <= 0) {
      return setErro("Informe o usuário e uma quantidade válida.");
    }
    setEnviando(true);
    try {
      const res = await ownerSend("/financas/creditos", "POST", {
        usuario_id: creditoUsuarioId,
        operacao: creditoOperacao,
        creditos: qtd,
        motivo: creditoMotivo.trim() || "Emissão manual pelo owner",
      });
      setCreditoQuantidade("");
      setCreditoMotivo("");
      setAviso(res?.saldo_atual !== undefined ? `Saldo atual: ${res.saldo_atual}.` : "Créditos atualizados.");
      await mutContab();
    } catch (err) {
      if (err?.status === 401) return router.replace("/auth/login");
      setErro(err.message);
    } finally {
      setEnviando(false);
    }
  }

  async function handleRegistarPagamento(e) {
    e.preventDefault();
    setErro("");
    setAviso("");
    const valor = Number(pagValor);
    if (!pagUsuarioId || !Number.isFinite(valor) || valor <= 0) {
      return setErro("Informe o usuário e um valor válido.");
    }
    setEnviando(true);
    try {
      await ownerSend("/financas/pagamentos", "POST", {
        usuario_id: pagUsuarioId,
        valor,
        pais_id: pagPaisId || null,
        moeda_id: pagMoedaId || null,
        plataforma_id: pagMetodoId || null,
        estado: pagEstado,
        referencia: pagReferencia.trim(),
      });
      setPagValor("");
      setPagReferencia("");
      setModalPagarAberto(false);
      setAviso("Pagamento registado com sucesso.");
      await mutContab();
    } catch (err) {
      if (err?.status === 401) return router.replace("/auth/login");
      setErro(err.message);
    } finally {
      setEnviando(false);
    }
  }

  async function handleConfirmarPagamento(item) {
    if (!item?.id) return;
    setErro("");
    setAviso("");
    try {
      await ownerSend(`/financas/pagamentos/${encodeURIComponent(item.id)}/confirmar`, "PATCH", {
        estado: "confirmado",
      });
      setAviso("Pagamento confirmado.");
      await mutContab();
    } catch (err) {
      if (err?.status === 401) return router.replace("/auth/login");
      setErro(err.message);
    }
  }

  const moedaAtual = moedas.find((m) => String(m.id) === String(pagMoedaId));
  const plataformasDisp = plataformas.filter(
    (p) => (!pagPaisId || String(p.pais_id) === String(pagPaisId)) && (!pagMoedaId || String(p.moeda_id) === String(pagMoedaId))
  );
  const estimativa =
    pagValor && moedaAtual?.pengPorUnidade > 0
      ? Math.round((Number(pagValor) / moedaAtual.pengPorUnidade) * 100) / 100
      : 0;

  return (
    <div className="og-wrap of-wrap">
      <HeaderOwner
        titulo="Finanças · Contabilidade"
        subtitulo="Receitas confirmadas e créditos internos acompanhados separadamente."
      >
        <div className="of-header-actions">
          <button type="button" onClick={() => { setErro(""); setModalPagarAberto(true); }} className="of-btn-primary">
            <LuPlus /><span>Registar pagamento</span>
          </button>
          <button type="button" onClick={() => mutContab()} className="of-btn-refresh" disabled={carregando}>
            <LuRefreshCw /><span>Atualizar</span>
          </button>
        </div>
      </HeaderOwner>

      <nav className="of-top-nav og-panel" aria-label="Navegação de Finanças" role="tablist">
        <div className="of-nav-pills">
          <button
            type="button"
            role="tab"
            aria-selected={abaAtiva === "visao_extrato"}
            onClick={() => { setAbaAtiva("visao_extrato"); setErro(""); setAviso(""); }}
            className={`of-nav-pill ${abaAtiva === "visao_extrato" ? "is-active" : ""}`}
          >
            <LuLayoutGrid /><span>Contabilidade mensal</span>
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={abaAtiva === "creditos_precos"}
            onClick={() => { setAbaAtiva("creditos_precos"); setErro(""); setAviso(""); }}
            className={`of-nav-pill ${abaAtiva === "creditos_precos" ? "is-active" : ""}`}
          >
            <LuCoins /><span>Créditos & preços</span>
          </button>
        </div>
      </nav>

      {(erro || errContab) && <p className="of-error">{erro || errContab?.message}</p>}
      {aviso && <p className="of-notice">{aviso}</p>}

      {abaAtiva === "visao_extrato" ? (
        <>
          <section className="of-period-toolbar og-panel">
            <div>
              <span className="og-kicker">EXTRATO FINANCEIRO</span>
              <h2>Contabilidade mensal</h2>
              <p>Valores confirmados e créditos internos do mês selecionado.</p>
            </div>
            <label className="of-month-picker">
              <span><LuCalendarDays /> Mês de referência</span>
              <input
                type="month"
                value={mesSelecionado}
                onChange={(e) => e.target.value && setMesSelecionado(e.target.value)}
              />
            </label>
          </section>

          <section className="og-kpi-grid of-kpi-grid" aria-label={`Resumo de ${nomeMes}`}>
            <article className="og-kpi-card of-kpi-card">
              <span>Receita confirmada</span>
              <strong>{carregando ? "—" : Number(resumo.receita_confirmada || 0).toLocaleString("pt-PT")}</strong>
              <small>Pagamentos confirmados no mês</small>
            </article>
            <article className="og-kpi-card of-kpi-card">
              <span>Pagamentos recebidos</span>
              <strong>{carregando ? "—" : Number(resumo.pagamentos_recebidos || 0)}</strong>
              <small>Transações confirmadas</small>
            </article>
            <article className="og-kpi-card of-kpi-card">
              <span>Pagamentos pendentes</span>
              <strong>{carregando ? "—" : Number(resumo.pagamentos_pendentes || 0)}</strong>
              <small>Aguardam confirmação</small>
            </article>
            <article className="og-kpi-card of-kpi-card">
              <span>Pessoas com créditos</span>
              <strong>{carregando ? "—" : Number(resumo.total_pessoas || 0)}</strong>
              <small>{Number(resumo.bills_atribuidos || 0).toLocaleString("pt-PT")} atribuídos</small>
            </article>
          </section>

          <section className="og-panel of-ledger-panel">
            <div className="of-table-head">
              <div>
                <span className="og-kicker">{nomeMes}</span>
                <h2>Movimentos do mês ({movimentos.length})</h2>
              </div>
              <div className="of-filters">
                <div className="of-search-box">
                  <LuSearch />
                  <input
                    type="search"
                    placeholder="Buscar usuário ou ref..."
                    value={pesquisa}
                    onChange={(e) => setPesquisa(e.target.value)}
                    className="of-search-input"
                  />
                </div>
                <div className="of-pills">
                  {["todas", "confirmado", "pendente", "cancelado"].map((est) => (
                    <button
                      key={est}
                      type="button"
                      onClick={() => setFiltroEstado(est)}
                      className={`of-pill ${filtroEstado === est ? "is-active" : ""}`}
                    >
                      {est.charAt(0).toUpperCase() + est.slice(1)}
                    </button>
                  ))}
                </div>
              </div>
            </div>

            {carregando && !movimentos.length ? (
              <p className="of-empty">A carregar extrato...</p>
            ) : movimentos.length === 0 ? (
              <p className="of-empty">Nenhum registo encontrado.</p>
            ) : (
              <div className="of-table-wrap">
                <table className="of-table">
                  <thead>
                    <tr>
                      <th>Usuário</th>
                      <th>Tipo</th>
                      <th>Descrição</th>
                      <th>Valor recebido</th>
                      <th>Créditos</th>
                      <th>Estado</th>
                      <th>Data</th>
                      <th>Ações</th>
                    </tr>
                  </thead>
                  <tbody>
                    {movimentos.map((item, idx) => {
                      const estado = String(item.estado || "confirmado").toLowerCase();
                      const nome = [item.nome, item.apelido].filter(Boolean).join(" ") || item.email || item.usuario_id;
                      return (
                        <tr key={item.id || idx}>
                          <td><strong>{nome}</strong></td>
                          <td>{item.tipo || "—"}</td>
                          <td>{item.descricao || item.referencia_id || item.metodo_nome || "—"}</td>
                          <td>{item.valor_recebido != null ? `${Number(item.valor_recebido).toLocaleString("pt-PT")} ${item.moeda || ""}` : "—"}</td>
                          <td>
                            <span className="of-credit-pill">
                              {item.direcao === "saida" ? "−" : "+"}{Number(item.bills_aplicado || 0).toLocaleString("pt-PT")}
                            </span>
                          </td>
                          <td><span className={`of-status is-${estado}`}>{estado}</span></td>
                          <td className="of-date">{formatarData(item.criado_em)}</td>
                          <td>
                            <div className="of-actions-inline">
                              <button type="button" onClick={() => setItemSelecionado(item)} className="of-btn-info">
                                <LuEye /><span>Ver</span>
                              </button>
                              {estado === "pendente" && item.referencia_id && (
                                <button type="button" onClick={() => handleConfirmarPagamento({ id: item.referencia_id })} className="of-btn-confirm">
                                  <LuCheck /><span>Confirmar</span>
                                </button>
                              )}
                            </div>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            )}
          </section>
        </>
      ) : (
        <section className="og-panel of-ledger-panel">
          <h2>Ajustar créditos do usuário</h2>
          <form onSubmit={handleGerarCreditos} className="of-form-grid">
            <label className="of-field">
              <span>Usuário</span>
              <select value={creditoUsuarioId} onChange={(e) => setCreditoUsuarioId(e.target.value)} className="of-input" required>
                <option value="">Selecione...</option>
                {usuarios.map((u) => (
                  <option key={u.id} value={u.id}>{[u.nome, u.apelido].filter(Boolean).join(" ") || u.email}</option>
                ))}
              </select>
            </label>
            <label className="of-field">
              <span>Operação</span>
              <select value={creditoOperacao} onChange={(e) => setCreditoOperacao(e.target.value)} className="of-input">
                <option value="creditar">Creditar</option>
                <option value="debitar">Debitar</option>
              </select>
            </label>
            <label className="of-field">
              <span>Quantidade</span>
              <input type="number" min="1" step="0.01" value={creditoQuantidade} onChange={(e) => setCreditoQuantidade(e.target.value)} className="of-input" required />
            </label>
            <label className="of-field">
              <span>Motivo</span>
              <input type="text" value={creditoMotivo} onChange={(e) => setCreditoMotivo(e.target.value)} className="of-input" placeholder="Ex: Bónus / licença" />
            </label>
            <button type="submit" disabled={enviando} className="of-btn-primary">
              {enviando ? "A aplicar..." : "Aplicar créditos"}
            </button>
          </form>
        </section>
      )}

      {modalPagarAberto && (
        <div className="of-modal-backdrop" onClick={() => setModalPagarAberto(false)}>
          <form className="of-modal" onClick={(e) => e.stopPropagation()} onSubmit={handleRegistarPagamento}>
            <div className="of-modal-head">
              <h3>Registar pagamento</h3>
              <button type="button" onClick={() => setModalPagarAberto(false)} className="of-icon-close"><LuX /></button>
            </div>
            <div className="of-form-grid">
              <label className="of-field">
                <span>Usuário</span>
                <select value={pagUsuarioId} onChange={(e) => setPagUsuarioId(e.target.value)} className="of-input" required>
                  <option value="">Selecione...</option>
                  {usuarios.map((u) => (
                    <option key={u.id} value={u.id}>{[u.nome, u.apelido].filter(Boolean).join(" ") || u.email}</option>
                  ))}
                </select>
              </label>
              <label className="of-field">
                <span>Valor</span>
                <input type="number" min="0.01" step="0.01" value={pagValor} onChange={(e) => setPagValor(e.target.value)} className="of-input" required />
              </label>
              {paises.length > 0 && (
                <label className="of-field">
                  <span>País</span>
                  <select value={pagPaisId} onChange={(e) => setPagPaisId(e.target.value)} className="of-input">
                    {paises.map((p) => <option key={p.id} value={p.id}>{p.nome}</option>)}
                  </select>
                </label>
              )}
              {moedas.length > 0 && (
                <label className="of-field">
                  <span>Moeda</span>
                  <select value={pagMoedaId} onChange={(e) => setPagMoedaId(e.target.value)} className="of-input">
                    {moedas.map((m) => <option key={m.id} value={m.id}>{m.nome}</option>)}
                  </select>
                </label>
              )}
              {plataformasDisp.length > 0 && (
                <label className="of-field">
                  <span>Plataforma</span>
                  <select value={pagMetodoId} onChange={(e) => setPagMetodoId(e.target.value)} className="of-input">
                    {plataformasDisp.map((p) => <option key={p.id} value={p.id}>{p.nome || p.tipo}</option>)}
                  </select>
                </label>
              )}
              <label className="of-field">
                <span>Estado</span>
                <select value={pagEstado} onChange={(e) => setPagEstado(e.target.value)} className="of-input">
                  <option value="confirmado">Confirmado</option>
                  <option value="pendente">Pendente</option>
                </select>
              </label>
              <label className="of-field">
                <span>Referência</span>
                <input type="text" value={pagReferencia} onChange={(e) => setPagReferencia(e.target.value)} className="of-input" />
              </label>
            </div>
            {estimativa > 0 && <p className="of-notice">Estimativa: {estimativa}</p>}
            <div className="of-modal-foot">
              <button type="submit" disabled={enviando} className="of-btn-primary">{enviando ? "A guardar..." : "Guardar"}</button>
              <button type="button" onClick={() => setModalPagarAberto(false)} className="of-btn-refresh">Cancelar</button>
            </div>
          </form>
        </div>
      )}

      {itemSelecionado && (
        <div className="of-modal-backdrop" onClick={() => setItemSelecionado(null)}>
          <div className="of-modal" onClick={(e) => e.stopPropagation()}>
            <div className="of-modal-head">
              <h3>Detalhes do movimento</h3>
              <button type="button" onClick={() => setItemSelecionado(null)} className="of-icon-close"><LuX /></button>
            </div>
            <p><strong>Tipo:</strong> {itemSelecionado.tipo || "—"}</p>
            <p><strong>Estado:</strong> {itemSelecionado.estado || "—"}</p>
            <p><strong>Saldo anterior → posterior:</strong> {itemSelecionado.saldo_anterior ?? "—"} → {itemSelecionado.saldo_posterior ?? "—"}</p>
            <p><strong>Data:</strong> {formatarDataCompleta(itemSelecionado.criado_em)}</p>
          </div>
        </div>
      )}
    </div>
  );
}