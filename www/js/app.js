import { registerPlugin } from '@capacitor/core';

// Registrar el plugin nativo
const PKApps = registerPlugin('PKApps');

// Actualizar fecha y hora
function actualizarHora() {

    const ahora = new Date();

    document.getElementById("hora").textContent =
        ahora.toLocaleTimeString("es-DO", {
            hour: "2-digit",
            minute: "2-digit"
        });

    document.getElementById("fecha").textContent =
        ahora.toLocaleDateString("es-DO", {
            weekday: "long",
            day: "numeric",
            month: "long"
        });
}

// Obtener aplicaciones Android
async function cargarAplicaciones() {

    const contenedor =
        document.getElementById("aplicaciones");

    contenedor.innerHTML = "<p>Cargando aplicaciones...</p>";

    try {

        const respuesta = await PKApps.getApps();

        const aplicaciones = respuesta.apps;

        contenedor.innerHTML = "";

        aplicaciones.forEach(app => {

            const elemento = document.createElement("button");

            elemento.className = "app-item";

            elemento.innerHTML = `
                <img
                    src="${app.icon}"
                    alt=""
                    class="app-icon"
                >

                <span>${app.name}</span>
            `;

            elemento.addEventListener("click", async () => {

                try {

                    await PKApps.launchApp({
                        packageName: app.packageName
                    });

                } catch (error) {

                    console.error("Error al abrir aplicación:", error);

                }

            });

            contenedor.appendChild(elemento);

        });

        if (aplicaciones.length === 0) {
            contenedor.textContent =
                "No se encontraron aplicaciones.";
        }

    } catch (error) {

        console.error("Error obteniendo aplicaciones:", error);

        contenedor.textContent =
            "No se pudieron cargar las aplicaciones.";

    }
}

// Iniciar launcher
actualizarHora();

setInterval(actualizarHora, 1000);

cargarAplicaciones();
