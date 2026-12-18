# Mi Ritmo 🌿

PWA personal de hábitos, entrenamiento en casa, comidas y calorías. Funciona en el celular (instalable en Android/iOS), en escritorio y sin conexión. Todos los datos se guardan en el dispositivo (localStorage), con backup en JSON.

## Uso rápido

```bash
npm install
npm run dev        # desarrollo en http://localhost:5173
npm run build      # build de producción en dist/
npm run preview    # sirve dist/ (con service worker)
npm test           # pruebas unitarias (vitest)
```

## Instalar en el celular

La instalación de una PWA exige **HTTPS**. Sube la carpeta `dist/` a un hosting estático gratuito (Netlify, Vercel, Cloudflare Pages o GitHub Pages) y abre la URL en el celular:

- **Android (Chrome):** menú ⋮ → *Instalar aplicación*.
- **iPhone (Safari):** botón Compartir → *Agregar a pantalla de inicio*.

## Publicar en GitHub Pages

El workflow `.github/workflows/deploy.yml` prueba, compila y publica la app en cada push a `main`. La URL queda así: `https://<usuario>.github.io/mi-ritmo/`.

Se activa una sola vez desde **Settings → Pages → Build and deployment → Source: GitHub Actions**. Después, en **Actions**, vuelve a ejecutar *Publicar en GitHub Pages*.

- En una cuenta gratuita, GitHub Pages sólo funciona con repositorios **públicos**. Para usarlo con un repositorio privado hace falta GitHub Pro.
- El sitio publicado es accesible para cualquiera que tenga la URL, aunque el repositorio sea privado. Tus datos no se publican: viven en tu navegador.
- Para compilar localmente con la subruta usa `BASE_PATH=/mi-ritmo/ npm run build`.

## Pantallas

| Pestaña | Qué hace |
|---|---|
| **Hoy** | Semana con días `PRESENCIAL` / `VIRTUAL` / `LIBRE` (plantilla 4·2·1 editable), detección de clases (lun, mar, jue, vie del 4 ene al 13 feb), agenda recomendada según el tipo de día, checklist, agua por vasos y anillo de calorías. |
| **Entrenar** | Rutinas A, B y C sin días fijos (meta 3/semana), calentamiento, registro de reps y peso por serie con "Última vez" para progresar, temporizador de descanso de 45/60/90 s con sonido y vibración. |
| **Comidas** | Foto (cámara o galería) → estimación por IA en JSON (plato, alimentos, kcal y macros) editable antes de guardar (porción 0.5x–2x, editar o agregar/quitar alimentos). Registro manual rápido, historial por momento del día, regla del plato y lista editable de snacks/tápers. |
| **Progreso** | Registro semanal de peso, cintura y cadera; gráfico de tendencia; barras de calorías de los últimos 7 días contra la meta; IMC y metas intermedias 56 → 52 → 48 → 44 kg. |
| **Ajustes** | Proveedor de IA y API key, meta calórica (automática o manual), perfil, plantilla semanal, fechas de clases, tema claro/oscuro, exportar/importar/reiniciar datos. |

## Google Calendar

En **Ajustes → Google Calendar**, Mi Ritmo se conecta con tu cuenta de Google. No hay servidor de por medio: el inicio de sesión ocurre en tu navegador con Google Identity Services.

- **Escribe** la agenda recomendada en el calendario que elijas, para la semana actual y hasta 3 más. Puedes elegir qué tipos de evento enviar: entrenamientos, comidas y tápers, salida de casa, clases o turno de trabajo. Si cambias un día de PRESENCIAL a VIRTUAL, los eventos se actualizan solos.
- **Lee tus turnos** (opcional) de un calendario y marca cada día como PRESENCIAL, VIRTUAL o LIBRE según palabras clave en el título del evento. Lo que marques a mano en "Hoy" siempre tiene prioridad.
- Sólo crea, cambia o borra **sus propios eventos**, que van marcados internamente. Tus demás eventos no se tocan.
- **Permisos que pide:** `calendar.events` y `calendar.calendarlist.readonly`.
- **Sesión:** la sesión de Google dura alrededor de una hora. Cuando vence, la app te pide volver a conectar. El token no se incluye en los backups.

**Configuración inicial** (una vez): la guía paso a paso está dentro de la app, en la misma tarjeta.
1. Crea un proyecto en Google Cloud Console y habilita la **Google Calendar API**.
2. En **Google Auth Platform**, configura la pantalla de consentimiento: tipo *External*, modo *Testing* y tu Gmail como *test user*.
3. Crea un cliente OAuth de tipo **Web application**. En *Authorized JavaScript origins* pon `https://nathcas.github.io` (y `http://localhost:5173` si vas a usar el modo desarrollo).
4. Pega el **Client ID** en la app y toca **Conectar con Google**.

El código está en `src/services/gcal.ts` (lógica y API) y `src/services/gcalAuth.ts` (inicio de sesión y sincronización automática).

## Escáner con IA

En **Ajustes → Escáner de comida con IA** elige entre:

- **Modo demo**: resultados simulados para probar la interfaz sin coste.
- **Anthropic Claude**, **OpenAI** o **Google Gemini**: pega tu API key. Se guarda sólo en este dispositivo y se envía directamente al proveedor desde el navegador. No se incluye en los backups exportados.

Todo el código del proveedor está en `src/services/vision.ts` (prompt, llamadas, validación del JSON). Puedes cambiar el modelo en Ajustes.

> Al ser una app personal, la key vive en el navegador. No publiques una versión con tu key guardada dentro, ni la compartas con otras personas.

## Meta calórica automática

Mifflin-St Jeor (mujer) × factor de actividad − ~400 kcal (déficit moderado ≈ 0.4–0.5 kg/semana), con un mínimo de 1200 kcal. Se recalcula con el último peso registrado. Edad y actividad se ajustan en Ajustes. Es una referencia, no una indicación médica.

## Estructura

```
src/
  lib/          tipos, fechas, store (localStorage), horario, salud, rutinas
  services/     vision.ts (IA desacoplada)
  components/   UI, resumen de calorías, editor de comidas, temporizador
  screens/      Hoy, Entrenar, Comidas, Progreso, Ajustes
public/         íconos PWA (regenerables con `npm run icons`)
```
