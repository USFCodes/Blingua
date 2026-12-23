const express = require('express');
const router = express.Router();
const nodemailer = require('nodemailer');
const db = require('../config/db');
const crypto = require('crypto');
const { OAuth2Client } = require('google-auth-library');
const multer = require('multer');
const { xratelimit, enviaOTP, passHasher, verifyFunction, initialSaldo } = require('../services/acctservice');
const AuthMiddleWare = require('../config/middleware');
const { uploadFoto, deleteFoto } = require('../services/fotoService');

router.get('/test', async (req, res) => {
    res.status(200).json({ success: true, message: 'Testo com sucesso' });
})

// 1. LOGIN GERAL (email)
router.post('/login-email', xratelimit, async (req, res) => {
    try {
        const { email, pass } = req.body;
        if (!email || !pass) { return res.status(401).json({ success: false, message: 'Email ou pass estão a faltar' }) };
        const userExiste = await db.query('select * from usuarios where email=$1', [email]);
        const user = userExiste.rows[0];
        if (!user) { return res.status(400).json({ success: false, message: 'Conta não existe' }); }
        if (!user.ativo) { return res.status(400).json({ success: false, message: 'A conta está suspenso! Toque no apoio de clientes' }); }
        const verificarPass = await verifyFunction(user.senha_hash, pass);
        if (!verificarPass) { return res.status(401).json({ success: false, message: 'Senha incorreto' }) };
        await db.query("delete from usuarios_sessoes where sess->>'userId' = $1::text", [user.id]);

        req.session.userId = user.id;
        req.session.userCargo = user.perfil
        res.status(200).json({ success: true, message: 'Login efetuado com sucesso', user: { id: user.id, perfil: user.perfil, email: email, nome: user.nome, pais: user.pais_id, phone: user.phone, foto: user.foto }, });
    } catch (e) {
        res.status(500).json({ success: false, message: 'Não foi possível iniciar sessão' });
    }
})

// 2. GOOGLE GERAL (email)
router.post('/login-google', xratelimit, async (req, res) => {
    try {
        const { token } = req.body;
        const oauth = new OAuth2Client(process.env.OAUTH2CLIENT);
        const oauthVerify = await oauth.verifyIdToken({ idToken: token, audience: process.env.OAUTH2CLIENT });
        const payloads = oauthVerify.getPayload();
        const email = payloads.email;
        const nome = payloads.given_name;
        const foto = payloads.picture;
        let saldo;

        const userExiste = await db.query('select * from usuarios where email=$1', [email]);
        let user = userExiste.rows[0];
        if (!user) {
            const novoUsuario = await db.query(`insert into usuarios (nome, email, foto, perfil, ativo, criado_em) values($1, $2, $3, 'aluno', true, now()) returning *`, [nome, email, foto]);
            user = novoUsuario.rows[0];
            saldo = await initialSaldo(user.id);
        } else {
            if (!user.ativo) {return res.status(400).json({ success: false, message: 'A conta está suspensa! Toque no apoio de clientes' });}
            await db.query("delete from usuarios_sessoes where sess->>'userId' = $1::text", [user.id]);
        }
        req.session.userId = user.id;
        req.session.userCargo = user.perfil
        res.status(200).json({ success: true, message: 'Login efetuado com sucesso', user: { id: user.id, perfil: user.perfil, email: email, nome: user.nome, pais: user.pais_id, phone: user.phone, foto: user.foto, saldoAtual: saldo }, });
    } catch (e) {
        res.status(500).json({ success: false, message: 'Não foi possível iniciar sessão' });
    }
})

