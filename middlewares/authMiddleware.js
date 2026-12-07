function inyectarUsuarioEnVistas(req, res, next) {
  res.locals.usuario = (req.session && req.session.usuario) ? req.session.usuario : null;
  next();
}

function requerirLogin(req, res, next) {
  if (!req.session || !req.session.usuario) {
    return res.redirect('/login?error=Inicia sesión para acceder al sistema');
  }
  next();
}

function requerirAdmin(req, res, next) {
  if (!req.session || !req.session.usuario) {
    return res.redirect('/login?error=Inicia sesión para continuar');
  }
  if (req.session.usuario.rol !== 'Administrador') {
    const origen = (req.get('Referer') || '/').split('?')[0];
    return res.redirect(`${origen}?error=Acceso denegado: acción exclusiva para Administrador`);
  }
  next();
}

module.exports = {
  inyectarUsuarioEnVistas,
  requerirLogin,
  requerirAdmin
};