const CitaModel = require('../models/citaModel');

const soloLetrasRegex = /^[A-Za-zÁÉÍÓÚáéíóúÑñÜü\s]{2,60}$/;
const telefonoRegex = /^[0-9]{10}$/;
const correoRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

const citasController = {
    async index(req, res){
        try {
            const [citas, catalogos] = await Promise.all([
                CitaModel.obtenerTodas(),
                CitaModel.obtenerCatalogos()
            ]);
            
            res.render('citas/index', {
                titulo: 'Citas y Servicios',
                citas,
                mascotas: catalogos.mascotas,
                servicios: catalogos.servicios,
                estilistas: catalogos.estilistas,
                estados: catalogos.estados,
                mensaje: req.query.msg || null,
                error: req.query.error || null
            });
        } catch (err) {
            console.error('Error al cargar agenda de citas:', err);
            res.status(500).send('Error interno al consultar la agenda de citas.');
        }
    },
    async agendarCita (req, res) {
        try {
            const fecha = (req.body.fecha || '').trim();
            const hora = (req.body.hora || '').trim();
            const id_mascota = parseInt(req.body.id_mascota, 10);
            const id_estilista = parseInt(req.body.id_estilista, 10);

            let serviciosSeleccionados = req.body.servicios || [];
            if (!Array.isArray(serviciosSeleccionados)) {
                serviciosSeleccionados = [serviciosSeleccionados];
            }
            const serviciosIds = serviciosSeleccionados
                .map((id) => parseInt(id, 10))
                .filter((id) => Number.isInteger(id));

            if (!fecha || !hora || !Number.isInteger(id_mascota) || !Number.isInteger(id_estilista)) {
                return res.redirect('/citas?error=Completa fecha, hora, mascota y estilista');
            }

            if (serviciosIds.lgenth === 0) {
                return res.redirect('/citas?error=Selecciona al menos un servicios para la cita');
            }

            //regla de negocio: evitar cruce de horarios del estilista
            const disponible = await CitaModel.verificarDisponibilidadEstilista(id_estilista, fecha, hora);
            if (!disponible) {
                return res.redirect('/citas?error=El estilista ya tiene otra cita asignada en esa fecha y hora');
            }

            await CitaModel.crearCitaConServicios({
                fecha,
                hora,
                id_mascota,
                id_estilista,
                serviciosIds
            });

            res.redirect('/citas?msg=Cita agendada exitosamente');
        } catch (err) {
            console.error('Error al agendar cita:',err);
            res.redirect('/citas?error=No se pudo registrar la cita');
        }
    },
    async cambiarEstado(req,res) {
        try {
            const id_cita = parseInt(req.params.id, 10);
            const id_estado_cita = parseInt(req.body.id_estado_cita, 10);

            if (!Number.isInteger(id_cita) || !Number.isInteger(id_estado_cita)) {
                return res.redirect('/citas?error=Datos de actualizacion inválidos');
            }

            await CitaModel.actualizarEstado(id_cita, id_estado_cita);
            res.redirect('/citas?msg=Estado de la cita actualizado');
        } catch (err) {
            console.error('Error al cambiar estado de cita:', err);
            res.redirect('/citas?error=No se pudo actualizar el estado');
        }
    },
    async eliminarCita(req, res) {
        try {
            await CitaModel.eliminarCita(parseInt(req.params.id, 10));
            res.redirect('/citas?msg=Cita eliminada');
        } catch (err) {
            console.error('Error al eliminar cita:', err);
            if (err.code === 'ER_ROW_IS_REFERENCED_2') {
                return res.redirect('/citas?error=No se puede eliminar esta cita ya fue cobrada en una venta');
            }
            res.redirect('/citas?error=No se pudo eliminar la cita');
        }
    },
    async registrarServicio(req, res) {
        try {
            const body = req.body || {};
            const nombre = (req.body.nombre || '').trim();
            const descripcion = (req.body.descripcion || '').trim();
            const precio = parseFloat(req.body.precio);
            const duracion_aproximada = (req.body.duracion_aproximada || '').trim();

            const letrasRepetidasRegex = /(.)\1{2,}/i;
            const duracionesValidas = ['15 min', '30 min', '45 min', '60 min', '90 min', '120 min'];
            if (!soloLetrasRegex.test(nombre) || nombre.length < 5 || letrasRepetidasRegex.test(nombre)){
                return res.redirect('/citas?error=Ingresa un nombre de serviio válido (mínimo 5 letras, sin caracteres repetidos)');
            }
            if (descripcion.length < 10 || letrasRepetidasRegex.test(descripcion)) {
                return res.redirect('/citas?error=La descripción debe ser clara y tener al menos 10 caracteres');
            }
            if (!Number.isFinite(precio) || precio <= 100) {
                return res.redirect('/citas?error=El precio mínimo para un servicio es de $100');
            }
            if (!duracionesValidas.includes(duracion_aproximada)) {
                return res.redirect('/citas?error=Selecciona una duración válida de la lista');
            }

            await CitaModel.crearServicio({ nombre, descripcion, precio, duracion_aproximada});
            res.redirect('/citas?msg=Servicio agregado al catálogo');
        } catch (err) {
            console.error('Error al registrar servicio:', err);
            if (err.code === 'ER_DUP_ENTRY') {
                res.redirect('/citas?error=Ya existe un servicio registrado con ese nombre');
            }
            res.redirect('/citas?error=No se pudo registrar el servicio');
        }
    },
    async registrarEstilista (req, res) {
        try {
            const nombre = (req.body.nombre || '').trim();
            const apellidoP = (req.body.apellidoP || '').trim();
            const apellidoM = (req.body.apellidoM || '').trim();
            const telefono = (req.body.telefono || '').trim();
            const correo_electronico = (req.body.correo_electronico || '').trim();

            if (!soloLetrasRegex.test(nombre) || !soloLetrasRegex.test(apellidoP) || !soloLetrasRegex.test(apellidoM)) {
                return res.redirect('/citas?error=Nombre y apellido del estilista deben llevar solo letras');
            }
            if (!telefonoRegex.test(telefono)) {
                return res.redirect('/citas?error=El teléfono del estilista debe tener 10 dígitos');
            }
            if (!correoRegex.test(correo_electronico) || correo_electronico.length > 120) {
                return res.redirect('/citas?error=Correo electrónico inválido');
            }

            await CitaModel.crearEstilista({ nombre, apellidoP, apellidoM, telefono, correo_electronico});
            res.redirect('/citas?msg=Estilista registrado');
        } catch (err) {
            console.error('Error al registrar estilista:', err)
            if (err.code === 'ER_DUP_ENTRY') {
                return res.redirect('/citas?error=El teléfono o correo del estilista ya existe');
            }
            res.redirect('/citas?error=No se pudo registrar el estilista');
        }
    }
};

module.exports = citasController;