// 3. CADASTRAR USUARIO
router.post('/envia-otp', xratelimit, async (req, res) => {
    try {
        const { email } = req.body;
        if (!email) return res.status(400).json({ success: false, message: 'Informações incompleto!' });
        const verificar = await db.query('select * from usuarios where email=$1', [email]);
        if (verificar) {
            const dados = verificar.rows[0];
            if (dados && !dados.ativo) return res.status(400).json({ success: false, message: 'Conta bloqueado! Entre em contato conosco a help@y2tech.com' });
            if (dados && dados.otp_expira_em > new Date()) return res.status(400).json({ success: true, message: `Ainda tem ${new Date(dados.otp_expira_em) - new Date()}. Use o codigo enviado!` });
            if (dados && dados.senha_hash) return res.status(400).json({ success: false, message: 'Conta já confirmado! Faça login com sua email ou google' });
        }
        const transport = nodemailer.createTransport({
            auth: { pass: process.env.MAILPASS, user: process.env.MAILUSER },
            service: 'gmail'
        })
        const { otpForm, otp, otpExpiry } = enviaOTP();
        await transport.sendMail({
            from: process.env.MAILUSER,
            to: email,
            html: otpForm
        })
        await db.query('insert into usuarios (email, otp_hash, otp_expira_em, ativo, criado_em) values ($1, $2, $3, false, now())', [email, otp, otpExpiry]);
        return res.status(200).json({ success: true, message: 'OTP enviado' })
    } catch (e) {
        return res.status(500).json({ success: false, message: 'Erro Blingua: ' + e.message });
    }
})

// 4. COMPLETAR CADASTRO PARA USUARIO
router.put('/completar-reg', xratelimit, async (req, res) => {
    try {
        const { id, nomeusuario, pais_id, phone, otp } = req.body;
        if (!id || !otp || !pais_id || !phone || !nomeusuario) return res.status(400).json({ success: false, message: 'Informações incompleto!' });
        const verificar = await db.query('select * from usuarios where id=$1', [id]);
        const usuario = verificar.rows[0];
        if (!usuario) return res.status(400).json({ success: false, message: 'Por favor, reinicie o processo' });
        if (usuario.otp_expira_em < new Date()) return res.status(400).json({ success: false, message: 'OTP expirou' });
        if (usuario.otp_hash != otp) return res.status(400).json({ success: false, message: 'OTP incorreto, verifique mais uma vez' });
        const password = phone.slice(-7);
        const passhashed = await passHasher(password);
        const voltar = await db.query(`update usuarios set nome=$1, pais_id=$2, phone=$3, senha_hash=$4, otp_hash=null, otp_expira_em=null, perfil='aluno', ativo=true, criado_em=now() where id= $5 returning id, nome, email, senha_hash`, [nomeusuario, pais_id, phone, passhashed, id]);
        const dadosDeVoltar = voltar.rows[0];
        const saldo = await initialSaldo(dadosDeVoltar.id);
        return res.status(200).json({ success: true, message: 'Conta aberto com sucesso', dados: { nome: dadosDeVoltar.nome, email: dadosDeVoltar.email, senha: password, saldoAtual: saldo } })
    } catch (e) {
        return res.status(500).json({ success: false, message: 'Erro Blingua: ' + e.message });
    }
})

// 6. CADASTRAR ADMIN
router.get('/criar-admin', xratelimit, async (req, res) => {
    try {
        const { email, phone, token } = req.query;
        if (!email || !phone || !token) return res.status(400).json({ success: false, message: 'Informações incompleto!' });
        const verificar = await db.query('select * from usuarios where email=$1', [email]);
        const user = verificar.rows[0];
        if (!user) return res.status(400).json({ success: false, message: 'Acesso Negado' });
        if (user && !user.ativo) return res.status(400).json({ success: false, message: 'Conta bloqueado! Entre em contato conosco a help@y2tech.com' });
        if (user && user.otp_expira_em < new Date()) return res.status(400).json({ success: false, message: 'Accesso expirou, peça novo!' });
        if (user && user.senha_hash) return res.status(400).json({ success: false, message: 'Conta já confirmado! Faça login com sua email ou google' });
        const password = phone.slice(-7);
        const hashedPass = await passHasher(password);
        const dadosDeVoltar = await db.query(`update usuarios set senha_hash=$1, otp_hash=null, otp_expira_em=null, perfil='admin', ativo=true, criado_em=now() where email=$2 returning email`, [hashedPass, email]);
        return res.status(200).json({ success: true, message: 'Conta aberto com sucesso', dados: { email: dadosDeVoltar.rows[0].email, senha: password } })
    } catch (e) {
        return res.status(500).json({ success: false, message: 'Erro Blingua: ' + e.message });
    }
})

