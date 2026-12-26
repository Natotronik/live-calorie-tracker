# Android, iOS y sincronización de salud

## Android (recomendado para empezar)

La app es una PWA. Para publicarla en Google Play, envuélvela con **Capacitor**:

```bash
npm install @capacitor/core @capacitor/cli @capacitor/android
npx cap init "Live Calorie Tracker" com.tuempresa.livecaloriestracker --web-dir=.
npx cap add android
npx cap sync
npx cap open android   # abre Android Studio y genera el APK / AAB
```

Antes de `cap sync`, añade a `.gitignore` las carpetas generadas si no las quieres en GitHub (ya están).

## iOS

Mismo código, mismo flujo:

```bash
npx cap add ios
npx cap sync
npx cap open ios       # requiere macOS y Xcode
```

## Navegador web

Sirve la carpeta con cualquier servidor estático (`npm start`) o usa GitHub Pages (ver README).
Google Sign-In requiere HTTPS o `localhost`.

## Sincronización con Google Health / Xiaomi

| Vía | Plataforma | Estado |
|---|---|---|
| Health Connect (Android) | Android | Adaptador listo en `js/health.js`. Necesitas un plugin nativo Capacitor `HealthConnect` con el método `readActiveCalories({date})` que devuelva `{kcal}` leyendo `ActiveCaloriesBurnedRecord`. |
| Importar CSV/JSON | Todas | Funciona hoy: `date,active_kcal` desde Ajustes. |
| API de Xiaomi Fit / Mi Fitness | — | Xiaomi no ofrece una API pública. Por eso la vía es Health Connect o el archivo exportado. |

Pasos para la vía Health Connect:
1. En el teléfono, abre Xiaomi Fit / Mi Fitness y revisa en *Ajustes → Health Connect / Compartir datos* si puede escribir calorías activas (depende de la región y la versión).
2. Instala Health Connect y concede permiso de lectura de calorías activas a la app.
3. Crea el plugin nativo (`HealthConnect`) siguiendo la documentación de Capacitor para plugins propios, o usa un plugin de la comunidad que exponga Health Connect.

Google Fit está en proceso de retiro en favor de Health Connect: prioriza esta última.

## Inicio de sesión con Google

- Crea un ID de cliente OAuth 2.0 de tipo **Aplicación web** en Google Cloud Console.
- Añade como *Orígenes JavaScript autorizados* tu dominio de GitHub Pages y `http://localhost:8080`.
- Pega el ID en `js/config.js`.

Para la app nativa de Android, el inicio con Google también puede configurarse con Credential Manager; el flujo web sigue funcionando dentro del WebView de Capacitor.

## Próximos pasos sugeridos

1. **Sincronización en la nube** entre dispositivos: Google Drive `appDataFolder` (cifrado en cliente) o un backend mínimo (Supabase / Firebase) con el mismo `sub` de Google.
2. **Análisis de fotos con backend**: mover la llamada a Gemini a una función serverless para no exponer la clave en el navegador (el nivel gratuito tiene límites de uso).
3. **Base de alimentos ampliada** (por ejemplo, una base abierta de nutrición).
