const {Pool} = require('pg');

const pool = new Pool({
    host: process.env.BDHOST,
    port: process.env.BDPORT,
    database: process.env.BDNOME,
    user: process.env.BDUSER,
    password: process.env.BDPASS
})

pool.query('select now()')
.then(()=> console.log('Está igado ao banco de dados')).
catch((e)=> console.log('Erro: '+ e.message))

module.exports = pool;