// 7. CADASTRAR O OWNER
router.get('/criar-owner', xratelimit, async (req, res) => {
    try {
        const { nome, apelido, email, phone } = req.query;
        if (!nome || !apelido || !email || !phone) return res.status(400).json({ success: false, message: 'Informações incompleto!' });
        const verificar = await db.query('select * from usuarios where email=$1', [email]);
        if (verificar) {
            const dados = verificar.rows[0];
            if (dados && !dados.ativo) return res.status(400).json({ success: false, message: 'Conta bloqueado! Entre em contato conosco a help@y2tech.com' });
            if (dados && dados.otp_expira_em > new Date()) return res.status(400).json({ success: true, message: `Ainda tem ${new Date(dados.otp_expira_em) - new Date()}. Use o codigo enviado!` });
            if (dados && dados.senha_hash) return res.status(400).json({ success: false, message: 'Conta já confirmado! Faça login com sua email ou google' });
        }
        const transport = nodemailer.createTransport({
            auth: { pass: process.env.MAILPASS, user: process.env.MAILUSER },
            service: 'gmail'
        })
        const { otpForm, otp, otpExpiry } = enviaOTP();
        await transport.sendMail({
            from: process.env.MAILUSER,
            to: email,
            html: otpForm
        })
        const password = phone.slice(-7);
        const passhashed = await passHasher(password);
        const dadosDeVoltar = await db.query('insert into usuarios (email, otp_hash, otp_expira_em, nome, apelido, phone, senha_hash, ativo, criado_em) values ($1, $2, $3, $4, $5, $6, $7, false, now()) returning id', [email, otp, otpExpiry, nome, apelido, phone, passhashed]);
        return res.status(200).json({ success: true, message: 'OTP enviado', id: dadosDeVoltar.rows[0].id })
    } catch (e) {
        return res.status(500).json({ success: false, message: 'Erro Blingua: ' + e.message });
    }
})

// 8. COMPLETAR CADASTRO PARA OWNER
router.get('/completar-reg', xratelimit, async (req, res) => {
    try {
        const { id, otp } = req.query;
        if (!id || !otp) return res.status(400).json({ success: false, message: 'Informações incompleto!' });
        const verificar = await db.query('select * from usuarios where id=$1', [id]);
        const usuario = verificar.rows[0];
        if (!usuario) return res.status(400).json({ success: false, message: 'Por favor, reinicie o processo' });
        if (new Date(usuario.otp_expira_em) < new Date()) return res.status(400).json({ success: false, message: 'OTP expirou' });
        if (usuario.otp_hash != otp) return res.status(400).json({ success: false, message: 'OTP incorreto, verifique mais uma vez' });
        const voltar = await db.query(`update usuarios set otp_hash=null, otp_expira_em=null, perfil='owner', ativo=true, criado_em=now() where id=$1 returning nome, email, phone`, [id]);
        const dadosDeVoltar = voltar.rows[0];
        return res.status(200).json({ success: true, message: 'Conta aberto com sucesso', dados: { nome: dadosDeVoltar.nome, email: dadosDeVoltar.email, senha: dadosDeVoltar.phone.slice(-7) } })
    } catch (e) {
        return res.status(500).json({ success: false, message: 'Erro Blingua: ' + e.message });
    }
})

// 9. COMEÇAR CADASTRO PARA ADMIN
router.post('/envia-admin-token', xratelimit, AuthMiddleWare, async (req, res) => {
    if (req.session.userCargo !== 'owner') return res.status(401).json({success: false, message: 'Acesso Negado'});
    try {
        const { adminid, email } = req.body;
        if (!adminid || !email) return res.status(400).json({ success: false, message: 'Informações incompleto!' });
        const token = crypto.randomUUID();
        const otpExpiry = new Date(Date.now() + 1000 * 60 * 60 * 6);
        await db.query('insert into invites (convidado_por, destinario, token_hash) values($1, $2, $3)', [adminid, email, token]);
        await db.query('insert into usuarios (email, otp_hash, otp_expira_em, criado_em, por) values($1, $2, $3, now(), $4)', [email, token, otpExpiry, adminid]);
        return res.status(200).json({ success: true, message: 'Token gerado com sucesso', token: token })
    } catch (e) {
        return res.status(500).json({ success: false, message: 'Erro Blingua: ' + e.message });
    }
})

