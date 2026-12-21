import type { BrowserContext, Page } from "playwright/test";

export async function interruptConnection(context: BrowserContext | Page) {
  let online = true;
  let disconnect: (() => Promise<void>) | undefined;
  await context.routeWebSocket("**/ws/**", (socket) => {
    if (!online) return socket.close();
    const server = socket.connectToServer();
    socket.onMessage((message) => server.send(message));
    server.onMessage((message) => socket.send(message));
    disconnect = async () => {
      await Promise.all([server.close(), socket.close()]);
    };
  });
  return {
    async offline() {
      if (!disconnect) throw new Error("No room connection to interrupt");
      online = false;
      await disconnect();
    },
    online() {
      online = true;
    },
  };
}
