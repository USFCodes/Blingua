'use client';
import { create } from "zustand";
import { persist } from "zustand/middleware";

export const useUserInfo = create(
    persist((change)=>({
        user: null,
        userChanger: (user)=> user?.id && change({user}),
        userUpdate: (newUser)=> change((prev)=> ({user: {...(prev.user ?? {}), ...newUser}})),
        userLogout: ()=> change({user: null})
    }), {name: 'b_usuario'})
);

export const useLangs = create(
    persist((change)=> ({
        nLang: 'PT',
        nLangChanger: (nLang)=> change({nLang}),
        aLang: {codigo: 'EN', nome: 'English', variante: 'en-US'},
        aLangChanger: (aLang)=> change({aLang}),
    }), {name: 'b_userLangs'})
)

export const useProgress = create(
    persist((change)=>({
        uProg: null,
        uProgChanger: (uProg)=> uProg?.usuario_course_id && change({uProg}),
        uProgUpdate: (newProg)=> change((prev)=> ({uProg: {...(prev.uProg ?? {}), ...newProg}})),
        uProgClear: ()=> change({uProg: null})
    }), {name: 'b_userConfig'})
)