// 10. MUDAR SENHA
router.put('/mudar-senha', xratelimit, AuthMiddleWare, async (req, res) => {
    try {
        const { id, senhaAntiga, novaSenha } = req.body;
        if (!id || !senhaAntiga || !novaSenha || novaSenha.length < 4) return res.status(400).json({ success: false, message: 'Informações incompleto!' });
        const verificarPass = await verifyFunction(user.senha_hash, senhaAntiga);
        if (!verificarPass) return res.status(401).json({ success: false, message: 'Senha antiga incorreto!' });
        const passhashed = await passHasher(novaSenha);
        await db.query('update usuarios set senha_hash=$1 where id=$2', [passhashed, id]);
        return res.status(200).json({ success: true, message: 'Senha alterada com sucesso!' });
    } catch (e) {
        return res.status(500).json({ success: false, message: 'Erro Blingua: ' + e.message });
    }
})

// 11. ESQUECEU SENHA - ENVIAR OTP
router.post('/esquece-senha', xratelimit, async (req, res) => {
    try {
        const { email } = req.body;
        if (!email) return res.status(400).json({ success: false, message: 'Informações incompleto!' });

        const verificar = await db.query('select * from usuarios where email=$1', [email]);
        const dados = verificar.rows[0];
        if (!dados) return res.status(404).json({ success: false, message: 'Conta não existe' });
        if (!dados.ativo) return res.status(400).json({ success: false, message: 'Conta bloqueado! Entre em contato conosco a help@y2tech.com' });
        if (dados.otp_expira_em && new Date(dados.otp_expira_em) > new Date()) { return res.status(400).json({ success: false, message: `Ainda tem ${Math.ceil((new Date(dados.otp_expira_em) - new Date()) / 60000)} minutos. Use o codigo enviado!` }); }

        const transport = nodemailer.createTransport({ 
            auth: { pass: process.env.MAILPASS, user: process.env.MAILUSER },
            service: 'gmail'
        })
        const { otpForm, otp, otpExpiry } = enviaOTP();
        await transport.sendMail({
            from: process.env.MAILUSER,
            to: email,
            html: otpForm
        })
        await db.query('update usuarios set otp_hash=$1, otp_expira_em=$2 where id=$3', [otp, otpExpiry, dados.id]);
        return res.status(200).json({ success: true, message: 'OTP enviado para o seu email', id: dados.id });
    } catch (e) {
        return res.status(500).json({ success: false, message: 'Erro Blingua: ' + e.message });
    }
})

// 12. ESQUECEU SENHA - CONFIRMAR OTP E DEFINIR NOVA SENHA
router.put('/esquece-senha-confirmar', xratelimit, async (req, res) => {
    try {
        const { id, otp, novaSenha } = req.body;
        if (!id || !otp || !novaSenha || novaSenha.length < 4) return res.status(400).json({ success: false, message: 'Informações incompleto!' });

        const verificar = await db.query('select * from usuarios where id=$1', [id]);
        const usuario = verificar.rows[0];
        if (!usuario) return res.status(400).json({ success: false, message: 'Por favor, reinicie o processo' });
        if (!usuario.ativo) return res.status(400).json({ success: false, message: 'Conta bloqueado! Entre em contato conosco a help@y2tech.com' });
        if (new Date(usuario.otp_expira_em) < new Date()) return res.status(400).json({ success: false, message: 'OTP expirou' });
        if (usuario.otp_hash != otp) return res.status(400).json({ success: false, message: 'OTP incorreto, verifique mais uma vez' });

        const passhashed = await passHasher(novaSenha);
        await db.query('update usuarios set senha_hash=$1, otp_hash=null, otp_expira_em=null where id=$2', [passhashed, id]);
        await db.query("delete from usuarios_sessoes where sess->>'userId' = $1::text", [id]);
        return res.status(200).json({ success: true, message: 'Senha redefinida com sucesso! Faça login com a nova senha.' });
    } catch (e) {
        return res.status(500).json({ success: false, message: 'Erro Blingua: ' + e.message });
    }
})

