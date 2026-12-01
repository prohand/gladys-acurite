# AcuRite

Lleve a Gladys las estaciones meteorológicas y sensores AcuRite (Atlas, 5 en 1, Iris, sensores interiores, detector de rayos…) de su cuenta **My AcuRite**.

## Requisitos

- Un hub AcuRite conectado a Internet (**AcuRite Access** o **smartHUB**) que envía los datos de sus sensores a My AcuRite.
- Su cuenta [My AcuRite](https://www.myacurite.com) (correo y contraseña).

AcuRite no ofrece acceso local a sus hubs: la integración lee el mismo servicio en la nube que el panel de My AcuRite, por lo que se necesita una conexión a Internet.

## Instalación

1. En Gladys, abra **Integraciones** y luego la tienda de integraciones externas.
2. Busque **AcuRite** y haga clic en **Instalar**.
3. Espere a que el contenedor arranque: la integración aparece en la lista.

## Configuración

En la pestaña **Configuración** de la integración:

| Campo                      | Función                                                                                                                               |
| -------------------------- | ------------------------------------------------------------------------------------------------------------------------------------- |
| Correo, Contraseña         | Las credenciales de su cuenta My AcuRite.                                                                                             |
| Unidades                   | Métrico (°C, km/h, mm, km) o imperial (°F, mph, in, mi), sea cual sea la visualización de My AcuRite. La presión siempre está en hPa. |
| Intervalo de actualización | Frecuencia de lectura de My AcuRite, en segundos (300 por defecto). Los hubs envían datos cada cinco minutos aproximadamente.         |
| Sin conexión tras          | Minutos sin datos tras los cuales un sensor se considera sin conexión (120 por defecto).                                              |

Guarde y haga clic en **Probar la conexión**: el mensaje indica cuántos hubs y sensores se encontraron. En caso de error (contraseña rechazada, servicio inaccesible), el estado de la conexión en la parte superior lo explica. Una contraseña rechazada no se reintenta automáticamente: corríjala y guarde.

## Dispositivos

Cada dispositivo de sus hubs se convierte en un dispositivo de Gladys, que se añade desde la pestaña **Descubrir**. Según el modelo, ofrece:

- temperatura, humedad, punto de rocío, sensación térmica, índice de calor, sensación por viento;
- presión atmosférica (hPa);
- velocidad del viento, velocidad media, ráfagas, dirección del viento (grados);
- lluvia, índice UV, luminosidad (lux);
- distancia de la última descarga de rayo;
- batería baja e intensidad de la señal.

Todos los valores son de solo lectura y se guardan en el historial. La insignia de transporte muestra **Nube**, o **Inaccesible** cuando My AcuRite no responde o el sensor dejó de enviar datos.

## Escenas y paneles

**Disparadores**

- **Rayo detectado**: un sensor de rayos contó nuevas descargas desde la actualización anterior. Filtro: el sensor. Variables: número de nuevas descargas, distancia de la última y su unidad, nombre del sensor.
- **Sensor en línea o sin conexión**: un sensor dejó de enviar datos (tras el plazo «Sin conexión tras»), o vuelve a enviarlos. Filtros: el sensor, el nuevo estado. Variables: nuevo estado, nombre del sensor, hora del último dato.

**Acciones**

- **Actualizar los sensores AcuRite**: lee My AcuRite ahora mismo. Salidas: número de sensores leídos, número de sensores sin conexión.
- **Obtener los datos de AcuRite**: los últimos datos de un sensor. Salidas: un resumen de una línea (por ejemplo «20 °C · 54 % · SW 16.1 km/h · 1013.2 hPa · 3 mm»), temperatura, humedad, velocidad del viento, lluvia, presión, en línea, batería baja, último dato. Útil para enviar el tiempo del jardín en un mensaje.

**Widget «Estación AcuRite»**

Añádalo a un panel y elija un sensor (si no, el primero de la cuenta): nombre, cinco valores principales, estado de la conexión, batería, dirección del viento, hora del último dato, hub y un botón **Actualizar**.

## Bueno saber

- AcuRite no publica una API oficial: la integración usa la del panel de My AcuRite. Si AcuRite la cambia, puede ser necesaria una actualización de la integración.
- El contador de rayos de AcuRite se reinicia cada día: la integración solo cuenta las nuevas descargas.

## Ayuda

¿Una pregunta o un problema? Pregunte en el [foro de la comunidad Gladys](https://community.gladysassistant.com) o abra un issue en el [repositorio de GitHub](https://github.com/prohand/gladys-acurite/issues).
