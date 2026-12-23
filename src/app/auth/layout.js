'use client';

import Link from "next/link";
import { usePathname } from "next/navigation";
import { LuShieldCheck, LuSparkles } from "react-icons/lu";
import "../styles/auth.css";

const FALAS = {
    criar: {
        titulo: 'O SEU PRÓXIMO PASSO',
        main: 'Aprender começa com uma conta.',
        mini: 'Crie o seu espaço na Blingua e prepare-se para chegar mais longe, ao seu ritmo.',
        mens: 'Simples e seguro',
        mensagem: 'Confirmamos o seu email antes de começar.',
    },
    login: {
        titulo: 'BEM-VINDO DE VOLTA',
        main: 'O seu próximo passo começa aqui.',
        mini: 'Entre na sua conta e continue a aprender ao seu ritmo.',
        mens: 'A sua aprendizagem, sempre consigo',
        mensagem: 'Aceda aos seus módulos e continue de onde parou.',
    },
    forgot: {
        titulo: 'ESTAMOS AQUI PARA AJUDAR',
        main: 'Recupere o acesso à sua conta.',
        mini: 'Confirme o seu email e escolha uma nova palavra-passe para continuar a aprender.',
        mens: 'Recuperação segura',
        mensagem: 'Enviamos um código válido durante 10 minutos.',
    },
    access: {
        titulo: 'ÁREA PRIVADA',
        main: 'Equipa forte começa com bons líderes.',
        mini: 'Crie uma conta de owner para ajudar a gerir a plataforma Blingua em diferentes países.',
        mens: 'Registo protegido',
        mensagem: 'O código está válido durante 4 horas.',
    },
};

export default function AuthLayout({ children }) {
    const pathName = usePathname();
    const rotaAtual = pathName?.split('/').pop() ?? 'login';
    const f = FALAS[rotaAtual] ?? FALAS.login;

    return (
        <main className="auth">
            <div className="auth-layout">
                <aside className="auth-aside">
                    <Link className="brand" href="/">
                        <img className="logo" src="/bling_logo.png" alt="Blingua" />
                        <span>
                            <strong>Blingua</strong>
                            <small>Jornada de 1000 milhas. Dedique-se</small>
                        </span>
                    </Link>

                    <div className="auth-aside-copy">
                        <span className="auth-eyebrow">
                            <LuSparkles aria-hidden="true" /> {f.titulo}
                        </span>
                        <h1>{f.main}</h1>
                        <p>{f.mini}</p>
                        <div className="auth-promise">
                            <span className="auth-promise-icon">
                                <LuShieldCheck aria-hidden="true" />
                            </span>
                            <span>
                                <strong>{f.mens}</strong>
                                <small>{f.mensagem}</small>
                            </span>
                        </div>
                    </div>

                    <div className="auth-aside-footer">
                        <span>USFTECH</span>
                        <span className="auth-aside-dot" aria-hidden="true" />
                        <span>Aprenda ao seu ritmo</span>
                    </div>

                    <span className="auth-orbit auth-orbit-one" aria-hidden="true" />
                    <span className="auth-orbit auth-orbit-two" aria-hidden="true" />
                    <span className="auth-spark auth-spark-one" aria-hidden="true">✦</span>
                    <span className="auth-spark auth-spark-two" aria-hidden="true">✳</span>
                </aside>

                <aside className="auth-main">
                    <div className="auth-mobile-brand">
                        <Link className="auth-brand" href="/" aria-label="Blingua — início">
                            <img className="logo" src="/bling_logo.png" alt="Blingua" />
                        <span>
                            <strong>Blingua</strong>
                            <small>Jornada de 1000 milhas. Dedique-se</small>
                        </span>
                        </Link>
                        <span className="auth-mobile-tag">USFTECH</span>
                    </div>

                    {children}

                    <footer className="auth-footer">
                        © {new Date().getFullYear()} Blingua · Uma iniciativa USF-Tech
                    </footer>
                </aside>
            </div>
        </main>
    );
}