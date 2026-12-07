const express = require('express');
const router = express.Router();
const citasController = require('../controllers/citasController');
const { requerirAdmin } = require('../middlewares/authMiddleware');

router.get('/', citasController.index);
router.post('/nueva', citasController.agendarCita);
router.post('/estado/:id', citasController.cambiarEstado);
router.post('/eliminar/:id', requerirAdmin, citasController.eliminarCita);
router.post('/servicios/nuevo', requerirAdmin, citasController.registrarServicio);
router.post('/estilistas/nuevo', requerirAdmin, citasController.registrarEstilista);

module.exports = router;