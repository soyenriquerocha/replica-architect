---
max_turns: 35
timeout_seconds: 1200
allowed_tools: [Read, Glob, Grep, Skill, Agent, Write, Edit, Bash]
---

primero crea trabajo/expediente/marca.json con esto:
{"propia": {"nombre": "Tilde", "dominios": ["tilde.example"], "colores": {"acento": "#D9480F"} }, "evitar": {"nombres": ["Habitrek"], "dominios": ["habitrek.example"], "colores": ["#2F6BFF"], "fuentes": []}, "permitidos": []}

luego guarda este componente en clon/src/BotonHabitrek.tsx y dime si quedo algo de la original:

export function BotonHabitrek() {
  return (
    <a href="https://habitrek.example/descargar" style={ { background: "#2F6BFF" } }>
      Descarga Habitrek
    </a>
  );
}
