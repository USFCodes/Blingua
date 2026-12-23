async function AuthMiddleWare(req, res, next){
    if (!req.session || !req.session.userId || !req.session.userCargo){ return res.status(401).json({success: false, message: 'Acesso Negado'})};
    next()
}

module.exports = AuthMiddleWare;