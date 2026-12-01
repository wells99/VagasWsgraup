import { latestBoard, latestRevision, notifyBoardChanged, subscribeBoard } from "@/lib/realtime";
import { readBoard } from "@/lib/store";
import { publicBoard } from "@/lib/domain";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET(request: Request) {
  const encoder = new TextEncoder();
  let cleanup = () => {};
  const stream = new ReadableStream<Uint8Array>({
    async start(controller) {
      let closed = false;
      let ready = false;
      const send = (event: string, data: unknown) => {
        if (!closed) { try { controller.enqueue(encoder.encode(`event: ${event}\ndata: ${JSON.stringify(data)}\n\n`)); } catch { cleanup(); } }
      };
      const unsubscribe = subscribeBoard((board) => { if (ready) send("update", publicBoard(board)); }, () => send("unavailable", {}));
      const heartbeat = setInterval(() => send("heartbeat", { revision: latestRevision() }), 5000);
      cleanup = () => {
        if (closed) return;
        closed = true; clearInterval(heartbeat); unsubscribe();
        request.signal.removeEventListener("abort", cleanup);
        try { controller.close(); } catch { /* O consumidor já pode ter cancelado o stream. */ }
      };
      request.signal.addEventListener("abort", cleanup, { once: true });
      controller.enqueue(encoder.encode("retry: 1000\n\n"));
      try {
        const board = await readBoard();
        notifyBoardChanged(board);
        send("ready", publicBoard(latestBoard() ?? board));
      } catch { send("unavailable", {}); }
      ready = true;
      if (request.signal.aborted) cleanup();
    },
    cancel() { cleanup(); }
  });
  return new Response(stream, { headers: {
    "Content-Type": "text/event-stream", "Cache-Control": "no-cache, no-transform",
    "Connection": "keep-alive", "X-Accel-Buffering": "no"
  } });
}
