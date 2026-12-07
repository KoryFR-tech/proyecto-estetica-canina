const express = require('express');
const router = express.Router();
const ventasController = require('../controllers/ventasController');

router.get('/', ventasController.index);
router.post('/cobrar', ventasController.procesarCobro);
router.post('/estado/:id', ventasController.cambiarEstado);

module.exports = router;