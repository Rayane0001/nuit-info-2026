# IA qu'à demander · Le Cabinet du Conservateur

Ajoutez l’URL du musée suivie de `/mcp` à votre client MCP avec le transport HTTP Streamable. Ouvrez `/cabinet` dans le musée et transmettez le billet à votre assistant. Celui-ci peut visiter le musée et proposer des mises. Approuvez ou refusez chaque proposition dans le Cabinet. Les mises approuvées rejoignent le registre public.

Les routes SvelteKit montent le Cabinet, son API et le transport MCP. La migration du Cabinet complète le registre D1 partagé. L’API des mises réserve le dépôt direct aux billets humains. L’alias `#mcp/*` et les configurations TypeScript, Vite et Playwright relient ce dossier à l’outillage du musée.
