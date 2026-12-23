"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { LuArrowRight, LuChevronDown, LuGlobe, LuGraduationCap } from "react-icons/lu";
import "../styles/levels.css";
import Nav from "@/componentes/geral/Nav";
import {Footer} from "@/componentes/geral/Foot";

const API_URL = process.env.NEXT_PUBLIC_API_URL;

export default function AllLevels() {
  const [linguas, setLinguas] = useState([]);
  const [niveis, setNiveis] = useState([]);
  const [linguaId, setLinguaId] = useState("");
  const [carregando, setCarregando] = useState(true);
  const [erro, setErro] = useState("");

  useEffect(() => {
    async function carregarDados() {
      setCarregando(true);
      setErro("");

      try {
        const [resLinguas, resNiveis] = await Promise.all([
          fetch(`${API_URL}/admins/obt-lingua`, { credentials: "include" }),
          fetch(`${API_URL}/admins/obt-niveis`, { credentials: "include" }),
        ]);

        const jsonLinguas = await resLinguas.json();
        const jsonNiveis = await resNiveis.json();

        const listaLinguas = jsonLinguas.success && Array.isArray(jsonLinguas.data) ? jsonLinguas.data : [];
        const listaNiveis = jsonNiveis.success && Array.isArray(jsonNiveis.data) ? jsonNiveis.data : [];

        setLinguas(listaLinguas);
        setNiveis(listaNiveis);

        if (listaLinguas.length > 0) { setLinguaId(listaLinguas[0].id); }
      } catch (e) {
        setErro("Erro ao carregar línguas e níveis: " + e.message);
      } finally {
        setCarregando(false);
      }
    }

    carregarDados();
  }, []);

  const linguaSelecionada = linguas.find((l) => l.id === linguaId) || null;
  const niveisFiltrados = niveis.filter((n) => n.lingua_id === linguaId);

  return (
    <main className="levels-page">
      <Nav light="light" />

      <section aria-labelledby="levels-title" className="levels-intro">
        <span className="levels-eyebrow">
          <LuGraduationCap aria-hidden="true" /> O SEU PERCURSO DE APRENDIZAGEM
        </span>

        <h1 id="levels-title"> Um nível de cada vez. <br /> {linguaSelecionada ? `${linguaSelecionada.nome} para a vida.` : "Aprendizagem para a vida."} </h1>
        <p> Escolha a língua de estudo e avance ao seu ritmo, do primeiro contacto até à fluência. </p>
        <div className="language-dropdown-wrap">
          <label htmlFor="select-lingua-estudo" className="language-dropdown-label"> <LuGlobe aria-hidden="true" /> Língua de estudo </label>
          <div className="language-dropdown-box">
            <select id="select-lingua-estudo" className="language-dropdown-select" value={linguaId} disabled={carregando || linguas.length === 0} onChange={(e) => setLinguaId(e.target.value)} >
              {linguas.length === 0 ? <option value=""> {carregando ? "A carregar línguas..." : "Sem línguas disponíveis"} </option>
                : linguas.map((lingua) => (
                  <option key={lingua.id} value={lingua.id}>
                    {lingua.nome} ({lingua.codigo})
                  </option>
                )
                )}
            </select>
            <LuChevronDown className="language-dropdown-chevron" aria-hidden="true" />
          </div>
        </div>
      </section>

      {erro && <p className="levels-error-text">{erro}</p>}

      <section aria-label="Níveis de aprendizagem" className="levels-journey">
        {carregando ? (
          <p className="levels-status-text">A carregar níveis...</p>
        ) : niveisFiltrados.length === 0 ? (
          <p className="levels-status-text">
            Nenhum nível disponível para{" "}
            {linguaSelecionada ? linguaSelecionada.nome : "esta língua"}.
          </p>
        ) : (
          <ol className="levels-steps">
            {niveisFiltrados.map((level, index) => {
              const disponivel = level.ativo === true;
              const levelClass = [
                "level-step",
                index % 2 === 0 ? "level-step-left" : "level-step-right",
                disponivel && "level-step-available",
              ]
                .filter(Boolean)
                .join(" ");

              return (
                <li className={levelClass} key={level.id || level.codigo}>
                  <div className="level-tab" aria-hidden="true">
                    <strong>{level.codigo}</strong>
                    <span>NÍVEL</span>
                  </div>

                  {disponivel ? (
                    <Link className="level-card" href={`/alllevels/allmodules?linguaId=${encodeURIComponent(linguaId)}&nivelId=${encodeURIComponent(level.id)}&level=${encodeURIComponent(level.codigo)}`}>
                      <span className="level-card-index"> ETAPA {String(level.ordem || index + 1).padStart(2, "0")} </span>
                      <h2>{level.nome}</h2>
                      <p>{level.descricao}</p>
                      <span className="level-card-action"> Explorar módulos <LuArrowRight aria-hidden="true" />
                      </span>
                    </Link>
                  ) : <article aria-label={`${level.codigo}: brevemente`} className="level-card level-card-soon">
                    <span className="level-card-index"> ETAPA {String(level.ordem || index + 1).padStart(2, "0")} </span>
                    <h2>{level.nome}</h2>
                    <p>{level.descricao}</p>
                    <span className="level-card-action">Brevemente</span>
                  </article>
                  }
                </li>);
            })}
          </ol>
        )}
      </section>
      <Footer />
    </main>
  );
}