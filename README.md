# Live Calorie Tracker

Calorías por foto, objetivo de déficit calórico y seguimiento en vivo de lo consumido y lo quemado.
Una sola base de código para **Android, iOS y navegador web** (PWA).

## Funciones

- 📷 Foto de un plato → estimación de calorías y macros con IA (Gemini, nivel gratuito de Google AI Studio).
- 🎯 Objetivo: **bajar de peso**, **reducir grasa manteniéndote lean** o **desarrollar músculo**.
- 🔥 Cálculo de TMB (Mifflin-St Jeor), gasto diario (TDEE), meta calórica y macros.
- ⏱️ Panel "Hoy" en vivo: consumidas, quemadas y presupuesto restante.
- ⌚ Actividad desde Health Connect (Android) o importando un CSV/JSON de tu reloj/Xiaomi.
- 🔐 Inicio de sesión con Google (datos separados por cuenta).
- 📦 Exportar / importar tus datos en JSON.

## Ejecutar en local

Requiere Node 18+ solo para tests y servidor local.

```bash
npm test          # tests de cálculos y parsers
npm start         # http://localhost:8080
```

Cualquier servidor estático sirve, por ejemplo `python3 -m http.server 8080`.

## Configuración

1. **Google Sign-In (opcional)**: crea un ID de cliente OAuth 2.0 (Aplicación web) en Google Cloud Console, agrega tu origen (`http://localhost:8080` y tu dominio de Pages) y pégalo en [js/config.js](js/config.js).
2. **Análisis de fotos (gratis)**: crea una clave API en [Google AI Studio](https://aistudio.google.com/apikey), en la app ve a *Ajustes* y pégala. Se guarda solo en tu dispositivo.

## Publicar en GitHub Pages

1. Crea un repositorio público y sube este proyecto.
2. En *Settings → Pages*, elige *Source: GitHub Actions*.
3. Cada push a `main` ejecuta los tests y despliega ([.github/workflows/pages.yml](.github/workflows/pages.yml)).

## Android e iOS

Ver [docs/ANDROID_IOS.md](docs/ANDROID_IOS.md) para Capacitor, Health Connect y próximos pasos.

## Estructura

```
index.html           Interfaz (una sola página)
css/styles.css       Estilos (modo claro/oscuro)
js/calc.js           Lógica de calorías y objetivos (pura, testeada)
js/store.js          Almacenamiento local por usuario
js/auth.js           Inicio de sesión con Google
js/vision.js         Análisis de fotos con la Gemini API (nivel gratuito)
js/health.js         Actividad: Health Connect e importación de archivos
js/foods.js          Base pequeña de alimentos por 100 g
js/config.js         Configuración pública (sin secretos)
sw.js                Service worker (uso sin conexión)
manifest.webmanifest Instalación como app
tests/               Tests con node:test
```

## Privacidad y advertencias

- Las calorías de la IA son **estimaciones**. Revisa y ajusta antes de guardar.
- Esta app no es consejo médico ni nutricional profesional.
- Los datos se guardan en el dispositivo. La sincronización en la nube está en los próximos pasos.
- Nunca subas tu clave API ni archivos de datos personales al repositorio.

## Licencia

MIT. Ver [LICENSE](LICENSE).
