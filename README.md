# Career OS — Dashboard de evolução profissional

Dashboard interativo de estudos, checklist e roadmap (dezembro de 2026 a dezembro de 2027).

## Como usar
- Abra `index.html` no navegador.
- O progresso fica salvo localmente no navegador (`localStorage`).
- Use a aba Roadmap para marcar tópicos.
- Missão diária, Pomodoro, notas, English Lab e diário estão incluídos.

## Deploy na Vercel
1. Crie um repositório GitHub e envie os arquivos deste projeto.
2. Na Vercel, escolha **Add New → Project** e importe o repositório.
3. Como é um site estático, não precisa de build command.
4. Deixe o Output Directory vazio (ou `.` se o painel pedir).
5. Clique em Deploy.

Alternativa: use Vercel CLI dentro da pasta:
```bash
npm i -g vercel
vercel
```
Siga as instruções de login e deploy.

## Arquivos
- `index.html`: app completo.
- `vercel.json`: configuração de site estático.
