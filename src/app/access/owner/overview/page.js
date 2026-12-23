"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import useSWR from "swr";
import { Bar, BarChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { LuArrowUpRight, LuBookOpen, LuChartNoAxesCombined, LuFileText, LuGlobe, LuUsers, LuX, } from "react-icons/lu";
import { useUserInfo } from "@/app/components/Zustand";
import { ownerFetcher } from "@/app/components/Fetcher";

const MONTHS = [
  { value: 1, label: "Janeiro" },
  { value: 2, label: "Fevereiro" },
  { value: 3, label: "Março" },
  { value: 4, label: "Abril" },
  { value: 5, label: "Maio" },
  { value: 6, label: "Junho" },
  { value: 7, label: "Julho" },
  { value: 8, label: "Agosto" },
  { value: 9, label: "Setembro" },
  { value: 10, label: "Outubro" },
  { value: 11, label: "Novembro" },
  { value: 12, label: "Dezembro" },
];

const formatEUR = (v) =>
  new Intl.NumberFormat("pt-PT", { style: "currency", currency: "EUR" }).format(v ?? 0);

const BASE_SWR = {
  revalidateOnFocus: false,
  revalidateOnReconnect: false,
  refreshInterval: 0,
  shouldRetryOnError: false,
  keepPreviousData: true,
};

export default function OwnerOverviewPage() {
  const user = useUserInfo((s) => s.user);
  const isOwner = user?.perfil === "owner";

  const [selectedYear, setSelectedYear] = useState(null);
  const [selectedMonth, setSelectedMonth] = useState(new Date().getMonth() + 1);
  const [selectedCountryId, setSelectedCountryId] = useState(null);
  const [selectedLevel, setSelectedLevel] = useState("A1");
  const [selectedInvoiceId, setSelectedInvoiceId] = useState(null);

  const { data: anosData } = useSWR(
    isOwner ? "/configs/anos" : null,
    ownerFetcher,
    { ...BASE_SWR, dedupingInterval: 600_000 }
  );

  const years = useMemo(() => {
    const lista = Array.isArray(anosData) ? anosData : [];
    return lista
      .map((item) => ({
        id: item.id,
        ano: String(item.ano ?? "").trim(),
        ativo: Boolean(item.ativo),
      }))
      .filter((item) => item.ano)
      .sort((a, b) => Number(b.ano) - Number(a.ano) || b.ano.localeCompare(a.ano));
  }, [anosData]);

  useEffect(() => {
    if (selectedYear !== null || !years.length) return;
    const ativo = years.find((y) => y.ativo) ?? years[0];
    setSelectedYear(ativo.ano);
  }, [years, selectedYear]);

  const periodQuery = useMemo(() => {
    const params = new URLSearchParams({ mes: String(selectedMonth) });
    if (selectedYear) params.set("ano", selectedYear);
    return params.toString();
  }, [selectedYear, selectedMonth]);

  const { data: cards, error: errCards, isLoading: loadingCards } = useSWR(
    isOwner ? `/owner1/cards?${periodQuery}` : null,
    ownerFetcher,
    { ...BASE_SWR, dedupingInterval: 120_000 }
  );

  const { data: paisesData } = useSWR(
    isOwner ? "/owner1/paises" : null,
    ownerFetcher,
    { ...BASE_SWR, dedupingInterval: 300_000 }
  );

  const { data: niveisData } = useSWR(
    isOwner ? `/owner1/niveis?${periodQuery}` : null,
    ownerFetcher,
    { ...BASE_SWR, dedupingInterval: 180_000 }
  );

  const { data: pagamentosData } = useSWR(
    isOwner ? `/owner1/pagamentos?limit=10&${periodQuery}` : null,
    ownerFetcher,
    { ...BASE_SWR, dedupingInterval: 60_000 }
  );

  const { data: destaquesData } = useSWR(
    isOwner ? `/owner1/destaques?nivel_codigo=${encodeURIComponent(selectedLevel)}&limit=5` : null,
    ownerFetcher,
    { ...BASE_SWR, dedupingInterval: 120_000 }
  );

  const { data: invoiceDetail } = useSWR(
    isOwner && selectedInvoiceId ? `/owner1/faturas/${selectedInvoiceId}` : null,
    ownerFetcher,
    { ...BASE_SWR, dedupingInterval: 600_000 }
  );

  const monthLabel = MONTHS.find((m) => m.value === selectedMonth)?.label ?? "Mês";

  const countries = useMemo(() => paisesData ?? [], [paisesData]);
  const levels = useMemo(
    () =>
      (niveisData ?? []).map((n) => ({
        id: n.nivel_id,
        code: n.nivel_codigo,
        name: n.nivel_codigo,
        participation: Number(n.percentual ?? 0),
        students: Number(n.alunos_ativos ?? 0),
      })),
    [niveisData]
  );

  const payments = useMemo(() => pagamentosData ?? [], [pagamentosData]);
  const leaders = useMemo(() => destaquesData ?? [], [destaquesData]);

  const selectedCountry = useMemo(
    () => countries.find((c) => c.pais_id === selectedCountryId) ?? countries[0] ?? null,
    [countries, selectedCountryId]
  );

  useEffect(() => {
    if (!selectedCountryId && countries[0]?.pais_id) {
      setSelectedCountryId(countries[0].pais_id);
    }
  }, [countries, selectedCountryId]);

  const stats = useMemo(() => {
    if (!cards) return [];
    const periodoLabel = selectedYear ? `${monthLabel} ${selectedYear}` : monthLabel;
    return [
      { label: "Receita confirmada", value: formatEUR(cards.receita_confirmada), detail: "Pagamentos liquidados" },
      { label: "Contas registadas", value: Number(cards.contas_registadas ?? 0).toLocaleString("pt-PT"), detail: "Sem contas owner" },
      { label: "Alunos ativos", value: Number(cards.alunos_ativos ?? 0).toLocaleString("pt-PT"), detail: periodoLabel },
      { label: "Pendentes", value: `${cards.faturas_pendentes ?? 0} · ${formatEUR(cards.valor_pendente)}`, detail: "Aguardam confirmação" },
    ];
  }, [cards, monthLabel, selectedYear]);

  if (errCards) {
    return <div className="oo-error" role="alert">Não foi possível carregar a visão geral do Blingua.</div>;
  }

  return (
    <div className="oo-dashboard">
      <header className="oo-header">
        <div>
          <span className="panel-eyebrow">BLINGUA · PAINEL DO OWNER</span>
          <h1>Visão geral</h1>
          <p>Atividade, comunidade e saúde financeira com cache inteligente.</p>
        </div>

        <div className="oo-period" aria-label="Selecionar período">
          <label className="oo-sr-only" htmlFor="oo-year-select">Ano</label>
          <select
            id="oo-year-select"
            value={selectedYear ?? ""}
            disabled={!years.length}
            onChange={(e) => setSelectedYear(e.target.value || null)}
          >
            {!years.length ? (
              <option value="">Sem anos</option>
            ) : (
              years.map((item) => (
                <option key={item.id ?? item.ano} value={item.ano}>
                  {item.ano}
                </option>
              ))
            )}
          </select>

          <span aria-hidden="true">·</span>

          <label className="oo-sr-only" htmlFor="oo-month-select">Mês</label>
          <select
            id="oo-month-select"
            value={selectedMonth}
            onChange={(e) => setSelectedMonth(Number(e.target.value))}
          >
            {MONTHS.map((month) => (
              <option key={month.value} value={month.value}>{month.label}</option>
            ))}
          </select>
        </div>
      </header>

      <section className="oo-stats-grid" aria-label="Indicadores gerais">
        {loadingCards && !stats.length
          ? Array.from({ length: 4 }).map((_, i) => <div className="oo-stat-skeleton" key={i} />)
          : stats.map((stat) => (
            <article className="panel-card oo-stat-card" key={stat.label}>
              <div className="oo-stat-copy">
                <span>{stat.label}</span>
                <strong>{stat.value}</strong>
                <small>{stat.detail}</small>
              </div>
            </article>
          ))}
      </section>

      <section className="oo-main-grid">
        <article className="panel-card oo-panel oo-map-panel">
          <div className="panel-heading">
            <div className="panel-title">
              <span className="panel-icon"><LuGlobe /></span>
              <div>
                <h2>Alunos pelo mundo</h2>
                <p>Distribuição por país</p>
              </div>
            </div>
            <Link className="panel-link" href="/access/owner/overview/paises">Análise por país →</Link>
          </div>

          {selectedCountry && (
            <aside className="oo-country-summary" aria-live="polite">
              <strong>{selectedCountry.pais_nome}</strong>
              <b>{Number(selectedCountry.total_alunos ?? 0).toLocaleString("pt-PT")}</b>
              <div className="oo-country-growth">
                <LuArrowUpRight /> {formatEUR(selectedCountry.receita_confirmada)}
              </div>
            </aside>
          )}

          <div className="oo-country-chips">
            {countries.map((c) => (
              <button
                type="button"
                key={c.pais_id}
                className={selectedCountry?.pais_id === c.pais_id ? "is-selected" : ""}
                onClick={() => setSelectedCountryId(c.pais_id)}
              >
                <span>{c.moeda || c.indicativo}</span> {c.pais_nome} <b>{c.total_alunos}</b>
              </button>
            ))}
          </div>
        </article>

        <article className="panel-card oo-panel oo-level-panel">
          <div className="panel-heading">
            <div className="panel-title">
              <span className="panel-icon"><LuChartNoAxesCombined /></span>
              <div>
                <h2>Participação por nível</h2>
                <p>{selectedYear ? `${monthLabel} de ${selectedYear}` : monthLabel}</p>
              </div>
            </div>
          </div>
          <div className="oo-chart-wrap">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={levels} layout="vertical">
                <CartesianGrid stroke="#e9edf4" horizontal={false} />
                <XAxis type="number" domain={[0, 100]} tickFormatter={(v) => `${v}%`} />
                <YAxis type="category" dataKey="name" width={36} />
                <Tooltip formatter={(v) => [`${v}%`, "Participação"]} />
                <Bar dataKey="participation" fill="var(--panel-accent)" radius={[0, 6, 6, 0]} barSize={16} />
              </BarChart>
            </ResponsiveContainer>
          </div>
          <div className="panel-footer-note"><LuBookOpen /> Nível em foco: <strong>{selectedLevel}</strong></div>
        </article>
      </section>

      <section className="oo-bottom-grid">
        <article className="panel-card oo-panel oo-payments-panel">
          <div className="panel-heading">
            <div className="panel-title">
              <span className="panel-icon"><LuFileText /></span>
              <h2>Pagamentos e faturas</h2>
            </div>
            <Link className="panel-link" href="/access/owner/financas">Ver finanças →</Link>
          </div>
          <div className="oo-table-scroll">
            <table className="oo-payments-table">
              <thead>
                <tr><th>Aluno</th><th>Referência</th><th>Valor</th><th>Estado</th><th>Fatura</th></tr>
              </thead>
              <tbody>
                {payments.map((p) => (
                  <tr key={p.pagamento_id}>
                    <td>
                      <strong>{[p.aluno_nome, p.aluno_apelido].filter(Boolean).join(" ") || "Aluno"}</strong>
                      <small>{p.pais_nome || "—"}</small>
                    </td>
                    <td>{p.referencia || "—"}</td>
                    <td className="oo-payment-amount">{formatEUR(p.valor)}</td>
                    <td>{p.estado}</td>
                    <td>
                      <button
                        type="button"
                        className="oo-invoice-button"
                        onClick={() => setSelectedInvoiceId(p.pagamento_id)}
                      >
                        Ver fatura
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </article>

        <article className="panel-card oo-panel oo-leaders-panel">
          <div className="panel-heading">
            <div className="panel-title">
              <span className="panel-icon"><LuUsers /></span>
              <h2>Alunos em destaque</h2>
            </div>
            <label className="oo-level-select-label">
              <select value={selectedLevel} onChange={(e) => setSelectedLevel(e.target.value)}>
                {(levels.length ? levels : [{ code: "A1" }, { code: "A2" }, { code: "B1" }]).map((l) => (
                  <option key={l.code} value={l.code}>{l.code}</option>
                ))}
              </select>
            </label>
          </div>
          <ol className="oo-leader-list">
            {leaders.map((s, i) => (
              <li key={s.usuario_id ?? i}>
                <span className={`oo-leader-rank rank-${i + 1}`}>
                  {String(s.posicao ?? i + 1).padStart(2, "0")}
                </span>
                <div className="oo-leader-info">
                  <strong>{[s.nome, s.apelido].filter(Boolean).join(" ")}</strong>
                </div>
                <b>{s.melhor_mf}</b>
              </li>
            ))}
          </ol>
        </article>
      </section>

      {selectedInvoiceId && (
        <div className="oo-modal-backdrop" onMouseDown={(e) => e.target === e.currentTarget && setSelectedInvoiceId(null)}>
          <section className="oo-invoice-modal" role="dialog" aria-modal="true">
            <button
              type="button"
              className="oo-modal-close"
              aria-label="Fechar fatura"
              onClick={() => setSelectedInvoiceId(null)}
            >
              <LuX />
            </button>
            <h2>{invoiceDetail?.referencia ?? selectedInvoiceId}</h2>
            <p>
              {invoiceDetail
                ? `${[invoiceDetail.aluno_nome, invoiceDetail.aluno_apelido].filter(Boolean).join(" ")} · ${formatEUR(invoiceDetail.total_valor)} · ${invoiceDetail.estado}`
                : "A carregar fatura..."}
            </p>
          </section>
        </div>
      )}
    </div>
  );
}