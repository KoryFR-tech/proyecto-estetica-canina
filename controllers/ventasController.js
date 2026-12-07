const VentaModel = require('../models/ventaModel');

const ventasController = {
  async index(req, res) {
    try {
      const [datosPOS, historial] = await Promise.all([
        VentaModel.obtenerDatosPOS(),
        VentaModel.obtenerHistorial()
      ]);

      res.render('ventas/index', {
        titulo: 'Punto de Venta',
        clientes: datosPOS.clientes,
        citasPendientes: datosPOS.citasPendientes,
        productos: datosPOS.productos,
        metodosPago: datosPOS.metodosPago,
        estadosPago: datosPOS.estadosPago,
        historial,
        mensaje: req.query.msg || null,
        error: req.query.error || null
      });
    } catch (err) {
      console.error('Error al cargar punto de venta:', err);
      res.status(500).send('Error interno al consultar el módulo de ventas.');
    }
  },

  async procesarCobro(req, res) {
    try {
      const body = req.body || {};
      const id_cliente = parseInt(body.id_cliente, 10);
      const id_metodo_pago = parseInt(body.id_metodo_pago, 10);
      const id_estado_pago = parseInt(body.id_estado_pago, 10);

      if (!Number.isInteger(id_cliente) || !Number.isInteger(id_metodo_pago) || !Number.isInteger(id_estado_pago)) {
        return res.redirect('/ventas?error=Selecciona un cliente, método de pago y estado de pago válidos');
      }

      let citasIds = [];
      if (body.citas) {
        const rawCitas = Array.isArray(body.citas) ? body.citas : [body.citas];
        citasIds = rawCitas.map(id => parseInt(id, 10)).filter(Number.isInteger);
      }

      const itemsProducto = [];
      if (body.producto_ids && body.cantidades) {
        const rawIds = Array.isArray(body.producto_ids) ? body.producto_ids : [body.producto_ids];
        const rawCants = Array.isArray(body.cantidades) ? body.cantidades : [body.cantidades];

        for (let i = 0; i < rawIds.length; i++) {
          const id_producto = parseInt(rawIds[i], 10);
          const cantidad = parseInt(rawCants[i], 10);
          if (Number.isInteger(id_producto) && Number.isInteger(cantidad) && cantidad > 0) {
            itemsProducto.push({ id_producto, cantidad });
          }
        }
      }

      if (citasIds.length === 0 && itemsProducto.length === 0) {
        return res.redirect('/ventas?error=Selecciona al menos una cita completada o un producto para cobrar');
      }

      const resultado = await VentaModel.registrarVenta({
        id_cliente,
        citasIds,
        itemsProducto,
        id_metodo_pago,
        id_estado_pago
      });

      res.redirect(`/ventas?msg=Venta #${resultado.id_venta} registrada por $${resultado.totalVenta.toFixed(2)}`);
    } catch (err) {
      console.error('Error al procesar venta:', err);

      if (err.code === 'ER_DUP_ENTRY') {
        return res.redirect('/ventas?error=Una de las citas seleccionadas ya fue cobrada anteriormente');
      }
      if (err.message === 'ESTADO_INICIAL_INVALIDO') {
        return res.redirect('/ventas?error=Una venta nueva solo puede registrarse como Pagado o Pendiente');
      }
      if (err.message === 'CITA_INVALIDA') {
        return res.redirect('/ventas?error=Solo se pueden cobrar citas en estado Completada');
      }
      if (err.message === 'CITA_OTRO_CLIENTE') {
        return res.redirect('/ventas?error=La cita seleccionada pertenece a otro cliente distinto al elegido');
      }
      if (err.message && err.message.startsWith('STOCK_INSUFICIENTE:')) {
        const nombreProd = err.message.split(':')[1];
        return res.redirect(`/ventas?error=Existencias insuficientes para el producto: ${nombreProd}`);
      }

      res.redirect('/ventas?error=No se pudo completar el cobro en caja');
    }
  },

  async cambiarEstado(req, res) {
    try {
      const id_venta = parseInt(req.params.id, 10);
      const accion = (req.body || {}).accion;
      if (accion === 'Cancelado' && req.session.usuario.rol != 'Administrador') {
        return res.redirect('/ventas?error=Acceso denegado: solo un Administrador puede cancelar tickets cobrados');
      }

      if (!Number.isInteger(id_venta) || !['Pagado', 'Cancelado'].includes(accion)) {
        return res.redirect('/ventas?error=Acción no válida sobre el ticket');
      }

      await VentaModel.cambiarEstadoPago(id_venta, accion);

      const mensaje = accion === 'Cancelado'
        ? `Ticket #${id_venta} cancelado y stock devuelto al inventario`
        : `Ticket #${id_venta} liquidado como Pagado`;

      res.redirect(`/ventas?msg=${encodeURIComponent(mensaje)}`);
    } catch (err) {
      console.error('Error al cambiar estado del ticket:', err);
      if (err.message === 'YA_CANCELADO') {
        return res.redirect('/ventas?error=Ese ticket ya está cancelado');
      }
      res.redirect('/ventas?error=No se pudo actualizar el estado del ticket');
    }
  }
};

module.exports = ventasController;