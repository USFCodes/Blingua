'use client'

import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import {
  ResponsiveContainer,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  Tooltip,
  CartesianGrid,
} from 'recharts';
import {
  BiBookOpen,
  BiTrophy,
  BiWallet,
  BiTimeFive,
  BiPlay,
  BiCheckCircle,
  BiTrendingUp,
  BiTrendingDown,
  BiGlobe,
  BiMedal,
} from 'react-icons/bi';

// 1. Dados dos 4 Cards Principais
const statsCards = [
  {
    titulo: 'Módulos Concluídos',
    valor: '14 / 20',
    detalhe: '+2 esta semana',
    icon: <BiBookOpen />,
  },
  {
    titulo: 'Média Geral',
    valor: '17.8 / 20',
    detalhe: 'Top 5% da turma',
    icon: <BiTrophy />,
  },
  {
    titulo: 'Créditos Disponíveis',
    valor: '1.450 CR',
    detalhe: '+250 CR ganhos',
    icon: <BiWallet />,
  },
  {
    titulo: 'Ranking Global',
    valor: '#4º Lugar',
    detalhe: '2.840 XP acumulados',
    icon: <BiMedal />,
  },
];

// 2. Dados do Recharts (Participação Mensal)
const participacaoMensal = [
  { mes: 'Jul', horas: 18, aulas: 12 },
  { mes: 'Ago', horas: 26, aulas: 19 },
  { mes: 'Set', horas: 22, aulas: 15 },
  { mes: 'Out', horas: 34, aulas: 24 },
  { mes: 'Nov', horas: 31, aulas: 22 },
  { mes: 'Dez', horas: 42, aulas: 29 },
];

// 3. Regiões dos Alunos no Mundo (Coordenadas no mapa SVG)
const regioesMundo = [
  { id: 'gw', pais: 'Guiné-Bissau', alunos: 420, x: 455, y: 215, destaque: true },
  { id: 'pt', pais: 'Portugal', alunos: 385, x: 465, y: 145 },
  { id: 'br', pais: 'Brasil', alunos: 610, x: 335, y: 275 },
  { id: 'ao', pais: 'Angola', alunos: 290, x: 515, y: 270 },
  { id: 'cv', pais: 'Cabo Verde', alunos: 180, x: 428, y: 198 },
  { id: 'us', pais: 'Estados Unidos', alunos: 145, x: 225, y: 150 },
];

// 4. Módulos (Abas: Em Progresso vs Concluídos & Notas)
const modulosData = [
  {
    id: 1,
    titulo: 'Fundamentos de Arquitetura Web',
    progresso: 100,
    nota: '18.5',
    status: 'concluido',
    link: '/modulos/arquitetura-web',
  },
  {
    id: 2,
    titulo: 'React & Next.js na Prática',
    progresso: 100,
    nota: '19.0',
    status: 'concluido',
    link: '/modulos/nextjs-pratica',
  },
  {
    id: 3,
    titulo: 'Bases de Dados & APIs Escaláveis',
    progresso: 68,
    nota: '—',
    status: 'andamento',
    link: '/modulos/apis-escalaveis',
  },
  {
    id: 4,
    titulo: 'UI Design & Glassmorphism Avançado',
    progresso: 35,
    nota: '—',
    status: 'andamento',
    link: '/modulos/ui-glassmorphism',
  },
];

// 5. Ranking de Alunos
const topAlunos = [
  { pos: 1, nome: 'Amina Baldé', pais: 'GW', xp: '3.420 XP', avatar: 'AB' },
  { pos: 2, nome: 'Lucas Mendes', pais: 'PT', xp: '3.190 XP', avatar: 'LM' },
  { pos: 3, nome: 'Carla Silva', pais: 'BR', xp: '2.980 XP', avatar: 'CS' },
  { pos: 4, nome: 'Você (Aluno)', pais: 'GW', xp: '2.840 XP', avatar: 'VC', isMe: true },
  { pos: 5, nome: 'Dário Gomes', pais: 'CV', xp: '2.610 XP', avatar: 'DG' },
];

