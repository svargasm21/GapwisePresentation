# Gapwise · presentación interactiva

Presentación web de 13 diapositivas para la exposición (4 minutos). HTML, CSS y JavaScript sin dependencias ni
paso de compilación: funciona sin internet abriendo `index.html` y se despliega en Vercel como sitio estático.

## Cómo presentar

| Tecla | Acción |
|---|---|
| `→`, `Espacio`, `PageDown` | Siguiente (sirve con un presentador inalámbrico) |
| `←`, `PageUp` | Anterior |
| `Inicio` / `Fin` | Primera / última |
| `T` | Iniciar o pausar el temporizador de 4:00 (`Shift+T` o doble clic lo reinicia) |
| `N` | Notas del orador con el guion y los segundos sugeridos por diapositiva |
| `F` | Pantalla completa |

- Los controles y el cursor se ocultan solos tras 3 s sin mover el ratón.
- Cada diapositiva tiene su propia URL: `#1` … `#13`.
- El escenario mide 1600×900 y se escala a cualquier pantalla o proyector sin descuadrarse.

**Partes interactivas:** pasos de la tubería (diapo 4), Antes/Después de la fuga de CAES (7), Pérdida/QWK de la
curva de entrenamiento (8), las cuatro métricas de la línea base (9), Test/Fuentes no vistas y la matriz del QWK
(10), y la muestra con texto, voz y ejercicios que se corrigen (12).

## Desplegar en Vercel

Opción A, con la CLI (desde esta carpeta):

```powershell
npx vercel          # la primera vez pide iniciar sesión y crea el proyecto
npx vercel --prod   # publica en producción
```

Opción B, desde GitHub: sube esta carpeta a un repositorio, impórtalo en vercel.com y elige
*Framework Preset: Other*, sin comando de build y con *Output Directory* `.`.

## De dónde salen las cifras

- `pjInteligentes/resultados/multilingue_resumen.json`: línea base, exactitud, QWK por idioma, partición y limpieza.
- `pjInteligentes/modelos/clasificador_multilingue/gapwise_config.json`: hiperparámetros, épocas y parámetros
  entrenables del XLM-R.
- `pjInteligentes/DOCUMENTACION_PROYECTO.md` y `README.md`: fuga de CAES, bootstrap del inglés, Whisper y LLM.

Los resultados de la muestra de texto y de voz son **ilustrativos** (la diapositiva lo dice). Los ejercicios vienen
del banco de ejemplos del proyecto (`servicios/ejercicios/prompts.py`). El código QR apunta a
https://pjinteligentes.onrender.com.
