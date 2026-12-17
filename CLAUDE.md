# Reglas para Claude en este repositorio

## Voz de los videos (regla de Mae)
- Para TODOS los videos con voz (tutoriales, promocionales, paneles, etc.) usar siempre la voz **«Mae v4»**:
  voz `uf7lwaqO0yghLWPq8lJ7`, modelo `eleven_v4`, `stability: 0.5`, vía ElevenLabs con tiempos por letra (`with-timestamps`).
- No usar la voz «Mae» profesional (`BSKpxzmNBPkRKNFMmKrv`, `eleven_multilingual_v2`): a Mae le suena plana.
- Verificar cada frase transcribiéndola con `scribe_v1` antes de armar el video.
- La clave de ElevenLabs ya está guardada como secreto de red para `api.elevenlabs.io`: nunca pedirla ni mostrarla.
- Texto de la voz: «alpacca punto mx», números en palabras. En subtítulos: «alpacca.mx» y cifras en números.