// 6. Histórico de Créditos (Ganhos & Gastos)
const historicoCreditos = [
  { id: 1, desc: 'Bónus Módulo Concluído (Next.js)', data: 'Hoje, 14:20', valor: '+150 CR', tipo: 'ganho' },
  { id: 2, desc: 'Desbloqueio Mentoria Ao Vivo', data: 'Ontem, 19:05', valor: '-80 CR', tipo: 'gasto' },
  { id: 3, desc: 'Sequência de 7 Dias de Estudo', data: '05 Dez', valor: '+100 CR', tipo: 'ganho' },
  { id: 4, desc: 'Material Extra & Templates UI', data: '02 Dez', valor: '-45 CR', tipo: 'gasto' },
  { id: 5, desc: 'Desafio Semanal Top 5', data: '28 Nov', valor: '+200 CR', tipo: 'ganho' },
];

// Tooltip customizado do Recharts com vidro esmeralda
const CustomTooltip = ({ active, payload, label }) => {
  if (!active || !payload?.length) return null;
  return (
    <div className="glass-tooltip">
      <p className="tooltip-mes">{label}</p>
      <span>{payload[0].value}h estudadas</span>
      <small>{payload[0].payload.aulas} aulas concluídas</small>
    </div>
  );
};

export default function UserOverviewPage() {
  const [abaModulo, setAbaModulo] = useState('todos');
  const [paisAtivo, setPaisAtivo] = useState(regioesMundo[0]);
  const [ultimaAulaHref, setUltimaAulaHref] = useState('');
  const [carregandoUltimaAula, setCarregandoUltimaAula] = useState(Boolean(API_URL));
  const [erroUltimaAula, setErroUltimaAula] = useState(
    API_URL ? '' : 'A ligação à API não está configurada.'
  );

  const modulosFiltrados = modulosData.filter((m) =>
    abaModulo === 'todos' ? true : m.status === abaModulo
  );

  useEffect(() => {
    if (!API_URL) return;

    const controller = new AbortController();
    async function carregarUltimaAula() {
      try {
        const resposta = await fetch(`${API_URL}/usuarios/me`, {
          credentials: 'include',
          signal: controller.signal,
        });
        const json = await resposta.json();
        if (!resposta.ok || !json.success || !json.data) {
          throw new Error(json.message || 'Não foi possível carregar o seu progresso.');
        }

        const perfil = json.data;
        const temUltimaLicao = perfil.ultima_licao_id && perfil.ultima_licao_modulo_id;
        const moduloId = temUltimaLicao
          ? perfil.ultima_licao_modulo_id
          : perfil.modulo_atual_id;
        const nivelId = temUltimaLicao
          ? perfil.ultima_licao_nivel_id
          : perfil.nivel_atual_id;
        const linguaId = temUltimaLicao
          ? perfil.ultima_licao_lingua_id
          : perfil.lingua_atual_id;

        if (!moduloId || !nivelId || !linguaId) {
          throw new Error('Ainda não há uma aula disponível para continuar.');
        }

        const parametros = new URLSearchParams({
          moduloId: String(moduloId),
          nivelId: String(nivelId),
          linguaId: String(linguaId),
        });
        if (temUltimaLicao) parametros.set('licaoId', String(perfil.ultima_licao_id));
        setUltimaAulaHref(`/alllevels/allmodules/classes?${parametros.toString()}`);
        setErroUltimaAula('');
      } catch (erro) {
        if (!controller.signal.aborted) {
          setErroUltimaAula(erro.message || 'Não foi possível localizar a última aula.');
        }
      } finally {
        if (!controller.signal.aborted) setCarregandoUltimaAula(false);
      }
    }

    carregarUltimaAula();
    return () => controller.abort();
  }, []);

  return (
    <div className="overview-container">
      {/* Cabeçalho de Boas-vindas */}
      <header className="overview-header">
        <div>
          <h1>Olá, Bem-vindo de volta</h1>
          <p>Acompanhe o seu progresso, notas, ranking global e créditos.</p>
        </div>
        <div className="overview-continue">
          {ultimaAulaHref ? (
            <Link href={ultimaAulaHref} className="btn-continuar-top">
              <BiPlay /> Continuar Última Aula
            </Link>
          ) : (
            <button type="button" className="btn-continuar-top" disabled aria-busy={carregandoUltimaAula}>
              <BiPlay /> {carregandoUltimaAula ? 'A localizar última aula...' : 'Continuar Última Aula'}
            </button>
          )}
          {erroUltimaAula && <p className="continuar-ultima-aula-erro" role="alert">{erroUltimaAula}</p>}
        </div>
      </header>

      {/* 1. As 4 Caixas Principais */}
      <section className="stats-grid">
        {statsCards.map((card, i) => (
          <article key={i} className="glass-card stat-card">
            <div className="stat-icon">{card.icon}</div>
            <div className="stat-info">
              <span>{card.titulo}</span>
              <h2>{card.valor}</h2>
              <small>{card.detalhe}</small>
            </div>
          </article>
        ))}
      </section>

      {/* 2. Linha Central: Mapa Global + Gráfico Recharts */}
      <section className="charts-grid">
        {/* Mapa dos Usuários no Mundo */}
        <article className="glass-card map-card">
          <div className="card-head">
            <div>
              <h3><BiGlobe /> Alunos pelo Mundo</h3>
              <p>Comunidade ativa em 6 países principais</p>
            </div>
            <div className="pais-badge">
              <strong>{paisAtivo.pais}</strong>
              <span>{paisAtivo.alunos} alunos</span>
            </div>
          </div>

          <div className="world-map-box">
            <svg viewBox="0 0 800 380" className="world-svg">
              {/* Silhueta minimalista estilizada dos continentes */}
              <g className="continents-shape">
                {/* América do Norte */}
                <path d="M110,95 L235,85 L275,145 L225,195 L165,185 L125,140 Z" />
                {/* América do Sul */}
                <path d="M275,225 L345,235 L365,305 L315,355 L285,310 Z" />
                {/* Europa */}
                <path d="M435,90 L535,85 L550,145 L455,155 L440,125 Z" />
                {/* África */}
                <path d="M440,175 L535,175 L565,245 L520,325 L475,285 L440,225 Z" />
                {/* Ásia */}
                <path d="M555,95 L705,105 L725,195 L635,215 L565,175 Z" />
                {/* Oceania */}
                <path d="M645,265 L720,265 L730,315 L655,320 Z" />
              </g>

              {/* Pontos Pulsantes dos Alunos */}
              {regioesMundo.map((reg) => {
                const isSelected = paisAtivo.id === reg.id;
                return (
                  <g
                    key={reg.id}
                    className={`map-pin ${isSelected ? 'selected' : ''}`}
                    onMouseEnter={() => setPaisAtivo(reg)}
                    onClick={() => setPaisAtivo(reg)}
                  >
                    <circle cx={reg.x} cy={reg.y} r={isSelected ? 16 : 11} className="pin-pulse" />
                    <circle cx={reg.x} cy={reg.y} r={isSelected ? 6 : 4.5} className="pin-core" />
                  </g>
                );
              })}
            </svg>
          </div>
        </article>

        {/* Gráfico Suave de Participações no Mês (Recharts) */}
        <article className="glass-card chart-card">
          <div className="card-head">
            <div>
              <h3><BiTimeFive /> Participações no Mês</h3>
              <p>Horas de estudo e aulas concluídas</p>
            </div>
            <span className="pill-growth">+24% este mês</span>
          </div>

          <div className="recharts-wrapper">
            <ResponsiveContainer width="100%" height={235}>
              <BarChart data={participacaoMensal} margin={{ top: 10, right: 8, left: -24, bottom: 0 }}>
                <defs>
                  <linearGradient id="emeraldBar" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="0%" stopColor="#6ee7b7" stopOpacity={0.95} />
                    <stop offset="100%" stopColor="#059669" stopOpacity={0.35} />
                  </linearGradient>
                </defs>
                <CartesianGrid strokeDasharray="3 3" stroke="rgba(110, 231, 183, 0.08)" vertical={false} />
                <XAxis
                  dataKey="mes"
                  axisLine={false}
                  tickLine={false}
                  tick={{ fill: '#86a898', fontSize: 12 }}
                />
                <YAxis
                  axisLine={false}
                  tickLine={false}
                  tick={{ fill: '#86a898', fontSize: 12 }}
                />
                <Tooltip content={<CustomTooltip />} cursor={{ fill: 'rgba(16, 185, 129, 0.08)', radius: 12 }} />
                <Bar
                  dataKey="horas"
                  fill="url(#emeraldBar)"
                  radius={[12, 12, 6, 6]}
                  barSize={28}
                />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </article>
      </section>

      {/* 3. Módulos (Notas, Concluídos e Continuar) */}
      <section className="glass-card modules-section">
        <div className="card-head">
          <div>
            <h3>Meus Módulos & Notas</h3>
            <p>Reveja as suas notas finais ou retome de onde parou</p>
          </div>

          <div className="tabs-pill">
            <button
              className={abaModulo === 'todos' ? 'active' : ''}
              onClick={() => setAbaModulo('todos')}
            >
              Todos
            </button>
            <button
              className={abaModulo === 'concluido' ? 'active' : ''}
              onClick={() => setAbaModulo('concluido')}
            >
              Concluídos & Notas
            </button>
            <button
              className={abaModulo === 'andamento' ? 'active' : ''}
              onClick={() => setAbaModulo('andamento')}
            >
              Em Curso
            </button>
          </div>
        </div>

        <div className="modules-grid">
          {modulosFiltrados.map((mod) => (
            <div key={mod.id} className="module-item">
              <div className="module-top">
                <span className={`status-tag ${mod.status}`}>
                  {mod.status === 'concluido' ? <><BiCheckCircle /> Concluído</> : 'Em andamento'}
                </span>
                {mod.status === 'concluido' && (
                  <span className="grade-badge">Nota: <strong>{mod.nota}</strong></span>
                )}
              </div>

              <h4>{mod.titulo}</h4>

              <div className="progress-track">
                <div className="progress-fill" style={{ width: `${mod.progresso}%` }} />
              </div>

              <div className="module-footer">
                <span>{mod.progresso}% completo</span>
                <Link href={mod.link} className="module-action">
                  {mod.status === 'concluido' ? 'Rever Módulo' : 'Continuar'} <BiPlay />
                </Link>
              </div>
            </div>
          ))}
        </div>
      </section>

      {/* 4. Base: Ranking de Alunos + Movimentação de Créditos */}
      <section className="bottom-grid">
        {/* Lista dos Alunos Mais Rankeados */}
        <article className="glass-card">
          <div className="card-head">
            <div>
              <h3><BiTrophy /> Alunos Mais Rankeados</h3>
              <p>Classificação geral por pontos de experiência</p>
            </div>
          </div>

          <div className="clean-list">
            {topAlunos.map((aluno) => (
              <div key={aluno.pos} className={`list-row ${aluno.isMe ? 'highlight-me' : ''}`}>
                <div className="row-left">
                  <span className={`rank-num top-${aluno.pos}`}>#{aluno.pos}</span>
                  <div className="avatar-circle">{aluno.avatar}</div>
                  <div>
                    <strong>{aluno.nome}</strong>
                    <small>Região: {aluno.pais}</small>
                  </div>
                </div>
                <span className="xp-tag">{aluno.xp}</span>
              </div>
            ))}
          </div>
        </article>

        {/* Lista de Gastos e Novos Créditos Ganhos */}
        <article className="glass-card">
          <div className="card-head">
            <div>
              <h3><BiWallet /> Créditos Ganhos & Gastos</h3>
              <p>Últimas movimentações da sua carteira</p>
            </div>
          </div>

          <div className="clean-list">
            {historicoCreditos.map((item) => (
              <div key={item.id} className="list-row">
                <div className="row-left">
                  <div className={`credit-icon ${item.tipo}`}>
                    {item.tipo === 'ganho' ? <BiTrendingUp /> : <BiTrendingDown />}
                  </div>
                  <div>
                    <strong>{item.desc}</strong>
                    <small>{item.data}</small>
                  </div>
                </div>
                <span className={`credit-amount ${item.tipo}`}>{item.valor}</span>
              </div>
            ))}
          </div>
        </article>
      </section>
    </div>
  );
}