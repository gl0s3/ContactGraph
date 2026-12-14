import { app } from "./app";
const PORT = process.env.PORT || 3000;

const server = app.listen(PORT, () => {
  console.log(`Сервер запущен на http://localhost:${PORT}`);
});

server.on("error", (error) => {
  console.error("ОШИБКА СЕРВЕРА:", error);
});
