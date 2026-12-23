const { rateLimit } = require('express-rate-limit');
const argon2 = require('argon2');
const crypto = require('crypto');
const db = require('../config/db');

const xratelimit = rateLimit({
    message: { success: false, message: 'Já passou o limite de retentar. Espere uns minutos!' },
    limit: 6,
    windowMs: 1000 * 60 * 5
})

function enviaOTP (){
    const otp = crypto.randomInt(100000, 999999);
    const otpExpiry = new Date(Date.now() + 1000 * 60 * 10);
    const horaExata = otpExpiry.toLocaleTimeString('pt-PT');
    const otpForm = `
    <!DOCTYPE html>
    <html lang="pt">
    <head>
      <meta charset="UTF-8">
      <meta name="viewport" content="width=device-width, initial-scale=1.0">
    </head>
    <body style="margin: 0; padding: 0; background-color: #f1f5f9; font-family: 'Segoe UI', Roboto, Helvetica, Arial, sans-serif; color: #1e293b;">
      <table width="100%" cellpadding="0" cellspacing="0" border="0" style="background-color: #f1f5f9; padding: 32px 16px;">
        <tr>
          <td align="center">
            <table width="100%" cellpadding="0" cellspacing="0" border="0" style="max-width: 460px; background-color: #ffffff; border-radius: 16px; overflow: hidden; box-shadow: 0 10px 25px rgba(15, 23, 42, 0.08);">
              <tr>
                <td style="background: linear-gradient(135deg, #0f172a 0%, #1e3a8a 100%); padding: 28px 24px; text-align: center;">
                  <div style="display: inline-block; background-color: rgba(249, 115, 22, 0.16); border: 1px solid #f97316; border-radius: 999px; padding: 6px 18px; margin-bottom: 10px;">
                    <span style="color: #fb923c; font-size: 14px; font-weight: 800; letter-spacing: 2px; text-transform: uppercase;">
                      Blingua
                    </span>
                  </div>
                  <h1 style="margin: 0; color: #ffffff; font-size: 22px; font-weight: 700;">
                    Verificação de Segurança
                  </h1>
                  <p style="margin: 6px 0 0; color: #cbd5e1; font-size: 12px;">
                    Proficiência Máxima em Língua Portuguesa
                  </p>
                </td>
              </tr>
              <tr>
                <td style="padding: 32px 28px 24px 28px; text-align: center;">
                  <p style="margin: 0 0 8px 0; font-size: 15px; color: #475569;">
                    Olá,
                  </p>
                  <p style="margin: 0 0 24px 0; font-size: 14px; line-height: 1.6; color: #64748b;">
                    Use o código abaixo para confirmar a sua conta na plataforma <strong>Blingua</strong>:
                  </p>
                  <div style="background-color: #fff7ed; border: 2px dashed #f97316; border-radius: 12px; padding: 18px 16px; margin-bottom: 24px;">
                    <span style="font-family: 'Courier New', Courier, monospace; font-size: 34px; font-weight: 800; letter-spacing: 10px; color: #c2410c; display: block; padding-left: 10px;">
                      ${otp}
                    </span>
                  </div>
                  <div style="background-color: #f8fafc; border-radius: 8px; padding: 12px;">
                    <p style="margin: 0; font-size: 13px; color: #475569;">
                      Este código é válido por <strong>10 minutos</strong> (expira às <strong style="color: #ea580c;">${horaExata}</strong>).
                    </p>
                  </div>
                </td>
              </tr>
              <tr>
                <td style="background-color: #f8fafc; border-top: 1px solid #e2e8f0; padding: 18px 24px; text-align: center;">
                  <p style="margin: 0 0 6px 0; font-size: 12px; color: #94a3b8;">
                    Por motivos de segurança, nunca partilhe este código com ninguém.
                  </p>
                  <p style="margin: 0; font-size: 11px; color: #94a3b8;">
                    &copy; ${new Date().getFullYear()} Blingua · USF-Tech. Todos os direitos reservados.
                  </p>
                </td>
              </tr>
            </table>
          </td>
        </tr>
      </table>
    </body>
    </html>`
    return { otpForm, otp, otpExpiry };
}

async function initialSaldo(id){
  const addSaldo = await db.query('insert into saldo (usuario_id, saldo_atual, ativo, criado_em) values($1, $2, $3, $4)', [id, 10, true, new Date()]);
  return addSaldo.rows[0].saldo_atual;
}

async function passHasher(pass){
    const hashedPass = await argon2.hash(pass);
    return hashedPass;
}

async function verifyFunction(newPass, oldPass) {
  const verify = await argon2.verify(newPass, oldPass);
  return verify;
}

module.exports = { xratelimit, enviaOTP, passHasher, verifyFunction, initialSaldo };