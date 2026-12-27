# PLLĐ-BC — Hệ thống Quản lý Phân loại Lao động Bảo Châu

## Guardrails

- **Legal engine**: Preserve all 54 criteria and scoring invariants of Thông tư `03/2025/TT-BLĐTBXH` in `app/Domain/Occupation/{catalog,rules,engine}.php`; run `composer test:domain` after touching `app/Domain/Occupation/`.
- **Config cache**: Keep `bootstrap/cache/config.php` cleared (`php artisan config:clear`) in local/CI workspaces so `phpunit.xml` binds `:memory:` SQLite instead of the live MySQL `plld_bc` database.
- **Quality gate**: Pass `composer quality` (`pint --test`, `phpstan`, `artisan test`, `tests/occupation.php`) and `npm test` + `npm run build` before closing backend or frontend work.

## Agent skills

### Issue tracker

Local markdown files under `.scratch/<feature-slug>/`. See `docs/agents/issue-tracker.md`.

### Triage labels

Default five-role vocabulary (`needs-triage`, `needs-info`, `ready-for-agent`, `ready-for-human`, `wontfix`). See `docs/agents/triage-labels.md`.

### Domain docs

Single-context layout (`GLOSSARY.md` at repo root + `docs/adr/`). See `docs/agents/domain.md`.
