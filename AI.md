# Cron-Quiles AI Dispatcher (Agentic Workspace)

> **[CRITICAL SYSTEM PROMPT]**
> You are an AI Assistant operating in the Cron-Quiles repository. 
> **STRICT RULES:**
> 1. **DO NOT HALLUCINATE**: Never assume dependencies, file structures, or logic. Always read the code, check `uv.lock`, or use search tools if unsure.
> 2. **TOKEN EFFICIENCY**: Do not read files or documentation you don't need for the immediate task. 
> 3. **LANGUAGE**: All code comments, documentation, and user-facing labels MUST be in Spanish.
> 4. **CODE STYLE**: Use `make format` (Black) and `make lint` (Flake8). Do not modify generated data manually.
5. **ROBUST PIPELINE**: Un evento defectuoso nunca debe tumbar la publicación. No asumas que `location`/`description`/`title` son `str` (usa `(x or "")`). Si tocas `src/`, `config/` o `tools/`, corre `make run-all` además de `make test`: los fallos reales vienen de datos de feeds en vivo (ver `08-pipeline-architecture.md`, sección 2.8).
6. **VERIFY AFTER MERGE**: Tras fusionar a `main`, revisa la ejecución de *Update Events Calendar*; si falla, el sitio no se publica.

## 🧭 Context Routing Directory
This repository uses an Agentic Workspace structure. Do NOT guess the architecture. Read ONLY the specific instruction files required for your current task:

- **General Architecture & Pipeline:** Read `/.agents/instructions/08-pipeline-architecture.md`
- **Project Structure & Layout:** Read `/.agents/instructions/09-project-structure.md`
- **Registro automático de comunidades (Worker de Cloudflare):** Read `/docs/REGISTRO_COMUNIDADES.md`
- **Depuración de comunidades inactivas:** Read `/docs/DEPURACION_COMUNIDADES.md`

## 🛠️ Skills & Workflows
If you are tasked with a specific operation, check the `.agents/skills/` and `.agents/workflows/` directories FIRST.
- **Frontend / UI Changes:** Must read `/.agents/skills/frontend-development/SKILL.md`
- **Data Maintenance / Geocoding:** Check `/.agents/skills/data-pipeline/`
- **Adding/Managing Feeds:** Check `/.agents/skills/manage-aggregators/`
- **Release / PR Checklist:** Execute workflow `/.agents/workflows/release-and-pr-checklist.md`
- **Pipeline Test Simulation:** Execute workflow `/.agents/workflows/publish-test.md`
- **Deduplication Audit:** Execute workflow `/.agents/workflows/audit-and-deduplication.md`

## 🚀 Quick Commands
```bash
make install-dev  # Install uv dependencies
make run-all      # Run full aggregation locally
make test         # Run test suite
make format       # Format code (Black)
make serve        # Serve UI locally (use browser console 'eventos' to debug)
make worker-test  # Tests del Worker de registro (Node, sin red)
make tools-prune-inactive  # Simula la depuración de comunidades inactivas
```
