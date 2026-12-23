'use client';
import { useRef } from "react";
import Link from "next/link";
import { useUserInfo } from "./Zustand";
import { BsPerson } from "react-icons/bs";
import { FiArrowUpRight, FiBookOpen, FiEdit3, FiTag } from "react-icons/fi";
import { BiSearch } from "react-icons/bi";
import { getText } from "@/utilities/lang";
import '../styles/navs.css'

export function Navbar({ light, nLang, langFocus, langFocusChanger, langChanger }) {
    const user = useUserInfo((e) => e.user);
    const text = getText(nLang, 'nav');

    const navs = [
        { label: text.lessons, desc: text.lessonsDesc, href: "/alllevels", icon: <FiBookOpen /> },
        { label: text.chats, desc: text.chatsDesc, href: "/alllevels/allmodules", icon: <FiEdit3 /> },
        { label: text.about, desc: text.aboutDesc, href: "/tag", icon: <FiTag /> },
    ];

    const menuRef = useRef(null);
    const fecharMenu = () => {
        if (menuRef.current) menuRef.current.checked = false;
    };


    return (
        <nav className={light ? "light" : ""}>
            <aside className="nav">
                <div className="nav-cover">
                    <Link className="brand" href="/">
                        <img className="logo" src="/bling_logo.png" alt="Blingua" />
                        <span>
                            <strong>Blingua</strong>
                            <small>...{text.subLogo}...</small>
                        </span>
                    </Link>

                    <nav className="navs-cover sobre800">
                        {navs.map((e, i) => (
                            <Link href={e.href} key={i} className="navs">
                                <span className="navs-dot" />
                                <span className="navs-text">{e.label}</span>
                            </Link>
                        ))}
                    </nav>

                    <div className="proceed-cover sobre800">
                        <div className="navs-tools">
                            <label htmlFor="search-check" className="tool-btn" aria-label={text.searchLabel}>
                                <BiSearch size={17} />
                            </label>
                            <span className="tool-divider" />

                            <div className="tool-btn lang-wrap">
                                <select className="lang-select" aria-label="Language" value={nLang} onFocus={langFocusChanger} onChange={(e) => langChanger(e.target.value)} >
                                    {langFocus.map((e, i) => ( <option key={i} value={e}>{e}</option> ))} </select>
                            </div>

                            <span className="tool-divider" />
                            <Link href={user ? `/access/${user.perfil}/overview` : "/auth/login"} className="tool-btn" title={text.accountTitle}>
                                {user ? ( <div className="usercover">
                                        <img src={user?.foto} alt={user?.nome || ""} />
                                    </div>
                                ) : <BsPerson size={17} /> }
                            </Link>
                        </div>

                        <Link className="proceed" href="/alllevels">
                            <span>{user ? text.resume : text.start}</span> <FiArrowUpRight />
                        </Link>
                    </div>
                </div>
            </aside>

            {/* Pesquisa logo abaixo da Nav */}
            <input type="checkbox" id="search-check" className="checkbox" />
            <label htmlFor="search-check" className="search-backdrop" aria-hidden="true" />
            <div className="search-modal" role="dialog" aria-label={text.searchLabel}>
                <div className="search-modal-box">
                    <BiSearch size={20} className="search-modal-icon" />
                    <input type="search" placeholder={text.searchPlaceholder} className="search-modal-input" />
                </div>
            </div>

            {/* Menu Mobile com useRef */}
            <input ref={menuRef} type="checkbox" id="checkbox" className="checkbox" />
            <label htmlFor="checkbox" className="overlay" aria-hidden="true" />
            <label htmlFor="checkbox" className="label-hamburger sob800" aria-label={text.menuAria}>
                <span className="hamburger"><span /><span /><span /></span>
            </label>

            <aside className="nav-large" aria-label={text.drawerAria}>
                <div className="drawer-top">
                    <label className="drawer-brand">
                        <span className="brand-badge" />
                        <select className="drawer-lang-select" value={nLang} onFocus={langFocusChanger} onChange={(e) => langChanger(e.target.value)} >
                            {langFocus.map((e, i) => (
                                <option key={i} value={e}>{e}</option>
                            ))}
                        </select>
                    </label>
                </div>

                <div className="drawer-body">
                    <p className="drawer-section-title">{text.drawerTitle}</p>
                    <ul className="drawer-grid">
                        {navs.map((e, i) => (
                            <Link href={e.href} key={i} className="drawer-card" onClick={fecharMenu}>
                                <span className="card-icon">{e.icon}</span>
                                <span className="card-info">
                                    <strong>{e.label}</strong>
                                    <span>{e.desc}</span>
                                </span>
                            </Link>
                        ))}

                        <Link href={user ? `/access/${user.perfil}/overview` : "/auth/login"} className="drawer-card" onClick={fecharMenu}>
                            <span className="card-icon">
                                {user?.foto ? (
                                    <span className="usercover">
                                        <img src={user.foto} alt={user?.nome || ""} />
                                    </span>
                                ) : (
                                    <BsPerson size={18} />
                                )}
                            </span>
                            <span className="card-info">
                                <strong>{text.accountTitle}</strong>
                                <span>{user?.nome || text.accountTitle}</span>
                            </span>
                        </Link>
                    </ul>
                </div>

                <div className="drawer-bottom">
                    <div className="drawer-controls">
                        <label htmlFor="search-check" onClick={fecharMenu} className="drawer-control-btn drawer-search-full">
                            <BiSearch size={18} /> <span>{text.searchLabel}</span>
                        </label>
                    </div>

                    <Link href="/apply" className="proceed drawer-cta" onClick={fecharMenu}>
                        <span>{user ? text.runAgain : text.startNow}</span> <FiArrowUpRight size={18} />
                    </Link>
                </div>
            </aside>
        </nav>
    );
}