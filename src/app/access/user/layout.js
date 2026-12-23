'use client';

import Link from "next/link";
import { BiGridAlt, BiChat } from "react-icons/bi";
import { GoPeople } from "react-icons/go";
import { MdPayment } from "react-icons/md";
import "../../styles/access2.css";
import { useAuthContext } from "@/componentes/geral/AuthContext";
import { useEffect } from "react";

const navs = [
  { nome: 'Overview', icon: <BiGridAlt />, link: '/dashboard/user' },
  { nome: 'Comunicar', icon: <BiChat />, link: '/dashboard/user/chat' },
  { nome: 'Créditos', icon: <MdPayment />, link: '/dashboard/user/pagamentos' },
  { nome: 'Perfil', icon: <GoPeople />, link: '/dashboard/user/me' },
];

export default function UserLayout({ children }) {
  const { pathname, darkTheme, recarregarUsuario } = useAuthContext();

  useEffect(()=>{
    recarregarUsuario().then((e)=>{
      if (!e){return 'Erro'};
    })
  }, [recarregarUsuario]);

  return (
    <section className="user-layout" data-user-theme={darkTheme}>
      <aside className="user-left">
        {navs.map((e, i) => (
          <Link href={e.link} key={i} className={`user-btn${pathname === e.link ? ' active' : ''}`}>
            {e.icon} <p>{e.nome}</p>
          </Link>
        ))}
      </aside>
      <main className="user-right">{children}</main>
    </section>
  );
}