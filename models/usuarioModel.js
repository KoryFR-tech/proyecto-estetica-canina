const pool = require('../config/db');
const bcrypt = require('bcryptjs');

const UsuarioModel = {
  async buscarPorCorreo(correo) {
    const [rows] = await pool.query(
      'SELECT * FROM usuarios WHERE correo = ? AND activo = 1 LIMIT 1',
      [correo]
    );
    return rows[0] || null;
  },

  async inicializarUsuariosPorDefecto() {
    const [[{ total }]] = await pool.query('SELECT COUNT(*) AS total FROM usuarios');
    if (total > 0) return;

    const hashAdmin = await bcrypt.hash('admin123', 10);
    const hashRecep = await bcrypt.hash('recep123', 10);

    await pool.query(
      'INSERT INTO usuarios (nombre, correo, password_hash, rol) VALUES (?, ?, ?, ?), (?, ?, ?, ?)',
      [
        'Administrador General', 'admin@estetica.com', hashAdmin, 'Administrador',
        'Recepción Mostrador', 'recepcion@estetica.com', hashRecep, 'Recepcionista'
      ]
    );
    console.log('Usuarios iniciales creados: admin@estetica.com / recepcion@estetica.com');
  }
};

module.exports = UsuarioModel;