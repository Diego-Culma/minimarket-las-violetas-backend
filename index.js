const express = require('express');
const mysql = require('mysql2');

const app = express();
app.use(express.json()); // Middleware para entender JSON en las peticiones

// Conexión a la Base de Datos de Las Violetas
const db = mysql.createConnection({
    host: 'localhost',
    user: 'root',
    password: 'admin123', // Tu contraseña de MySQL
    database: 'las_violetas_db'
});

db.connect((err) => {
    if (err) {
        console.error('❌ Error conectando a MySQL:', err.message);
        return;
    }
    console.log('✅ Conectado con éxito a la base de datos las_violetas_db');
});

// ==========================================
// 1. ENDPOINTS PARA EL INVENTARIO (PRODUCTOS)
// ==========================================

// GET: Ver todo el inventario de Las Violetas
app.get('/api/productos', (req, res) => {
    const sql = 'SELECT * FROM producto';
    db.query(sql, (err, results) => {
        if (err) return res.status(500).json({ error: err.message });
        res.json(results);
    });
});

// GET /:id : Buscar un producto por su ID
app.get('/api/productos/:id', (req, res) => {
    const idProducto = Number(req.params.id);
    const sql = 'SELECT * FROM producto WHERE id_producto = ?';
    db.query(sql, [idProducto], (err, results) => {
        if (err) return res.status(500).json({ error: err.message });
        if (results.length === 0) return res.status(404).json({ mensaje: 'Producto no encontrado' });
        res.json(results[0]);
    });
});

// POST: Surtir o agregar un nuevo producto
app.post('/api/productos', (req, res) => {
    const { nombre_producto, codigo_barras, precio_venta, stock } = req.body;
    const sql = 'INSERT INTO producto (nombre_producto, codigo_barras, precio_venta, stock) VALUES (?, ?, ?, ?)';
    db.query(sql, [nombre_producto, codigo_barras, precio_venta, stock], (err, result) => {
        if (err) return res.status(500).json({ error: err.message });
        res.status(201).json({ mensaje: 'Producto registrado con éxito', id: result.insertId });
    });
});

// PUT /:id : Actualizar precio o stock de un producto
app.put('/api/productos/:id', (req, res) => {
    const idProducto = Number(req.params.id);
    const { nombre_producto, precio_venta, stock } = req.body;
    const sql = 'UPDATE producto SET nombre_producto = ?, precio_venta = ?, stock = ? WHERE id_producto = ?';
    db.query(sql, [nombre_producto, precio_venta, stock, idProducto], (err, result) => {
        if (err) return res.status(500).json({ error: err.message });
        res.json({ mensaje: 'Producto actualizado correctamente' });
    });
});

// DELETE /:id : Dar de baja un producto del inventario
app.delete('/api/productos/:id', (req, res) => {
    const idProducto = Number(req.params.id);
    const sql = 'DELETE FROM producto WHERE id_producto = ?';
    db.query(sql, [idProducto], (err, result) => {
        if (err) return res.status(500).json({ error: err.message });
        res.json({ mensaje: 'Producto eliminado del inventario' });
    });
});
// GET: Ver todas las personas/empleados
app.get('/api/personas', (req, res) => {
    const sql = 'SELECT * FROM personas';
    db.query(sql, (err, results) => {
        if (err) return res.status(500).json({ error: err.message });
        res.json(results);
    });
});

// ==========================================
// 2. RUTA ESPECIAL: REGISTRAR VENTA Y DESCONTAR STOCK (POS)
// ==========================================

app.post('/api/pos/venta', (req, res) => {
    const { id_empleado, id_producto, cantidad } = req.body;

    // A. Consultar precio y stock actual del producto
    const sqlBuscar = 'SELECT precio_venta, stock FROM producto WHERE id_producto = ?';
    db.query(sqlBuscar, [id_producto], (err, results) => {
        if (err) return res.status(500).json({ error: err.message });
        if (results.length === 0) return res.status(404).json({ mensaje: 'Producto no existe' });

        const producto = results[0];

        // Validar si hay stock suficiente
        if (producto.stock < cantidad) {
            return res.status(400).json({ mensaje: `Stock insuficiente. Solo quedan ${producto.stock} unidades.` });
        }

        const totalVenta = producto.precio_venta * cantidad;

        // B. Crear la Venta
        const sqlVenta = 'INSERT INTO venta (id_empleado, total) VALUES (?, ?)';
        db.query(sqlVenta, [id_empleado, totalVenta], (err, resVenta) => {
            if (err) return res.status(500).json({ error: err.message });

            const idVenta = resVenta.insertId;

            // C. Guardar el detalle de la venta
            const sqlDetalle = 'INSERT INTO detalleventa (id_venta, id_producto, cantidad, precio_unitario, subtotal) VALUES (?, ?, ?, ?, ?)';
            db.query(sqlDetalle, [idVenta, id_producto, cantidad, producto.precio_venta, totalVenta], (err) => {
                if (err) return res.status(500).json({ error: err.message });

                // D. Restar del inventario
                const sqlRestar = 'UPDATE producto SET stock = stock - ? WHERE id_producto = ?';
                db.query(sqlRestar, [cantidad, id_producto], (err) => {
                    if (err) return res.status(500).json({ error: err.message });

                    res.status(201).json({
                        mensaje: '🎉 ¡Venta registrada y stock descontado con éxito!',
                        id_venta: idVenta,
                        total_pagado: totalVenta,
                        unidades_vendidas: cantidad
                    });
                });
            });
        });
    });
});

// Levantar Servidor
const PORT = 3000;
app.listen(PORT, () => {
    console.log(`🚀 Servidor backend corriendo en http://localhost:${PORT}`);
});
    