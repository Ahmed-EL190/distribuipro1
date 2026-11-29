# DistribuiPro
1. `npm install` · 2. copie `.env.example` para `.env` e preencha com o seu projecto Firebase · 3. `npm run dev`
Sem `.env` a app corre em modo demonstração (dados locais). Publique as regras: `firebase deploy --only firestore:rules`.
Crie o primeiro utilizador no Firebase Auth e um documento `users/{uid}` com `{name, role:"ADMIN"}`.
