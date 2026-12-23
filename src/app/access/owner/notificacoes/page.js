"use client";

import { useEffect, useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import useSWR from "swr";
import { LuBell, LuCheckCheck, LuInbox, LuScrollText, LuX } from "react-icons/lu";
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

const formatarData = (v) => {
  if (!v) return "Agora";
  const d = new Date(v);
  return Number.isNaN(d.getTime())
    ? String(v)
    : d.toLocaleString("pt-PT", { day: "2-digit", month: "2-digit", hour: "2-digit", minute: "2-digit" });
};

export default function OwnerNotificacoesPage() {
  const router = useRouter();
  const perfil = useUserInfo((s) => s.user?.perfil);
  const autorizado = perfil === "owner" || perfil === "admin";

  // "notificacoes" | "alertas" | "logs" | null
  const [gaveta, setGaveta] = useState("notificacoes");
  const [filtro, setFiltro] = useState("todos"); // "todos" | "nao-lidas" | "lidas"
  const [erro, setErro] = useState("");

  const { data: rawNotif, error: errNotif, isLoading: loadNotif, mutate: mutNotif } = useSWR(
    autorizado ? "/notificacoes" : null,
    ownerFetcher,
    { ...BASE_SWR, refreshInterval: 15_000, dedupingInterval: 5_000 }
  );

  const { data: rawAlertas, error: errAlertas, isLoading: loadAlertas, mutate: mutAlertas } = useSWR(
    autorizado ? "/notificacoes/alertas" : null,
    ownerFetcher,
    { ...BASE_SWR, refreshInterval: 15_000, dedupingInterval: 5_000 }
  );

  const { data: rawLogs, error: errLogs, isLoading: loadLogs, mutate: mutLogs } = useSWR(
    autorizado ? "/notificacoes/logs" : null,
    ownerFetcher,
    { ...BASE_SWR, refreshInterval: 20_000, dedupingInterval: 10_000 }
  );

  useEffect(() => {
    if ([errNotif?.status, errAlertas?.status, errLogs?.status].includes(401)) {
      router.replace("/auth/login");
    }
  }, [errNotif, errAlertas, errLogs, router]);

  const notificacoes = useMemo(() => toList(rawNotif), [rawNotif]);
  const alertas = useMemo(() => toList(rawAlertas), [rawAlertas]);
  const logs = useMemo(() => toList(rawLogs), [rawLogs]);

  const filtrarLeitura = (lista) => {
    if (filtro === "nao-lidas") return lista.filter((i) => !i.lida);
    if (filtro === "lidas") return lista.filter((i) => Boolean(i.lida));
    return lista;
  };

  const notifFiltradas = useMemo(() => filtrarLeitura(notificacoes), [notificacoes, filtro]);
  const alertasFiltrados = useMemo(() => filtrarLeitura(alertas), [alertas, filtro]);

  const nlNotif = notificacoes.filter((n) => !n.lida).length;
  const carregando = loadNotif || loadAlertas || loadLogs;
  const erroAtual = erro || errNotif?.message || errAlertas?.message || errLogs?.message;

  async function marcarLida(id, todas = false) {
    setErro("");
    try {
      await ownerSend("/notificacoes/lida", "PATCH", todas ? { todas: true } : { id });
      await mutNotif();
    } catch (e) {
      setErro(e.message);
    }
  }

  function atualizarTudo() {
    setErro("");
    return Promise.all([mutNotif(), mutAlertas(), mutLogs()]);
  }

  return (
    <div className="nl-wrap">
      <HeaderOwner
        cor="nl-header"
        titulo="Notificações, alertas e logs"
        subtitulo="Eventos do sistema, alertas de mensagens recebidas e auditoria."
        carregando={carregando}
        onRefresh={atualizarTudo}
      >
        <div className="nl-top-triggers" role="group" aria-label="Secções">
          {[
            { id: "notificacoes", label: "Notificações", count: nlNotif, icon: <LuBell /> },
            { id: "alertas", label: "Alertas", count: alertas.length, icon: <LuInbox /> },
            { id: "logs", label: "Logs", count: logs.length, icon: <LuScrollText /> },
          ].map((item) => (
            <button
              key={item.id}
              type="button"
              className={`nl-trigger-btn ${gaveta === item.id ? "is-active" : ""}`}
              onClick={() => setGaveta((atual) => (atual === item.id ? null : item.id))}
              aria-pressed={gaveta === item.id}
            >
              {item.icon}
              <span>{item.label}</span>
              {item.count > 0 && <em className="nl-count">{item.count}</em>}
            </button>
          ))}
        </div>
      </HeaderOwner>

      {erroAtual && <p className="nl-alert is-err">{erroAtual}</p>}

      <div className="nl-toolbar">
        <div className="nl-filter-pills" role="group" aria-label="Filtrar por leitura">
          {[
            { id: "todos", label: "Todos" },
            { id: "nao-lidas", label: "Sem ler" },
            { id: "lidas", label: "Lidos" },
          ].map((f) => (
            <button
              key={f.id}
              type="button"
              className={`nl-pill ${filtro === f.id ? "is-active" : ""}`}
              onClick={() => setFiltro(f.id)}
            >
              {f.label}
            </button>
          ))}
        </div>

        {nlNotif > 0 && (
          <button type="button" className="nl-link-btn" onClick={() => marcarLida(null, true)}>
            Marcar todas como lidas
          </button>
        )}
      </div>

      <div className={`nl-stage ${gaveta ? "has-drawer" : ""}`}>
        <section className="nl-panel">
          <div className="nl-panel-head">
            <h2>Notificações gerais ({notifFiltradas.length})</h2>
            <span className="nl-muted">{nlNotif} sem ler</span>
          </div>

          {loadNotif && !notificacoes.length ? (
            <p className="nl-empty">A carregar notificações...</p>
          ) : notifFiltradas.length === 0 ? (
            <p className="nl-empty">Sem notificações neste filtro.</p>
          ) : (
            <ul className="nl-feed">
              {notifFiltradas.map((n) => (
                <li key={n.id} className={`nl-row ${n.lida ? "is-read" : "is-unread"}`}>
                  <div className="nl-row-main">
                    <div className="nl-row-meta">
                      <span className={`nl-status-dot ${n.lida ? "read" : "unread"}`} />
                      <span className="nl-tag">{n.tipo || "sistema"}</span>
                      <strong>{n.titulo || "Notificação"}</strong>
                      <time>{formatarData(n.criada_em)}</time>
                    </div>
                    <p className="nl-row-text">{n.conteudo || "—"}</p>
                  </div>
                  <div className="nl-row-side">
                    {!n.lida && (
                      <button type="button" onClick={() => marcarLida(n.id)} className="nl-btn-check" title="Marcar como lida">
                        <LuCheckCheck />
                      </button>
                    )}
                  </div>
                </li>
              ))}
            </ul>
          )}
        </section>

        {gaveta === "alertas" && (
          <aside className="nl-drawer" aria-label="Alertas de mensagens">
            <div className="nl-drawer-head">
              <div>
                <span className="nl-drawer-kicker">ALERTAS</span>
                <h3>Mensagens recebidas ({alertasFiltrados.length})</h3>
              </div>
              <button type="button" className="nl-close" onClick={() => setGaveta(null)} aria-label="Fechar">
                <LuX />
              </button>
            </div>
            <ul className="nl-drawer-list">
              {alertasFiltrados.length === 0 ? (
                <p className="nl-empty">Sem alertas.</p>
              ) : (
                alertasFiltrados.map((a) => (
                  <li key={a.id} className="nl-card-item is-unread">
                    <div className="nl-card-top">
                      <strong>{a.remetente_nome || "Usuário"}</strong>
                      <time>{formatarData(a.criada_em)}</time>
                    </div>
                    <p>{a.conteudo}</p>
                  </li>
                ))
              )}
            </ul>
          </aside>
        )}

        {gaveta === "logs" && (
          <aside className="nl-drawer" aria-label="Logs">
            <div className="nl-drawer-head">
              <div>
                <span className="nl-drawer-kicker">AUDITORIA · B_LOGS</span>
                <h3>Logs ({logs.length})</h3>
              </div>
              <button type="button" className="nl-close" onClick={() => setGaveta(null)} aria-label="Fechar">
                <LuX />
              </button>
            </div>
            <ul className="nl-drawer-list">
              {logs.length === 0 ? (
                <p className="nl-empty">Sem logs.</p>
              ) : (
                logs.map((l) => (
                  <li key={l.id} className="nl-card-item is-read">
                    <div className="nl-card-top">
                      <strong>{l.acao}</strong>
                      <time>{formatarData(l.criado_em)}</time>
                    </div>
                    <p>
                      <code className="nl-code">{l.entidade}</code> #{l.entidade_id} · {l.usuario_nome || l.usuario_email || "Sistema"}
                    </p>
                  </li>
                ))
              )}
            </ul>
          </aside>
        )}
      </div>
    </div>
  );
}