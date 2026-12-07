const ProductoModel = require('../models/productoModel');

const telefonoRegex = /^[0-9]{10}$/;
const correoRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

const inventarioController = {
    async index(req, res) {
        try {
            const [productos, catalogos] = await Promise.all([
                ProductoModel.obtenerTodos(),
                ProductoModel.obtenerCatalogos()
            ]);

            res.render('inventario/index', {
                titulo: 'Inventario y Proveedores',
                productos,
                categorias: catalogos.categorias,
                proveedores: catalogos.proveedores,
                mensaje: req.query.msg || null,
                error: req.query.error || null
            });
        } catch (err) {
            console.error('Error al cargar inventario:', err);
            res.status(500).send('Error interno al consultar el inventario.');
        }
    },
    async registrarProducto(req, res) {
        try {
            const body = req.body || {};
            const nombre = (body.nombre || '').trim();
            const descripcion = (body.descripcion || '').trim();
            const precio = parseFloat(body.precio);
            const existencias = parseInt(body.existencias, 10);
            const id_categoria = parseInt(body.id_categoria, 10);
            const id_proveedor = parseInt(body.id_proveedor, 10);

            if (nombre.length < 2 || nombre.length > 100) {
                return res.redirect('/inventario?error=El nombre del producto debe tener entre 2 y 100 caracteres');
            }
            if (descripcion.length < 3 || descripcion.length > 255) {
                return res.redirect('/inventario?error=La descripcion debe tener entre 3 y 255 caracteres');
            }
            if (!Number.isFinite(precio) || precio <= 0) {
                return res.redirect('/inventario?error=El precio debe ser mayor a $0');
            }
            if (!Number.isInteger(existencias) || existencias < 0) {
                return res.redirect('/inventario?error=Las existencias no pueden ser negativas');
            }
            if (!Number.isInteger(id_categoria) || !Number.isInteger(id_proveedor)) {
                return res.redirect('/inventario?error=Selecciona una categoría y un proveedor válidos');
            }

            await ProductoModel.crearProducto({
                nombre,
                descripcion, 
                precio,
                existencias,
                id_categoria,
                id_proveedor
            });

            res.redirect('/inventario?msg=Producto agregado al inventario');
        } catch (err) {
            console.error('Error al registrar producto:', err);
            res.redirect('/inventario?error=No se pudo registrar el producto');
        }
    },
    async reponerStock(req, res) {
        try {
            const id_producto = parseInt(req.params.id, 10);
            const cantidad = parseInt((req.body || {}).cantidad, 10);

            if (!Number.isInteger(id_producto) || !Number.isInteger(cantidad) || cantidad <= 0) {
                return res.redirect('/inventario?error=Ingresa una cantidad válida mayor a 0 para reponer');
            }

            await ProductoModel.sumarExistencias(id_producto, cantidad);
            res.redirect('/inventario?msg=Existencias actualizadas correctamente');
        } catch (err) {
            console.error('Error al actualizar stock:', err);
            res.redirect('/inventario?error=No se pudieron actualizar las existencias');
        }
    },
    async eliminarProducto(req, res) {
        try {
            const id_producto = parseInt(req.params.id, 10);
            await ProductoModel.eliminarProducto(id_producto);
            res.redirect('/inventario?msg=Producto eliminado del catálogo');
        } catch (err) {
            console.error('Error al eliminar producto:', err);
            if (err.code === 'ER_ROW_IS_REFERENCED_2'){
                return res.redirect('/inventario?error=No se puede eliminar: el producto ya tiene ventas registradas');
            }
            res.redirect('/inventario?error=No se pudo eliminar el producto');
        }
    },
    async registrarCategoria(req, res) {
        try {
            const nombre_categoria = ((req.body || {}).nombre_categoria || '').trim();
            if (nombre_categoria.length < 3 || nombre_categoria.length > 80) {
                return res.redirect('inventario?error=El nombre de la categoría debe tener enre 3 y 80 caracteres');
            }

            await ProductoModel.crearCategoria(nombre_categoria);
            res.redirect('/inventario?msg=Categoría registrada');
        } catch (err) {
            console.error('Error al registrar categoría', err);
            if (err.code === 'ER_DUP_ENTRY') {
                return res.redirect('/inventario?error=Esa categoría ya existe');
            }
            res.redirect('/inventario?error=No se pudo registrar la categoría');
        }
    },
    async registrarProveedor(req, res) {
        try {
            const body = req.body || {};
            const nombre_empresa = (body.nombre_empresa || '').trim();
            const nombre_contacto = (body.nombre_contacto || '').trim();
            const telefono = (body.telefono || '').trim();
            const correo_electronico = (body.correo_electronico || '').trim();
            const direccion = (body.direccion || '').trim();

            if (nombre_empresa.length < 2 || nombre_empresa.length > 120) {
                return res.redirect('/inventario?error=El nombre de la empresa debe tener entre 2 y 120 caracteres');
            }
            if (nombre_contacto.length < 2 || nombre_contacto.length > 100) {
                return res.redirect('/inventario?error=El nombre del contacto debe tener entre 2 y 100 caracteres');
            }
            if (!telefonoRegex.test(telefono)) {
                return res.redirect('/inventario?error=El teléfono del proveedor debe tener 10 dígitos');
            }
            if (!correoRegex.test(correo_electronico) || correoRegex.length > 120) {
                return res.redirect('/inventario?error=Correo electrónico inválido')
            }
            if (direccion.length < 5 || direccion.length > 200) {
                return res.redirect('/inventario?error=La direccion debe tener entre 5 y 200 caracteres');
            }

            await ProductoModel.crearProveedor({
                nombre_empresa,
                nombre_contacto,
                telefono,
                correo_electronico,
                direccion
            });

            res.redirect('/inventario?msg=Proveedor registrado correctamente');
        } catch (err) {
            console.error('Error al registrar proveedor:', err);
            if (err.code === 'ER_DUP_ENTRY') {
                return res.redirect('/inventario?error=El teléfono, correo o empresa del proveedor ya existe');
            }
            res.redirect('/inventario?error=No se pudo registrar el proveedor');
        }
    },
    async eliminarProveedor (req, res) {
        try {
            const id_proveedor = parseInt(req.params.id, 10);
            await ProductoModel.eliminarProveedor(id_proveedor);
            res.redirect('/inventario?msg=Proveedor eliminado');
        } catch (err) {
            console.error('Error al eliminar proveedor:', err);
            if (err.code === 'ER_ROW_IS_REFERENCED_2') {
                return res.redirect('/inventario?error=No se puede eliminar: el proveedor tiene productos asignados');
            }
            res.redirect('/inventario?error=No se pudo eliminar el proveedor');
        }
    }
};

module.exports = inventarioController;