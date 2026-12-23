"use client";

import Link from "next/link";
import { LuLayoutDashboard, LuLayers, LuFolderPlus, LuUsers, LuWallet, LuMessageCircle, LuBell} from "react-icons/lu";
import { CiLogout } from "react-icons/ci";
import { FcSettings } from "react-icons/fc";
import { useUserInfo } from "@/app/components/Zustand";
import { usePathname, useRouter } from "next/navigation";
import { useEffect } from "react";
import "../../styles/access.css";

const navs = [
  { label: "Overview", href: "/access/owner/overview", icon: <LuLayoutDashboard /> },
  { label: "LNMs", href: "/access/owner/lnms", icon: <LuLayers /> },
  { label: "LMNs +", href: "/access/owner/lnms+", icon: <LuFolderPlus /> },
  { label: "Usuários", href: "/access/owner/usuarios", icon: <LuUsers /> },
  { label: "Finanças", href: "/access/owner/financas", icon: <LuWallet /> },
  { label: "Chats", href: "/access/owner/chat", icon: <LuMessageCircle /> },
  { label: "Notificações", href: "/access/owner/notificacoes", icon: <LuBell /> },
];

export default function OwnerLayout({ children }) {
  const pathname = usePathname();
  const router = useRouter();
  const user = useUserInfo(e=> e.user)
  const logOut = useUserInfo(e=> e.userLogout);

  useEffect(() => {
    if (!user || user.perfil !== "owner") {
      router.replace('/auth/login');}
  }, [user, router]);

  async function fazLogout() {
    await logOut?.();
    router.replace('/auth/login');
  }

if (!user || user.perfil !== "owner") return <p>Esperá</p>;

  return (
    <section className="dashboard">

      <aside className="dash-left">
        <div className="left-cover">
          <div className="logo-box">
            <span className="name sobre500">OWNER // Paínel</span>
            <div className="logos"> <strong>Blng</strong> <span className="blingua" /> </div>
            <small>O Maior Paínel de Controlo</small>
          </div>
          <nav className="nav-bar" aria-label="Navegação do painel owner">
            {navs.map((e) => {
              return ( <Link key={e.href} href={e.href} className={`owner-nav-item ${pathname.includes(e.href) ? "is-active" : ""}`}                >
                  <span>{e.icon}</span>
                  <p>{e.label}</p>
                </Link>
              );
            })}
          </nav>
          <div className="footer-box" aria-label="Ações da conta">
            <Link href="/access/owner/configs/geral" className={`foot-btn config ${pathname.includes('config') ? "is-active" : ""}`} title="Configurações" > <FcSettings /> </Link>
            <div onClick={fazLogout} className="foot-btn logout" title="Logout" > <CiLogout /> </div>
          </div>

        </div>

      </aside>

      <div className="right-side">
        <main className="right-cover">{children}</main>
      </div>
    </section>
  );
}