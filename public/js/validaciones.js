document.addEventListener('DOMContentLoaded', () => {
    const soloLetras = /^A-Za-zÁÉÍÓÚáéíóúÑñÜü\s]{2, 60}$/;
    const soloDiezDigitos = /^[0-9]{10}$/;
    //evitar que se escriban letras en el campo teléfono en tiempo real
    const inputTel = document.querySelector('#telefono');
    if (inputTel) {
        inputTel.addEventListener('input', () => {
            inputTel.value = inputTel.value.replace(/[^0-9]/g, '').slice(0, 10);
        })
    }
    const formCliente =  document.querySelector('form[data-validate="cliente"]');
    if (formCliente) {
        formCliente.addEventListener('submit', (e) => {
            const nombre = formCliente.querySelector('#nombre').value.trim();
            const apellidoP = formCliente.querySelector('#apellidoP').value.trim();
            const apellidoM = formCliente.querySelector('#apellidoM').value.trim();
            const tel = formCliente.querySelector('#telefono').value.trim();
            if (!soloLetras.test(nombre) || !soloLetras.test(apellidoP) || !soloLetras.test(apellidoM)) {
                e.preventDefault();
                alert('Nombre y apellidos deben contener solo letras (mínimo 2 caracteres).');
                return;
            }

            if (!soloDiezDigitos.test(tel)) {
                e.preventDefault();
                alert('El teléfono debe contener exactamente 10 números.');
            }
        });
    }

    const formMascota = document.querySelector('form[data-validate="mascota"]');
    if (formMascota) {
        formMascota.addEventListener('submit', (e) => {
            const nombreMascota = formMascota.querySelector('#nombre_mascota').value.trim();
            const peso = parseFloat(formMascota.querySelector('#peso').value);
        
            if (!soloLetras.test(nombreMascota)){
                e.preventDefault();
                alert('El nombre de la mascota debe contener solo letras (mínimo 2 caracteres).');
                return;
            }

            if (!Number.isFinite(peso) || peso < 0.1 || peso > 150) {
                e.preventDefault();
                alert('El peso debe ser un número válido entre 0.10 kg y 150kg.');
            }
        });
    }
});