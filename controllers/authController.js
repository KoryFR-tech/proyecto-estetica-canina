const bcrypt = require('bcryptjs');
const UsuarioModel = require('../models/usuarioModel');

const authController = {
  mostrarLogin(req, res) {
    if (req.session && req.session.usuario) {
      return res.redirect('/');
    }
    res.render('auth/login', {
      titulo: 'Iniciar Sesión',
      mensaje: req.query.msg || null,
      error: req.query.error || null
    });
  },

  async iniciarSesion(req, res) {
    try {
      const correo = ((req.body || {}).correo || '').trim().toLowerCase();
      const password = (req.body || {}).password || '';

      if (!correo || !password) {
        return res.redirect('/login?error=Ingresa tu correo y contraseña');
      }

      const usuario = await UsuarioModel.buscarPorCorreo(correo);
      if (!usuario) {
        return res.redirect('/login?error=Credenciales incorrectas o usuario inactivo');
      }

      const coincide = await bcrypt.compare(password, usuario.password_hash);
      if (!coincide) {
        return res.redirect('/login?error=Credenciales incorrectas o usuario inactivo');
      }

      req.session.usuario = {
        id_usuario: usuario.id_usuario,
        nombre: usuario.nombre,
        correo: usuario.correo,
        rol: usuario.rol
      };

      res.redirect('/');
    } catch (err) {
      console.error('Error al iniciar sesión:', err);
      res.redirect('/login?error=Error interno al validar credenciales');
    }
  },

  cerrarSesion(req, res) {
    req.session.destroy(() => {
      res.redirect('/login?msg=Sesión cerrada correctamente');
    });
  }
};

module.exports = authController;