// 13. APAGAR CONTA (remove o acesso de login, mas mantém o usuário e todo o histórico no banco)
router.put('/apaga-conta', xratelimit, AuthMiddleWare, async (req, res) => {
    try {
        const { id } = req.body;
        if (!id) return res.status(400).json({ success: false, message: 'Informações incompleto!' });
        await db.query('update usuarios set senha_hash=null, otp_hash=null, otp_expira_em=null, ativo=false where id=$1', [id]);
        await db.query("delete from usuarios_sessoes where sess->>'userId' = $1::text", [id]);
        return res.status(200).json({ success: true, message: 'Conta apagada com sucesso!' });
    } catch (e) {
        return res.status(500).json({ success: false, message: 'Erro Blingua: ' + e.message });
    }
})

// 14. DESATIVAR CONTA (só pelo owner, qualquer conta)
router.put('/desativa-conta', xratelimit, AuthMiddleWare, async (req, res) => {
    if (req.session.userCargo !== 'owner') return res.status(401).json({ success: false, message: 'Acesso Negado' });
    try {
        const { id } = req.body;
        if (!id) return res.status(400).json({ success: false, message: 'Informações incompleto!' });
        const voltar = await db.query('update usuarios set ativo=false where id=$1 returning id, nome, email, perfil, ativo', [id]);
        if (!voltar.rows[0]) return res.status(404).json({ success: false, message: 'Conta não existe' });
        await db.query("delete from usuarios_sessoes where sess->>'userId' = $1::text", [id]);
        return res.status(200).json({ success: true, message: 'Conta desativada com sucesso!', dados: voltar.rows[0] });
    } catch (e) {
        return res.status(500).json({ success: false, message: 'Erro Blingua: ' + e.message });
    }
})

const upload = multer({ storage: multer.memoryStorage(), limits: { fileSize: 5 * 1024 * 1024 } });
// 15A. ATUALIZAR APENAS A FOTO (Aluno, Admin ou Owner)
router.put('/atualizar-foto', xratelimit, AuthMiddleWare, upload.single('foto'), async (req, res) => {
    try {
        const userId = req.session.userId;
        if (!req.file) return res.status(400).json({ success: false, message: 'Nenhuma foto enviada!' });
        const verificar = await db.query('select foto, ativo from usuarios where id=$1', [userId]);
        const user = verificar.rows[0];
        const novaFotoUrl = await uploadFoto(req.file.buffer);
        if (user.foto) { await deleteFoto(user.foto); }
        const voltar = await db.query( 'update usuarios set foto=$1, atualizado_em=now() where id=$2 returning id, foto', [novaFotoUrl, userId] );
        return res.status(200).json({ success: true, message: 'Foto atualizada com sucesso!', foto: voltar.rows[0].foto });
    } catch (e) {
        return res.status(500).json({ success: false, message: 'Erro Blingua: ' + e.message });
    }
})

// 15B. ATUALIZAR OUTROS DADOS DA CONTA (sem mexer na foto)
router.put('/atualizar-dados', xratelimit, AuthMiddleWare, async (req, res) => {
    try {
        const userId = req.session.userId;
        const { nome, apelido, email, pais_id, phone, local } = req.body;
        const voltar = await db.query( `update usuarios set nome=$1, apelido=$2, email=$3, pais_id=$4, phone=$5, local=$6, atualizado_em=now() where id=$7 returning id, nome, apelido, email, pais_id, phone, local, foto, perfil`, [ nome, apelido, email, pais_id, phone, local, userId ]);
        return res.status(200).json({ success: true, message: 'Conta atualizada com sucesso!', user: voltar.rows[0] });
    } catch (e) {
        return res.status(500).json({ success: false, message: 'Erro Blingua: ' + e.message });
    }
})

module.exports = router;