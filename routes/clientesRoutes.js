const express = require('express');
const router = express.Router();
const clientesController = require('../controllers/clientesController');
const { requerirAdmin } = require('../middlewares/authMiddleware');

router.get('/', clientesController.index);
router.post('/nuevo', clientesController.registrarCliente);
router.post('/eliminar/:id', requerirAdmin, clientesController.eliminarCliente);
router.post('/mascotas/nueva', clientesController.registrarMascota);
router.post('/mascotas/eliminar/:id', requerirAdmin, clientesController.eliminarMascota);
module.exports = router;