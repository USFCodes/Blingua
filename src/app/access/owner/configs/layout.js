"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import useSWR from "swr";
import {
  BiCalendar,
  BiCog,
  BiGlobe,
  BiRefresh,
  BiShieldQuarter,
  BiUserCircle,
} from "react-icons/bi";
import { useUserInfo } from "../../../components/Zustand";
import { ownerFetcher } from "../../../components/Fetcher";

const navs = [
  {
    nome: "Sistema",
    descricao: "Anos, saldo, chat e avisos",
    icon: <BiCog />,
    link: "/access/owner/config/sistema",
  },
];

const SWR_OPTS = {
  revalidateOnFocus: false,
  revalidateOnReconnect: false,
  refreshInterval: 0,
  shouldRetryOnError: false,
  dedupingInterval: 120_000,
};

export default function ConfigLayout({ children }) {
  const pathname = usePathname();
  const router = useRouter();
  const user = useUserInfo((s) => s.user);

  const { data: central, error: errCentral, isValidating, mutate: recarregarCentral } = useSWR(
    user?.perfil === "owner" ? "/config/config/central" : null,
    ownerFetcher,
    SWR_OPTS
  );

  const { data: anos = [], mutate: recarregarAnos } = useSWR(
    user?.perfil === "owner" ? "/config/anos" : null,
    ownerFetcher,
    SWR_OPTS
  );

  const { data: paises = [], mutate: recarregarPaises } = useSWR(
    user?.perfil === "owner" ? "/owner1/paises" : null,
    ownerFetcher,
    SWR_OPTS
  );

  if (errCentral?.status === 401) {
    router.replace("/auth/login");
    return null;
  }

  function atualizarTudo() {
    recarregarCentral();
    recarregarAnos();
    recarregarPaises();
  }

  const anoAtivo = anos.find((a) => a.ativo)?.ano || central?.ano_letivo_label || "—";

  return (
    <section className="ocfg-shell">
      <header className="ocfg-dashboard-header">
        <div className="ocfg-top-head">
          <div>
            <h1 className="ocfg-title">Configurações do Blingua</h1>
            <p className="ocfg-sub">Gestão central da plataforma e dos anos letivos.</p>
          </div>

          <div className="ocfg-dashboard-actions">
            <button
              type="button"
              className="ocfg-btn-ghost"
              onClick={atualizarTudo}
              disabled={isValidating}
            >
              <BiRefresh className={isValidating ? "ocfg-refreshing" : ""} />
              <span>{isValidating ? "A atualizar..." : "Atualizar"}</span>
            </button>

            <div className="ocfg-account-card">
              <span className="ocfg-account-icon"><BiUserCircle /></span>
              <span className="ocfg-account-copy">
                <strong>{user?.nome || "Owner"}</strong>
                <small>Conta de administração</small>
              </span>
              <BiShieldQuarter className="ocfg-account-shield" />
            </div>
          </div>
        </div>
      </header>

      <section className="ocfg-summary-grid" aria-label="Resumo das configurações">
        <article className="ocfg-summary-card">
          <span className="ocfg-summary-icon is-blue"><BiCalendar /></span>
          <span className="ocfg-summary-copy">
            <small>Ano ativo (b_anos)</small>
            <strong>{anoAtivo}</strong>
          </span>
        </article>

        <article className="ocfg-summary-card">
          <span className="ocfg-summary-icon is-orange"><BiGlobe /></span>
          <span className="ocfg-summary-copy">
            <small>Países registados</small>
            <strong>{Array.isArray(paises) ? paises.length : "—"}</strong>
          </span>
        </article>

        <article className="ocfg-summary-card">
          <span className="ocfg-summary-icon is-green"><BiCog /></span>
          <span className="ocfg-summary-copy">
            <small>Configuração central</small>
            <strong>{central ? "Ativa" : "Pendente"}</strong>
          </span>
        </article>
      </section>

      {errCentral && (
        <p className="ocfg-msg-err" role="alert">
          {errCentral.message || "Não foi possível carregar o resumo das configurações."}
        </p>
      )}

      <div className="ocfg-layout">
        <aside className="ocfg-panel ocfg-menu" aria-label="Navegação das configurações">
          <div className="ocfg-menu-title">
            <BiCog />
            <span>
              <strong>Centro de controlo</strong>
              <small>Blingua</small>
            </span>
          </div>

          <nav className="ocfg-nav-list">
            {navs.map((item) => {
              const ativa = pathname === item.link || pathname?.startsWith(`${item.link}/`);
              return (
                <Link
                  key={item.link}
                  href={item.link}
                  className={`ocfg-nav-btn${ativa ? " is-active" : ""}`}
                >
                  <span className="ocfg-nav-icon">{item.icon}</span>
                  <span className="ocfg-nav-copy">
                    <strong>{item.nome}</strong>
                    <small>{item.descricao}</small>
                  </span>
                  {ativa && <span className="ocfg-nav-indicator" />}
                </Link>
              );
            })}
          </nav>
        </aside>

        <main className="ocfg-main">{children}</main>
      </div>
    </section>
  );
}