const express = require('express');
const router = express.Router();
const inventarioController = require('../controllers/inventarioController');
const { requerirAdmin } = require('../middlewares/authMiddleware');

router.get('/', inventarioController.index);
router.post('/productos/nuevo', requerirAdmin, inventarioController.registrarProducto);
router.post('/productos/stock/:id', inventarioController.reponerStock);
router.post('/productos/eliminar/:id', requerirAdmin, inventarioController.eliminarProducto);
router.post('/categorias/nueva', requerirAdmin, inventarioController.registrarCategoria);
router.post('/proveedores/nuevo', requerirAdmin, inventarioController.registrarProveedor);
router.post('/proveedores/eliminar/:id', requerirAdmin, inventarioController.eliminarProveedor);

module.exports = router;