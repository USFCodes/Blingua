const express = require('express');
const cors = require('cors');
const dotenv = require('dotenv');
dotenv.config();
const esession = require('express-session');
const pgsession = require('connect-pg-simple')(esession);
const accounts = require('./routes/accounts');
const alunos = require('./routes/alunos');
const bling = require('./routes/bling');
const chats = require('./routes/chats');
const configs = require('./routes/configs');
const financas = require('./routes/financas');
const owner1 = require('./routes/owner1');
const owner2 = require('./routes/owner2');
const usuarios = require('./routes/usuarios');
const notificacoes = require('./routes/notificacoes');


const db = require('./config/db');

const app = express();
const isProd = process.env.NODE_ENV == 'production';
if (isProd) app.set('trust proxy', 1);

app.use(cors({origin: isProd ? process.env.FRONTURL : 'http://localhost:3000' || '', credentials: true}));
app.use(express.json());

app.use(esession({
    cookie: { httpOnly: true, secure: isProd, sameSite:'lax', maxAge: 1000 * 60 * 60 * 7 },
    store: new pgsession({ pool: db, tableName: 'usuarios_sessoes', createTableIfMissing: true}),
    secret: process.env.SECRETSESSIONS,
    rolling: true,
    saveUninitialized: false,
    resave: false
}))

app.use('/accounts', accounts);
app.use('/alunos', alunos);
app.use('/bling', bling);
app.use('/chats', chats);
app.use('/configs', configs);
app.use('/financas', financas);
app.use('/owner1', owner1);
app.use('/owner2', owner2);
app.use('/usuarios', usuarios);
app.use('/notificacoes', notificacoes)



if (require.main == module){
    const PORT = process.env.BACKPORT
    app.listen(PORT, ()=>{console.log(`Backend ativo ${PORT}`);})
}