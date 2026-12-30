# Widget de producción diaria

Widget de escritorio (Electron, pensado para macOS) que propone cada día 2 tareas cortas de producción musical, de géneros distintos, para practicar con constancia.

## Qué hace

- Elige 2 tareas al día entre 32 (Pop, R&B, Hip-Hop y Reggaeton), sin repetir en 7 días.
- Permite cambiar una tarea si no tienes el equipo que pide o prefieres otra.
- Lleva la racha de días con al menos 1 tarea completada.
- Incluye un temporizador de 20 minutos con aviso.
- La ventana se puede fijar siempre encima y redimensionar, y recuerda su posición y tamaño.

El historial se guarda solo en tu equipo, en la carpeta de datos de la app.

## Uso

Requiere Node.js 22.12 o superior.

```bash
npm install
npm start       # abrir el widget
npm test        # pruebas
npm run build   # crear la app para macOS en dist/
```
