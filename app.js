const express = require('express');
const path = require('path');
const session = require('express-session');
require('dotenv').config();
const pool = require('./config/db');
const UsuarioModel = require('./models/usuarioModel');
const { inyectarUsuarioEnVistas, requerirLogin } = require('./middlewares/authMiddleware');

const app = express();
const PORT = process.env.PORT || 3000;

// Configuración del motor de vistas EJS y archivos estáticos
app.set('view engine', 'ejs');
app.set('views', path.join(__dirname, 'views'));
app.use(express.static(path.join(__dirname, 'public')));
app.use(express.urlencoded({ extended: true }));
app.use(express.json());

// Configuración de sesiones
app.use(session({
  secret: process.env.SESSION_SECRET || 'clave_secreta_estetica',
  resave: false,
  saveUninitialized: false,
  cookie: { maxAge: 1000 * 60 * 60 * 4 } // 4 horas
}));
app.use(inyectarUsuarioEnVistas);

// Rutas públicas de autenticación
const authRoutes = require('./routes/authRoutes');
app.use('/', authRoutes);

// Ruta principal protegida (Dashboard conectado a MySQL)
app.get('/', requerirLogin, async (req, res) => {
  try {
    const [[clientes]] = await pool.query('SELECT COUNT(*) AS total FROM clientes');
    const [[mascotas]] = await pool.query('SELECT COUNT(*) AS total FROM mascotas');
    const [[citas]] = await pool.query('SELECT COUNT(*) AS total FROM citas');
    const [[productos]] = await pool.query('SELECT COUNT(*) AS total FROM productos');

    res.render('index', {
      titulo: 'Inicio',
      stats: {
        clientes: clientes.total,
        mascotas: mascotas.total,
        citas: citas.total,
        productos: productos.total
      }
    });
  } catch (error) {
    console.error('Error al cargar el panel principal:', error);
    res.status(500).send('Error al consultar la base de datos.');
  }
});

// Módulos operativos protegidos por sesión
const clientesRoutes = require('./routes/clientesRoutes');
const citasRoutes = require('./routes/citasRoutes');
const inventarioRoutes = require('./routes/inventarioRoutes');
const ventasRoutes = require('./routes/ventasRoutes');

app.use('/clientes', requerirLogin, clientesRoutes);
app.use('/citas', requerirLogin, citasRoutes);
app.use('/inventario', requerirLogin, inventarioRoutes);
app.use('/ventas', requerirLogin, ventasRoutes);

// Inicializar usuarios por defecto y arrancar servidor
UsuarioModel.inicializarUsuariosPorDefecto()
  .then(() => {
    app.listen(PORT, () => {
      console.log(`Servidor corriendo en http://localhost:${PORT}`);
    });
  })
  .catch((err) => {
    console.error('Error al inicializar usuarios:', err);
  });