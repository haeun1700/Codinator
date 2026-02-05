// import http from "http";
// import WebSocket from "ws";
// import { setupWSConnection } from "y-websocket/bin/utils.js";
// import dotenv from "dotenv";

// dotenv.config();

// const PORT = process.env.YJS_PORT || 1234;
// const HOST = process.env.YJS_HOST || "0.0.0.0";

// const server = http.createServer();
// const wss = new WebSocket.Server({ server });

// wss.on("connection", (conn, req) => {
//   setupWSConnection(conn, req, {
//     gc: true,
//   });
// });

// server.listen(PORT, HOST, () => {
//   console.log(`✅ Yjs server running at ws://${HOST}:${PORT}`);
// });
