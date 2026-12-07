const ClienteModel = require('../models/clienteModel');
const MascotaModel = require('../models/mascotaModel');
const soloLetrasRegex = /^[\p{L}\s]{2,60}$/u;;
const telefonoRegex = /^[0-9]{10}$/;
const correoRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const tallasValidas = ['Chico', 'Mediano', 'Grande', 'Gigante'];

const clientesController = {
    async index(req, res) {
        try {
            const [clientes, mascotas, razas] = await Promise.all([
                ClienteModel.obtenerTodos(),
                MascotaModel.obtenerTodas(),
                MascotaModel.obtenerRazasConEspecie()
            ]);
            res.render('clientes/index', {
                titulo: 'Clientes y Mascotas',
                clientes,
                mascotas,
                razas,
                mensaje: req.query.msg || null,
                error: req.query.error || null
            });
        } catch (err) {
            console.error('Error al cargar clientes y mascotas:', err);
            res.status(500).send('Error interno al consultar clientes y mascotas.');
        }
    },
    async registrarCliente(req, res) {
      // console.log(req.body)
    try {
      const nombre = (req.body.nombre || '').trim();
      const apellidoP = (req.body.apellidoP || '').trim();
      const apellidoM = (req.body.apellidoM || '').trim();
      const telefono = (req.body.telefono || '').trim();
      const correo_electronico = (req.body.correo_electronico || '').trim();
      const direccion = (req.body.direccion || '').trim();

      if (!soloLetrasRegex.test(nombre) || !soloLetrasRegex.test(apellidoP) || !soloLetrasRegex.test(apellidoM)) {
        return res.redirect('/clientes?error=Nombre y apellidos deben tener solo letras (2 a 60 caracteres)');
      }
      if (!telefonoRegex.test(telefono)) {
        return res.redirect('/clientes?error=El teléfono debe tener exactamente 10 dígitos numéricos');
      }
      if (!correoRegex.test(correo_electronico) || correo_electronico.length > 120) {
        return res.redirect('/clientes?error=Formato de correo electrónico inválido');
      }
      if (direccion.length < 5 || direccion.length > 200) {
        return res.redirect('/clientes?error=La dirección debe tener entre 5 y 200 caracteres');
      }

      await ClienteModel.crear({
        nombre, apellidoP, apellidoM, telefono, correo_electronico, direccion
      });
      res.redirect('/clientes?msg=Cliente registrado correctamente');
    } catch (err) {
      console.error('Error al registrar cliente:', err);
      if (err.code === 'ER_DUP_ENTRY') {
        return res.redirect('/clientes?error=El teléfono, correo o dirección ya están registrados');
      }
      res.redirect('/clientes?error=No se pudo registrar el cliente');
    }
  },
    async eliminarCliente(req, res) {
        try {
            await ClienteModel.eliminar(req.params.id);
            res.redirect('/clientes?msg=Cliente eliminado correctamente.');
        } catch (err) {
            console.error('Error al eliminar cliente:', err);
            if(err.code === 'ER_ROW_IS_REFERENCED_2'){
                return res.redirect('/clientes?error=No se puede eliminar: el cliente tiene mascotas o ventas asociadas.');
            }
            res.redirect('/clientes?error=No se pudo eliminar el cliente.');
        }
    },
    async registrarMascota(req, res) {
    try {
      const nombre = (req.body.nombre || '').trim();
      const peso = parseFloat(req.body.peso);
      const talla = (req.body.talla || '').trim();
      const observaciones_especiales = (req.body.observaciones_especiales || '').trim();
      const id_raza = parseInt(req.body.id_raza, 10);
      const id_cliente = parseInt(req.body.id_cliente, 10);

      if (!soloLetrasRegex.test(nombre)) {
        return res.redirect('/clientes?error=El nombre de la mascota debe contener solo letras (2 a 60 caracteres)');
      }
      if (!Number.isFinite(peso) || peso < 0.1 || peso > 150) {
        return res.redirect('/clientes?error=El peso debe ser un número válido entre 0.1 y 150 kg');
      }
      if (!tallasValidas.includes(talla)) {
        return res.redirect('/clientes?error=La talla seleccionada no es válida');
      }
      if (!Number.isInteger(id_raza) || !Number.isInteger(id_cliente)) {
        return res.redirect('/clientes?error=Debes seleccionar un propietario y una raza válidos');
      }
      if (observaciones_especiales.length > 255) {
        return res.redirect('/clientes?error=Las observaciones no pueden exceder 255 caracteres');
      }

      await MascotaModel.crear({
        nombre, peso, talla, observaciones_especiales, id_raza, id_cliente
      });
      res.redirect('/clientes?msg=Mascota registrada en expediente');
    } catch (err) {
      console.error('Error al registrar mascota:', err);
      res.redirect('/clientes?error=No se pudo registrar la mascota');
    }
  },
    async eliminarMascota(req, res) {
        try {
            await MascotaModel.eliminar(req.params.id);
            res.redirect('/clientes?msg=Mascota eliminada del expediente');
        } catch (err) {
            console.error('Error al eliminar mascota:', errr);
            if (err.code === 'ER_ROW_IS_REFERENCED_2') {
                return res.redirect('/clientes?error=No se puede eliminar: la mascota tiene citas registradas');
            }
            res.redirect('/clientes?error=No se pudo eliminar la mascota');
        }
    }
};

module.exports = clientesController;